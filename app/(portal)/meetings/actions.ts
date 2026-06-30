"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { logAudit } from "@/lib/audit";
import { canEdit, isOwnRecord } from "@/lib/permissions";
import { createGoogleEvent, updateGoogleEvent, deleteGoogleEvent } from "@/lib/google-calendar";
import { notifyMeetingAttendees, postMeetingChatMessage } from "./notifications";
import type { Meeting } from "@/types";

export type FormState = { error?: string; success?: boolean } | undefined;

const DELETE_ROLES = ["director", "secretary"];

function emptyToNull(value: FormDataEntryValue | null) {
  const str = value?.toString() ?? "";
  return str.length > 0 ? str : null;
}

const meetingSchema = z.object({
  title: z.string().min(1, "Title is required"),
  meeting_type: z.string().optional(),
  date: z.string().min(1, "Date and time are required"),
  duration_minutes: z.string().optional(),
  location: z.string().optional(),
  agenda: z.string().optional(),
});

/** Creates the meeting's auto-created group chat, bypassing the normal
 *  group-chat approval gate (createGroupChannel in chat/actions.ts) since
 *  this is a system-generated utility channel, not a user-initiated
 *  request -- a staff organiser still needs it usable immediately. */
async function createMeetingChatChannel(params: {
  meetingId: string;
  title: string;
  organiserId: string;
  staffAttendeeIds: string[];
}): Promise<string | null> {
  const admin = createAdminClient();
  const { data: bot } = await admin
    .from("users")
    .select("id")
    .eq("email", "system@veltronpartners.com")
    .maybeSingle();

  const { data: channel, error } = await admin
    .from("chat_channels")
    .insert({
      type: "group",
      name: `Meeting: ${params.title}`,
      purpose: "Auto-created for a scheduled meeting",
      created_by: params.organiserId,
      status: "active",
    })
    .select("id")
    .single();
  if (error || !channel) return null;

  const memberIds = [...new Set([params.organiserId, ...params.staffAttendeeIds, ...(bot ? [bot.id] : [])])];
  await admin.from("chat_channel_members").insert(memberIds.map((user_id) => ({ channel_id: channel.id, user_id })));

  await admin.from("meetings").update({ chat_channel_id: channel.id }).eq("id", params.meetingId);
  return channel.id;
}

async function setContactAttendees(meetingId: string, contactIds: string[]) {
  const admin = createAdminClient();
  await admin.from("meeting_contact_attendees").delete().eq("meeting_id", meetingId);
  if (contactIds.length > 0) {
    await admin
      .from("meeting_contact_attendees")
      .insert(contactIds.map((contact_id) => ({ meeting_id: meetingId, contact_id })));
  }
}

export async function createMeeting(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "calendar")) {
    return { error: "You don't have permission to schedule a meeting." };
  }

  const parsed = meetingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };
  }

  const attendees = formData.getAll("attendees").map(String);
  const contactAttendees = formData.getAll("contact_attendees").map(String);
  const duration = emptyToNull(formData.get("duration_minutes"));

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("meetings")
    .insert({
      title: parsed.data.title,
      meeting_type: emptyToNull(formData.get("meeting_type")),
      date: new Date(parsed.data.date).toISOString(),
      duration_minutes: duration ? Number(duration) : null,
      location: emptyToNull(formData.get("location")),
      portfolio_id: emptyToNull(formData.get("portfolio_id")),
      project_id: emptyToNull(formData.get("project_id")),
      organiser_id: user.id,
      attendees,
      agenda: emptyToNull(formData.get("agenda")),
    })
    .select("*")
    .single();

  if (error || !data) {
    return { error: "Couldn't schedule the meeting. " + (error?.message ?? "") };
  }
  const meeting = data as Meeting;

  if (contactAttendees.length > 0) await setContactAttendees(meeting.id, contactAttendees);

  const channelId = await createMeetingChatChannel({
    meetingId: meeting.id,
    title: meeting.title,
    organiserId: user.id,
    staffAttendeeIds: attendees,
  });
  meeting.chat_channel_id = channelId;

  try {
    const eventId = await createGoogleEvent(meeting);
    if (eventId) {
      await supabase.from("meetings").update({ google_calendar_event_id: eventId }).eq("id", meeting.id);
    }
  } catch (err) {
    console.error("Google Calendar push failed (create)", err);
  }

  await notifyMeetingAttendees(meeting, "created");

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "meeting",
    resourceId: meeting.id,
    resourceName: parsed.data.title,
    newValue: parsed.data,
  });

  revalidatePath("/meetings");
  revalidatePath("/calendar");
  return { success: true };
}

