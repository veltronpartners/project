import { supabase } from './supabase';
import { fetchStaffMembers, StaffMember } from './staff';

export interface ChatMessage {
  id: string;
  channelId: string;
  senderId: string;
  body: string;
  reactions: Record<string, string[]>;
  createdAt: string;
  // Client-only — true for a message queued offline and not yet confirmed
  // by the server. Never persisted; absent on any row read from Supabase.
  pending?: boolean;
}

export interface DirectConversation {
  channelId: string;
  partner: StaffMember;
  lastMessage: ChatMessage | null;
  unreadCount: number;
}

// Chat is channel-based (chat_channels/chat_channel_members/chat_messages —
// see migration 0017), not a direct sender/recipient model. A DM is a
// 'direct' channel with exactly two members.
export async function getOrCreateDirectChannel(myId: string, otherId: string): Promise<string> {
  const { data: myMemberships } = await supabase
    .from('chat_channel_members')
    .select('channel_id')
    .eq('user_id', myId);

  const myChannelIds = (myMemberships ?? []).map((m) => m.channel_id);

  if (myChannelIds.length) {
    const { data: theirMemberships } = await supabase
      .from('chat_channel_members')
      .select('channel_id')
      .eq('user_id', otherId)
      .in('channel_id', myChannelIds);

    const sharedIds = (theirMemberships ?? []).map((m) => m.channel_id);

    if (sharedIds.length) {
      const { data: directChannel } = await supabase
        .from('chat_channels')
        .select('id')
        .in('id', sharedIds)
        .eq('type', 'direct')
        .limit(1)
        .maybeSingle();

      if (directChannel) return directChannel.id;
    }
  }

  const { data: newChannel, error } = await supabase
    .from('chat_channels')
    .insert({ type: 'direct', created_by: myId })
    .select('id')
    .single();

  if (error || !newChannel) throw error ?? new Error('Failed to create direct channel');

  const { error: memberError } = await supabase.from('chat_channel_members').insert([
    { channel_id: newChannel.id, user_id: myId },
    { channel_id: newChannel.id, user_id: otherId },
  ]);
  if (memberError) throw memberError;

  return newChannel.id;
}

export async function listMyDirectConversations(myId: string): Promise<DirectConversation[]> {
  const { data: memberships } = await supabase
    .from('chat_channel_members')
    .select('channel_id, last_read_at')
    .eq('user_id', myId);

  if (!memberships || !memberships.length) return [];

  const channelIds = memberships.map((m) => m.channel_id);
  const lastReadByChannel = new Map(memberships.map((m) => [m.channel_id, m.last_read_at]));

  const { data: directChannels } = await supabase
    .from('chat_channels')
    .select('id')
    .in('id', channelIds)
    .eq('type', 'direct');

  if (!directChannels || !directChannels.length) return [];

  const directIds = directChannels.map((c) => c.id);

  const { data: allMembers } = await supabase
    .from('chat_channel_members')
    .select('channel_id, user_id')
    .in('channel_id', directIds);

  const partnerIdByChannel = new Map<string, string>();
  for (const m of allMembers ?? []) {
    if (m.user_id !== myId) partnerIdByChannel.set(m.channel_id, m.user_id);
  }

  const partnerIds = Array.from(new Set(Array.from(partnerIdByChannel.values())));
  const partners = await fetchStaffMembers(partnerIds);
  const partnerById = new Map(partners.map((p) => [p.id, p]));

  const { data: messageRows } = await supabase
    .from('chat_messages')
    .select('id, channel_id, sender_id, body, reactions, created_at')
    .in('channel_id', directIds)
    .order('created_at', { ascending: false });

  const lastMessageByChannel = new Map<string, ChatMessage>();
  const unreadByChannel = new Map<string, number>();

  for (const row of messageRows ?? []) {
    if (!lastMessageByChannel.has(row.channel_id)) {
      lastMessageByChannel.set(row.channel_id, {
        id: row.id,
        channelId: row.channel_id,
        senderId: row.sender_id,
        body: row.body,
        reactions: row.reactions ?? {},
        createdAt: row.created_at,
      });
    }

    const lastRead = lastReadByChannel.get(row.channel_id);
    if (row.sender_id !== myId && (!lastRead || row.created_at > lastRead)) {
      unreadByChannel.set(row.channel_id, (unreadByChannel.get(row.channel_id) ?? 0) + 1);
    }
  }

  return directIds
    .map((channelId) => {
      const partnerId = partnerIdByChannel.get(channelId);
      const partner = partnerId ? partnerById.get(partnerId) : undefined;
      if (!partner) return null;
      return {
        channelId,
        partner,
        lastMessage: lastMessageByChannel.get(channelId) ?? null,
        unreadCount: unreadByChannel.get(channelId) ?? 0,
      };
    })
    .filter((c): c is DirectConversation => c !== null)
    .sort((a, b) => {
      const aTime = a.lastMessage?.createdAt ?? '';
      const bTime = b.lastMessage?.createdAt ?? '';
      return bTime.localeCompare(aTime);
    });
}

export async function markChannelRead(channelId: string, myId: string): Promise<void> {
  await supabase
    .from('chat_channel_members')
    .update({ last_read_at: new Date().toISOString() })
    .eq('channel_id', channelId)
    .eq('user_id', myId);
}
