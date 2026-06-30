import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { ChatPresenceProvider } from "@/components/chat/ChatPresenceProvider";
import { NotificationsProvider } from "@/components/shared/NotificationsProvider";
import { FloatingChatWidget } from "@/components/chat/FloatingChatWidget";
import { EmailUnreadProvider } from "@/components/email/EmailUnreadProvider";
import type { Notification } from "@/types";

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentStaffUser();
  const supabase = await createClient();

  const { data: notifications } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  // Chat channel memberships, seeded for the live "Chat" nav badge
  const { data: memberships } = await supabase
    .from("chat_channel_members")
    .select("channel_id, last_read_at")
    .eq("user_id", user.id);

  let chatChannelIds: string[] = [];
  let unreadChatChannelIds: string[] = [];

  if (memberships && memberships.length > 0) {
    chatChannelIds = memberships.map((m: { channel_id: string }) => m.channel_id);
    const lastReadByChannel = new Map(
      memberships.map((m: { channel_id: string; last_read_at: string | null }) => [m.channel_id, m.last_read_at])
    );
    const { data: recentMessages } = await supabase
      .from("chat_messages")
      .select("channel_id, created_at, sender_id")
      .in("channel_id", chatChannelIds)
      .neq("sender_id", user.id)
      .order("created_at", { ascending: false })
      .limit(500);

    const lastMsgByChannel = new Map<string, string>();
    for (const msg of (recentMessages ?? []) as { channel_id: string; created_at: string }[]) {
      if (!lastMsgByChannel.has(msg.channel_id)) lastMsgByChannel.set(msg.channel_id, msg.created_at);
    }

    for (const [channelId, lastMsgAt] of lastMsgByChannel) {
      const lastReadAt = lastReadByChannel.get(channelId) ?? null;
      if (!lastReadAt || new Date(lastMsgAt) > new Date(lastReadAt)) unreadChatChannelIds.push(channelId);
    }
  }

  return (
    <NotificationsProvider
      userId={user.id}
      initialNotifications={(notifications ?? []) as Notification[]}
      chatChannelIds={chatChannelIds}
      initialUnreadChatChannelIds={unreadChatChannelIds}
    >
      <ChatPresenceProvider userId={user.id}>
        <EmailUnreadProvider>
          <div className="flex min-h-screen bg-background">
            <Sidebar role={user.role} />
            <div className="flex flex-1 flex-col">
              <Topbar user={user} />
              <main className="flex-1 p-6">
                <div className="mx-auto max-w-[1280px]">{children}</div>
              </main>
            </div>
          </div>
          <FloatingChatWidget userId={user.id} />
        </EmailUnreadProvider>
      </ChatPresenceProvider>
    </NotificationsProvider>
  );
}
