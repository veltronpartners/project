"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { getUnreadCounts } from "@/app/(portal)/email/actions";

type EmailUnreadContextValue = {
  counts: Record<string, number>;
  total: number;
};

const EmailUnreadContext = createContext<EmailUnreadContextValue>({ counts: {}, total: 0 });

const POLL_INTERVAL_MS = 90_000;

/** Polls IMAP unread counts across all of the user's mailboxes — there's no
 *  push mechanism for IMAP in this codebase, so this is interval-based,
 *  paused while the tab is backgrounded. */
export function EmailUnreadProvider({ children }: { children: React.ReactNode }) {
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      if (document.hidden) return;
      try {
        const result = await getUnreadCounts();
        if (!cancelled) setCounts(result);
      } catch {
        // Mail server unreachable -- keep showing the last known counts.
      }
    }

    poll();
    const intervalId = setInterval(poll, POLL_INTERVAL_MS);

    function onVisibilityChange() {
      if (!document.hidden) poll();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);

  return <EmailUnreadContext.Provider value={{ counts, total }}>{children}</EmailUnreadContext.Provider>;
}

export function useEmailUnread() {
  return useContext(EmailUnreadContext);
}
