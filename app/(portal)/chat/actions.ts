"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createNotification, notifyMany } from "@/lib/notifications";
import { logAudit } from "@/lib/audit";

export type FormState = { error?: string } | undefined;

const GROUP_CREATOR_ROLES = ["director", "hr_officer", "veltron_lead"];
const GROUP_APPROVER_ROLES = ["director", "hr_officer"];

function canCreateGroup(role: string) {
  return GROUP_CREATOR_ROLES.includes(role);
}

function canDecideGroup(role: string) {
  return GROUP_APPROVER_ROLES.includes(role);
}

export async function createGroupChannel(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentStaffUser();
  if (!canCreateGroup(user.role)) {
    return { error: "Only Directors, HR, or Veltron Leads can create group chats." };
  }

  const name = (formData.get("name") ?? "").toString().trim();
  const purpose = (formData.get("purpose") ?? "").toString().trim();
  const memberIds = formData.getAll("member_ids").map(String);
  if (!name) return { error: "Group name is required." };
  if (!purpose) return { error: "Purpose is required." };
  if (memberIds.length === 0) return { error: "Add at least one other member." };

  const supabase = await createClient();
  const { data: channel, error } = await supabase
    .from("chat_channels")
    .insert({ type: "group", name, purpose, created_by: user.id, status: "pending" })
    .select("id")
    .single();
  if (error || !channel) return { error: "Couldn't create the group: " + (error?.message ?? "") };

  const allMembers = [...new Set([user.id, ...memberIds])];
  await supabase
    .from("chat_channel_members")
    .insert(allMembers.map((id) => ({ channel_id: channel.id, user_id: id })));

  const admin = createAdminClient();
  const { data: approvers } = await admin.from("users").select("id, full_name").in("role", GROUP_APPROVER_ROLES);
  const { data: members } = await admin.from("users").select("id, full_name").in("id", allMembers);

  await notifyMany(
    (approvers ?? []).map((a) => a.id),
    {
      type: "approval_pending",
      title: `Group chat awaiting approval: ${name}`,
      message: `${user.full_name} created "${name}" with ${allMembers.length} member(s). Purpose: ${purpose}`,
      link: `/chat?channel=${channel.id}`,
    },
  );

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "chat_group",
    resourceId: channel.id,
    resourceName: name,
    newValue: {
      purpose,
      members: (members ?? []).map((m) => ({ id: m.id, name: m.full_name })),
    },
  });

  revalidatePath("/chat");
  return undefined;
}

export async function decideGroupChat(
  channelId: string,
  decision: "active" | "rejected",
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentStaffUser();
  if (!canDecideGroup(user.role)) {
    return { error: "Only Directors or HR can decide on group chats." };
  }

  const reason = (formData.get("reason") ?? "").toString().trim();
  const supabase = await createClient();
  const { data: channel } = await supabase
    .from("chat_channels")
    .select("id, name, created_by")
    .eq("id", channelId)
    .maybeSingle();
  if (!channel) return { error: "Group chat not found." };

  const { error } = await supabase
    .from("chat_channels")
    .update({ status: decision, approved_by: user.id, approved_at: new Date().toISOString() })
    .eq("id", channelId);
  if (error) return { error: error.message };

  const { data: memberRows } = await supabase
    .from("chat_channel_members")
    .select("user_id")
    .eq("channel_id", channelId);
  const memberIds = (memberRows ?? []).map((m) => m.user_id);

  if (decision === "active") {
    await notifyMany(memberIds, {
      type: "flagged_item",
      title: `Group chat approved: ${channel.name}`,
      link: `/chat?channel=${channelId}`,
    });
  } else if (channel.created_by) {
    await createNotification({
      userId: channel.created_by,
      type: "flagged_item",
      title: `Group chat not approved: ${channel.name}`,
      message: reason || undefined,
      link: `/chat?channel=${channelId}`,
    });
  }

  await logAudit({
    actorId: user.id,
    action: decision === "active" ? "approved" : "declined",
    resourceType: "chat_group",
    resourceId: channelId,
    resourceName: channel.name,
    newValue: reason ? { reason } : undefined,
  });

  revalidatePath("/chat");
  return undefined;
}

export async function getOrCreateDirectChannel(otherUserId: string): Promise<string | null> {
  const user = await getCurrentStaffUser();
  if (otherUserId === user.id) return null;

  const supabase = await createClient();
  const { data: myChannels } = await supabase
    .from("chat_channel_members")
    .select("channel_id, chat_channels!inner(type)")
    .eq("user_id", user.id)
    .eq("chat_channels.type", "direct");

  for (const row of myChannels ?? []) {
    const { data: members } = await supabase
      .from("chat_channel_members")
      .select("user_id")
      .eq("channel_id", row.channel_id);
    const ids = (members ?? []).map((m) => m.user_id);
    if (ids.length === 2 && ids.includes(otherUserId)) {
      return row.channel_id;
    }
  }

  const { data: channel, error } = await supabase
    .from("chat_channels")
    .insert({ type: "direct", created_by: user.id })
    .select("id")
    .single();
  if (error || !channel) return null;

  await supabase.from("chat_channel_members").insert([
    { channel_id: channel.id, user_id: user.id },
    { channel_id: channel.id, user_id: otherUserId },
  ]);

  return channel.id;
}

export async function sendChatMessage(channelId: string, _prevState: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentStaffUser();
  const body = (formData.get("body") ?? "").toString().trim();
  if (!body) return undefined;

  const supabase = await createClient();
  const { error } = await supabase.from("chat_messages").insert({
    channel_id: channelId,
    sender_id: user.id,
    body,
  });
  if (error) return { error: error.message };

  await supabase
    .from("chat_channel_members")
    .update({ last_read_at: new Date().toISOString() })
    .eq("channel_id", channelId)
    .eq("user_id", user.id);

  revalidatePath("/chat");
  return undefined;
}

export async function markChannelRead(channelId: string) {
  const user = await getCurrentStaffUser();
  const supabase = await createClient();
  await supabase
    .from("chat_channel_members")
    .update({ last_read_at: new Date().toISOString() })
    .eq("channel_id", channelId)
    .eq("user_id", user.id);
}
