import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyMany } from "@/lib/notifications";
import { sendEmail as sendPathwaveEmail } from "@/lib/pathwave";
import type { Meeting } from "@/types";

const EVENT_LABEL: Record<"created" | "updated" | "cancelled", string> = {
  created: "scheduled",
  updated: "updated",
  cancelled: "cancelled",
};

/** Notifies a meeting's staff + contact attendees on create/update/cancel
 *  and reminders -- shared by app/(portal)/meetings/actions.ts and the
 *  reminder cron. Staff get an in-app/email notification per their
 *  preferences; contacts have no preference row so they get a direct
 *  email whenever this is called. */
export async function notifyMeetingAttendees(
  meeting: Meeting,
  event: "created" | "updated" | "cancelled",
  extraMessage?: string,
) {
  const admin = createAdminClient();
  const when = new Date(meeting.date).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" });
  const title = `Meeting ${EVENT_LABEL[event]}: ${meeting.title}`;
  const message = extraMessage ?? `${when}${meeting.location ? ` — ${meeting.location}` : ""}`;

  const staffIds = (meeting.attendees ?? []).filter(Boolean);
  if (staffIds.length > 0) {
    await notifyMany(staffIds, {
      type: "meeting_reminder",
      title,
      message,
      link: `/meetings/${meeting.id}`,
    });
  }

  const { data: contactRows } = await admin
    .from("meeting_contact_attendees")
    .select("contacts(email, full_name)")
    .eq("meeting_id", meeting.id);

  const contactEmails = (contactRows ?? [])
    .map((row) => (row.contacts as unknown as { email: string | null } | null)?.email)
    .filter((email): email is string => !!email);

  await Promise.all(
    contactEmails.map((email) => sendPathwaveEmail(email, title, `<p>${message}</p>`)),
  );
}

const INTERVAL_LABEL: Record<number, string> = {
  1440: "in 24 hours",
  180: "in 3 hours",
  90: "in 1.5 hours",
  5: "in 5 minutes",
};

/** Sends one staged reminder (24h/3h/1.5h/5min before the meeting) via
 *  email + in-app notification to attendees, and a chat message into the
 *  meeting's channel. Called by the reminder cron once per dedup-checked
 *  interval -- separate from notifyMeetingAttendees since reminders need
 *  their own title/message shape rather than the create/update/cancel one. */
export async function sendMeetingReminder(meeting: Meeting, intervalMinutes: number) {
  const when = new Date(meeting.date).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" });
  const label = INTERVAL_LABEL[intervalMinutes] ?? `in ${intervalMinutes} minutes`;
  const title = `Meeting reminder: ${meeting.title} starts ${label}`;
  const message = `${when}${meeting.location ? ` — ${meeting.location}` : ""}`;

  const admin = createAdminClient();
  const staffIds = (meeting.attendees ?? []).filter(Boolean);
  if (staffIds.length > 0) {
    await notifyMany(staffIds, {
      type: "meeting_reminder",
      title,
      message,
      link: `/meetings/${meeting.id}`,
    });
  }

  const { data: contactRows } = await admin
    .from("meeting_contact_attendees")
    .select("contacts(email, full_name)")
    .eq("meeting_id", meeting.id);

  const contactEmails = (contactRows ?? [])
    .map((row) => (row.contacts as unknown as { email: string | null } | null)?.email)
    .filter((email): email is string => !!email);

  await Promise.all(
    contactEmails.map((email) => sendPathwaveEmail(email, title, `<p>${message}</p>`)),
  );

  await postMeetingChatMessage(meeting, `Reminder: "${meeting.title}" starts ${label} (${when}).`);
}

/** Posts a reminder/update message into the meeting's auto-created chat
 *  channel as the synthetic "Veltron Bot" system user. */
export async function postMeetingChatMessage(meeting: Meeting, body: string) {
  if (!meeting.chat_channel_id) return;
  const admin = createAdminClient();
  const { data: bot } = await admin
    .from("users")
    .select("id")
    .eq("email", "system@veltronpartners.com")
    .maybeSingle();
  if (!bot) return;

  await admin.from("chat_messages").insert({
    channel_id: meeting.chat_channel_id,
    sender_id: bot.id,
    body,
  });
}
