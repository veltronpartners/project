"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const OnlineUsersContext = createContext<Set<string>>(new Set());

export function useOnlineUsers() {
  return useContext(OnlineUsersContext);
}

/** Tracks who currently has the portal open, portal-wide (not just while on
 * the Chat page) -- matches how Slack/Teams show presence: green means the
 * app is open somewhere, not that they're looking at this exact thread.
 * Ephemeral by design (Supabase Realtime Presence) -- no DB writes, no
 * "last seen" column to keep in sync, resets naturally on disconnect. */
export function ChatPresenceProvider({
  userId,
  children,
}: {
  userId: string;
  children: React.ReactNode;
}) {
  const [online, setOnline] = useState<Set<string>>(new Set());

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel("portal-presence", {
      config: { presence: { key: userId } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        setOnline(new Set(Object.keys(channel.presenceState())));
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  return <OnlineUsersContext.Provider value={online}>{children}</OnlineUsersContext.Provider>;
}
