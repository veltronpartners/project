"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { notifyMany } from "@/lib/notifications";
import { logAudit } from "@/lib/audit";

export type FormState = { error?: string } | undefined;

const GROUP_CREATOR_ROLES = ["director", "hr_officer", "veltron_lead"];
const GROUP_APPROVER_ROLES = ["director", "hr_officer"];

function canCreateGroup(role: string) {
  return GROUP_CREATOR_ROLES.includes(role);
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
  const { data: director } = await admin.from("users").select("id").eq("role", "director").limit(1).maybeSingle();

  await supabase.from("approval_requests").insert({
    category: "chat_group",
    resource_type: "chat_group",
    resource_id: channel.id,
    summary: `Group chat "${name}" (${allMembers.length} members) — ${purpose}`,
    requested_by: user.id,
    routed_to_user_id: director?.id ?? null,
  });

  await notifyMany(
    (approvers ?? []).map((a) => a.id),
    {
      type: "approval_pending",
      title: `Group chat awaiting approval: ${name}`,
      message: `${user.full_name} created "${name}" with ${allMembers.length} member(s). Purpose: ${purpose}`,
      link: `/approvals`,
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