export async function updateMeeting(
  id: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentStaffUser();
  const supabase = await createClient();

  const { data: existingRow } = await supabase.from("meetings").select("*").eq("id", id).maybeSingle();
  if (!existingRow) return { error: "Meeting not found." };
  const existing = existingRow as Meeting;

  if (!isOwnRecord(user.role, "calendar", existing.organiser_id, user.id)) {
    return { error: "You can only edit meetings you organised." };
  }

  const parsed = meetingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };
  }

  const attendees = formData.getAll("attendees").map(String);
  const contactAttendees = formData.getAll("contact_attendees").map(String);
  const duration = emptyToNull(formData.get("duration_minutes"));

  const update = {
    title: parsed.data.title,
    meeting_type: emptyToNull(formData.get("meeting_type")),
    date: new Date(parsed.data.date).toISOString(),
    duration_minutes: duration ? Number(duration) : null,
    location: emptyToNull(formData.get("location")),
    portfolio_id: emptyToNull(formData.get("portfolio_id")),
    project_id: emptyToNull(formData.get("project_id")),
    attendees,
    agenda: emptyToNull(formData.get("agenda")),
  };

  const { data: updatedRow, error } = await supabase
    .from("meetings")
    .update(update)
    .eq("id", id)
    .select("*")
    .single();
  if (error || !updatedRow) return { error: "Couldn't update the meeting. " + (error?.message ?? "") };
  const meeting = updatedRow as Meeting;

  await setContactAttendees(id, contactAttendees);

  // Diff staff attendees to keep the auto-created chat channel's
  // membership and name in sync with the meeting.
  if (meeting.chat_channel_id) {
    const admin = createAdminClient();
    const oldAttendees = new Set(existing.attendees ?? []);
    const newAttendees = new Set(attendees);
    const added = attendees.filter((a) => !oldAttendees.has(a));
    const removed = (existing.attendees ?? []).filter((a) => !newAttendees.has(a));

    if (added.length > 0) {
      await admin
        .from("chat_channel_members")
        .insert(added.map((user_id) => ({ channel_id: meeting.chat_channel_id, user_id })));
    }
    if (removed.length > 0) {
      await admin
        .from("chat_channel_members")
        .delete()
        .eq("channel_id", meeting.chat_channel_id)
        .in("user_id", removed);
    }
    if (existing.title !== meeting.title) {
      await admin
        .from("chat_channels")
        .update({ name: `Meeting: ${meeting.title}` })
        .eq("id", meeting.chat_channel_id);
    }
  }

  try {
    if (meeting.google_calendar_event_id) {
      await updateGoogleEvent(meeting.google_calendar_event_id, meeting);
    }
  } catch (err) {
    console.error("Google Calendar push failed (update)", err);
  }

  await notifyMeetingAttendees(meeting, "updated");
  if (meeting.chat_channel_id) {
    await postMeetingChatMessage(meeting, `This meeting was updated: ${meeting.title}.`);
  }

  await logAudit({
    actorId: user.id,
    action: "updated",
    resourceType: "meeting",
    resourceId: id,
    resourceName: parsed.data.title,
    newValue: update,
  });

  revalidatePath("/meetings");
  revalidatePath(`/meetings/${id}`);
  revalidatePath("/calendar");
  return { success: true };
}

