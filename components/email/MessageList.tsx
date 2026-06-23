"use client";

import { useState } from "react";
import Link from "next/link";
import { Paperclip, Star, Archive, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { archiveMessage, deleteMessage } from "@/app/(portal)/email/actions";
import { Button } from "@/components/ui/button";
import type { MessageSummary } from "@/lib/mail/imap";

export function MessageList({
  messages,
  mailbox,
  folder,
  activeUid,
}: {
  messages: MessageSummary[];
  mailbox: string;
  folder: string;
  activeUid: number | null;
}) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [pending, setPending] = useState(false);

  if (messages.length === 0) {
    return <p className="p-4 text-sm text-text-muted">No messages in this folder.</p>;
  }

  function toggle(uid: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  }

  function toggleAll() {
    setSelected((prev) => (prev.size === messages.length ? new Set() : new Set(messages.map((m) => m.uid))));
  }

  async function bulkAction(action: (mailbox: string, folder: string, uid: number) => Promise<void>) {
    setPending(true);
    await Promise.all([...selected].map((uid) => action(mailbox, folder, uid)));
    setSelected(new Set());
    setPending(false);
  }

  return (
    <div>
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <input
          type="checkbox"
          checked={selected.size > 0 && selected.size === messages.length}
          onChange={toggleAll}
          aria-label="Select all"
        />
        {selected.size > 0 ? (
          <div className="flex items-center gap-1">
            <span className="mr-1 text-xs text-text-muted">{selected.size} selected</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Archive selected"
              disabled={pending}
              onClick={() => bulkAction(archiveMessage)}
            >
              <Archive className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Delete selected"
              disabled={pending}
              onClick={() => bulkAction(deleteMessage)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <span className="text-xs text-text-muted">Select messages for bulk actions</span>
        )}
      </div>

      <div className="divide-y divide-border">
        {messages.map((m) => (
          <div
            key={m.uid}
            className={cn(
              "flex items-start gap-2 px-3 py-2.5",
              m.uid === activeUid ? "bg-accent" : "hover:bg-muted/30",
            )}
          >
            <input
              type="checkbox"
              className="mt-1"
              checked={selected.has(m.uid)}
              onChange={() => toggle(m.uid)}
              aria-label={`Select message: ${m.subject}`}
            />
            <Link
              href={`/email?mailbox=${encodeURIComponent(mailbox)}&folder=${encodeURIComponent(folder)}&uid=${m.uid}`}
              className={cn("block min-w-0 flex-1", !m.seen && "font-semibold")}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm">{m.from}</span>
                <span className="shrink-0 text-xs text-text-muted">
                  {new Date(m.date).toLocaleDateString()}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-sm text-text-muted">
                {m.flagged && <Star className="h-3 w-3 fill-veltron-gold text-veltron-gold" />}
                <span className="truncate">{m.subject}</span>
                {m.hasAttachments && <Paperclip className="h-3 w-3 shrink-0" />}
              </div>
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
