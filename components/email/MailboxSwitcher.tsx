"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { useEmailUnread } from "@/components/email/EmailUnreadProvider";

export function MailboxSwitcher({
  mailboxes,
  active,
}: {
  mailboxes: string[];
  active: string;
}) {
  const { counts } = useEmailUnread();
  if (mailboxes.length <= 1) return null;
  return (
    <div className="space-y-1 border-b border-border pb-3">
      {mailboxes.map((m) => {
        const unread = counts[m] ?? 0;
        return (
          <Link
            key={m}
            href={`/email?mailbox=${encodeURIComponent(m)}`}
            className={cn(
              "flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs",
              m === active ? "bg-veltron-gold-muted font-medium text-veltron-charcoal" : "text-text-muted hover:bg-muted/40",
            )}
          >
            <span className="truncate">{m}</span>
            {unread > 0 && (
              <span className="flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white">
                {unread > 99 ? "99+" : unread}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}