export async function deleteMeeting(id: string): Promise<FormState> {
  const user = await getCurrentStaffUser();
  const supabase = await createClient();

  const { data: existingRow } = await supabase.from("meetings").select("*").eq("id", id).maybeSingle();
  if (!existingRow) return { error: "Meeting not found." };
  const meeting = existingRow as Meeting;

  const allowed = DELETE_ROLES.includes(user.role) || meeting.organiser_id === user.id;
  if (!allowed) return { error: "You don't have permission to delete this meeting." };

  try {
    if (meeting.google_calendar_event_id) await deleteGoogleEvent(meeting.google_calendar_event_id);
  } catch (err) {
    console.error("Google Calendar delete failed", err);
  }

  if (meeting.chat_channel_id) {
    const admin = createAdminClient();
    await admin.from("chat_channels").delete().eq("id", meeting.chat_channel_id);
  }

  const { error } = await supabase.from("meetings").delete().eq("id", id);
  if (error) return { error: error.message };

  await logAudit({
    actorId: user.id,
    action: "deleted",
    resourceType: "meeting",
    resourceId: id,
    resourceName: meeting.title,
    oldValue: meeting,
  });

  revalidatePath("/meetings");
  revalidatePath("/calendar");
  return { success: true };
}

const notesSchema = z.object({
  key_decisions: z.string().optional(),
  notes: z.string().optional(),
  next_meeting: z.string().optional(),
});

export async function updateMeetingNotes(
  id: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentStaffUser();
  const parsed = notesSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return undefined;

  const supabase = await createClient();
  const { error } = await supabase
    .from("meetings")
    .update({
      key_decisions: emptyToNull(formData.get("key_decisions")),
      notes: emptyToNull(formData.get("notes")),
      next_meeting: emptyToNull(formData.get("next_meeting")),
      status: "completed",
    })
    .eq("id", id);
  if (error) return { error: error.message };

  await logAudit({
    actorId: user.id,
    action: "updated",
    resourceType: "meeting",
    resourceId: id,
    newValue: parsed.data,
  });

  revalidatePath(`/meetings/${id}`);
  return undefined;
}

export async function cancelMeeting(id: string) {
  const user = await getCurrentStaffUser();
  const supabase = await createClient();
  const { data: updatedRow } = await supabase
    .from("meetings")
    .update({ status: "cancelled" })
    .eq("id", id)
    .select("*")
    .single();

  if (updatedRow) {
    const meeting = updatedRow as Meeting;
    try {
      if (meeting.google_calendar_event_id) await deleteGoogleEvent(meeting.google_calendar_event_id);
    } catch (err) {
      console.error("Google Calendar cancel failed", err);
    }
    await notifyMeetingAttendees(meeting, "cancelled");
    if (meeting.chat_channel_id) {
      await postMeetingChatMessage(meeting, `This meeting was cancelled: ${meeting.title}.`);
    }
  }

  await logAudit({
    actorId: user.id,
    action: "updated",
    resourceType: "meeting",
    resourceId: id,
    newValue: { status: "cancelled" },
  });

  revalidatePath("/meetings");
  revalidatePath(`/meetings/${id}`);
  revalidatePath("/calendar");
}

export async function getAttendeePickerData() {
  await getCurrentStaffUser();
  const supabase = await createClient();
  const [{ data: users }, { data: contacts }] = await Promise.all([
    supabase
      .from("users")
      .select("id, full_name, email")
      .eq("is_active", true)
      .neq("email", "system@veltronpartners.com")
      .order("full_name"),
    supabase
      .from("contacts")
      .select("id, full_name, organisation, contact_type")
      .eq("status", "active")
      .order("full_name"),
  ]);
  return { users: users ?? [], contacts: contacts ?? [] };
}
