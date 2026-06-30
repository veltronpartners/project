import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { ChatPresenceProvider } from "@/components/chat/ChatPresenceProvider";
import { SoundNotificationPlayer } from "@/components/shared/SoundNotificationPlayer";
import { FloatingChatWidget } from "@/components/chat/FloatingChatWidget";
import type { Notification } from "@/types";

// Map notification type to the sidebar nav href it belongs to
const NOTIFICATION_TYPE_TO_HREF: Record<string, string> = {
  approval_pending: "/approvals",
  leave_request: "/hr",
  stage_signoff: "/intake",
  decision_logged: "/decisions",
  announcement: "/announcements",
  task_due: "/hr",
};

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

  // Unread notification count per nav href
  const navBadges: Record<string, number> = {};
  for (const n of (notifications ?? []) as Notification[]) {
    if (n.is_read) continue;
    const href = NOTIFICATION_TYPE_TO_HREF[n.type];
    if (href) navBadges[href] = (navBadges[href] ?? 0) + 1;
  }

  // Unread chat count across all channels for the Chat nav item
  const { data: memberships } = await supabase
    .from("chat_channel_members")
    .select("channel_id, last_read_at")
    .eq("user_id", user.id);

  if (memberships && memberships.length > 0) {
    const channelIds = memberships.map((m: { channel_id: string }) => m.channel_id);
    const lastReadByChannel = new Map(
      memberships.map((m: { channel_id: string; last_read_at: string | null }) => [m.channel_id, m.last_read_at])
    );
    const { data: recentMessages } = await supabase
      .from("chat_messages")
      .select("channel_id, created_at, sender_id")
      .in("channel_id", channelIds)
      .neq("sender_id", user.id)
      .order("created_at", { ascending: false })
      .limit(500);

    const lastMsgByChannel = new Map<string, string>();
    for (const msg of (recentMessages ?? []) as { channel_id: string; created_at: string }[]) {
      if (!lastMsgByChannel.has(msg.channel_id)) lastMsgByChannel.set(msg.channel_id, msg.created_at);
    }

    let unreadChatCount = 0;
    for (const [channelId, lastMsgAt] of lastMsgByChannel) {
      const lastReadAt = lastReadByChannel.get(channelId) ?? null;
      if (!lastReadAt || new Date(lastMsgAt) > new Date(lastReadAt)) unreadChatCount++;
    }
    if (unreadChatCount > 0) navBadges["/chat"] = unreadChatCount;
  }

  return (
    <ChatPresenceProvider userId={user.id}>
      <SoundNotificationPlayer userId={user.id} />
      <div className="flex min-h-screen bg-background">
        <Sidebar role={user.role} badges={navBadges} />
        <div className="flex flex-1 flex-col">
          <Topbar user={user} notifications={(notifications ?? []) as Notification[]} navBadges={navBadges} />
          <main className="flex-1 p-6">
            <div className="mx-auto max-w-[1280px]">{children}</div>
          </main>
        </div>
      </div>
      <FloatingChatWidget userId={user.id} />
    </ChatPresenceProvider>
  );
}
