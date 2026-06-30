"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

/** Plays a subtle chime when a new notification row lands for this user.
 *  Uses the browser's AudioContext with a generated tone so no audio file
 *  is needed — no CDN, no 404 risk. */
export function SoundNotificationPlayer({ userId }: { userId: string }) {
  const isFirstRef = useRef(true);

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

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`sound-notifications:${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        () => {
          // Skip the first event which fires immediately on subscribe with any
          // pre-existing row diff — only play for genuinely new arrivals.
          if (isFirstRef.current) {
            isFirstRef.current = false;
            return;
          }
          playChime();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  return null;
}
