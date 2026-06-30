"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { hrefForNotificationLink } from "@/lib/nav-routes";
import type { ChatMessage, Notification } from "@/types";

type NotificationsContextValue = {
  notifications: Notification[];
  navBadges: Record<string, number>;
  unreadCount: number;
  markNotificationReadLocal: (id: string) => void;
  markAllNotificationsReadLocal: () => void;
  clearChatChannel: (channelId: string) => void;
};

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

function playChime() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.5);
  } catch {
    // AudioContext may be blocked by browser autoplay policy — silently skip
  }
}

export function NotificationsProvider({
  userId,
  initialNotifications,
  chatChannelIds,
  initialUnreadChatChannelIds,
  children,
}: {
  userId: string;
  initialNotifications: Notification[];
  chatChannelIds: string[];
  initialUnreadChatChannelIds: string[];
  children: React.ReactNode;
}) {
  const [notifications, setNotifications] = useState<Notification[]>(initialNotifications);
  const [unreadChatChannels, setUnreadChatChannels] = useState<Set<string>>(
    () => new Set(initialUnreadChatChannelIds),
  );
  const chatChannelIdSet = useRef(new Set(chatChannelIds));
  const isFirstChimeRef = useRef(true);

  useEffect(() => {
    chatChannelIdSet.current = new Set(chatChannelIds);
  }, [chatChannelIds]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload) => {
          const created = payload.new as Notification;
          setNotifications((prev) => (prev.some((n) => n.id === created.id) ? prev : [created, ...prev].slice(0, 50)));
          if (isFirstChimeRef.current) {
            isFirstChimeRef.current = false;
            return;
          }
          playChime();
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload) => {
          const updated = payload.new as Notification;
          setNotifications((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages" },
        (payload) => {
          const message = payload.new as ChatMessage;
          if (message.sender_id === userId) return;
          if (!chatChannelIdSet.current.has(message.channel_id)) return;
          setUnreadChatChannels((prev) => (prev.has(message.channel_id) ? prev : new Set(prev).add(message.channel_id)));
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const navBadges = useMemo(() => {
    const badges: Record<string, number> = {};
    for (const n of notifications) {
      if (n.is_read) continue;
      const href = hrefForNotificationLink(n.link);
      if (href) badges[href] = (badges[href] ?? 0) + 1;
    }
    if (unreadChatChannels.size > 0) badges["/chat"] = unreadChatChannels.size;
    return badges;
  }, [notifications, unreadChatChannels]);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.is_read).length, [notifications]);

  const markNotificationReadLocal = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  }, []);

  const markAllNotificationsReadLocal = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }, []);

  const clearChatChannel = useCallback((channelId: string) => {
    setUnreadChatChannels((prev) => {
      if (!prev.has(channelId)) return prev;
      const next = new Set(prev);
      next.delete(channelId);
      return next;
    });
  }, []);

  return (
    <NotificationsContext.Provider
      value={{ notifications, navBadges, unreadCount, markNotificationReadLocal, markAllNotificationsReadLocal, clearChatChannel }}
    >
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error("useNotifications must be used within a NotificationsProvider");
  return ctx;
}
