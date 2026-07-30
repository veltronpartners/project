"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Paperclip, Star, Archive, Trash2, MailOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { archiveMessage, deleteMessage, toggleStar, markAsRead } from "@/app/(portal)/email/actions";
import { Button } from "@/components/ui/button";
import { parseFromHeader, avatarInitial, avatarColorClass } from "@/lib/mail/format";
import type { MessageSummary } from "@/lib/mail/imap";

const SWIPE_THRESHOLD = 72;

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

      <div className="divide-y divide-border/70">
        {messages.map((m) => (
          <MessageRow
            key={m.uid}
            message={m}
            mailbox={mailbox}
            folder={folder}
            active={m.uid === activeUid}
            selected={selected.has(m.uid)}
            onToggleSelect={() => toggle(m.uid)}
          />
        ))}
      </div>
    </div>
  );
}

function MessageRow({
  message,
  mailbox,
  folder,
  active,
  selected,
  onToggleSelect,
}: {
  message: MessageSummary;
  mailbox: string;
  folder: string;
  active: boolean;
  selected: boolean;
  onToggleSelect: () => void;
}) {
  const { name } = parseFromHeader(message.from);
  const [, startTransition] = useTransition();
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startXRef = useRef<number | null>(null);

  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType !== "touch") return;
    startXRef.current = e.clientX;
    setDragging(true);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (startXRef.current === null) return;
    const delta = e.clientX - startXRef.current;
    setDragX(Math.max(-120, Math.min(0, delta)));
  }
  function endDrag() {
    if (Math.abs(dragX) > SWIPE_THRESHOLD) {
      startTransition(() => {
        archiveMessage(mailbox, folder, message.uid);
      });
    }
    setDragX(0);
    setDragging(false);
    startXRef.current = null;
  }

  return (
    <div className="relative overflow-hidden">
      <div className="absolute inset-y-0 right-0 flex w-20 items-center justify-center bg-veltron-gold text-veltron-charcoal lg:hidden">
        <Archive className="h-5 w-5" />
      </div>
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        style={{ transform: `translateX(${dragX}px)`, transition: dragging ? "none" : "transform 200ms ease" }}
        className={cn(
          "group flex items-center gap-2 bg-card px-2 py-2.5 sm:px-3",
          active ? "bg-accent" : "hover:bg-muted/40",
        )}
      >
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggleSelect}
          aria-label={`Select message: ${message.subject}`}
        />
        <button
          type="button"
          onClick={() => startTransition(() => toggleStar(mailbox, folder, message.uid, !message.flagged))}
          className="shrink-0 p-1 text-text-muted hover:text-veltron-gold"
          aria-label={message.flagged ? "Unstar" : "Star"}
        >
          <Star className={message.flagged ? "h-4 w-4 fill-veltron-gold text-veltron-gold" : "h-4 w-4"} />
        </button>
        <div
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
            avatarColorClass(name),
          )}
        >
          {avatarInitial(name)}
        </div>
        <Link
          href={`/email?mailbox=${encodeURIComponent(mailbox)}&folder=${encodeURIComponent(folder)}&uid=${message.uid}`}
          className="min-w-0 flex-1"
        >
          <div className="flex items-center justify-between gap-2">
            <span className={cn("truncate text-sm", !message.seen && "font-semibold text-foreground")}>{name}</span>
            <span className="shrink-0 text-xs text-text-muted group-hover:hidden">
              {new Date(message.date).toLocaleDateString()}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-text-muted">
            <span className="truncate">{message.subject}</span>
            {message.hasAttachments && <Paperclip className="h-3 w-3 shrink-0" />}
          </div>
        </Link>
        <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Archive"
            onClick={() => startTransition(() => archiveMessage(mailbox, folder, message.uid))}
          >
            <Archive className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Delete"
            onClick={() => startTransition(() => deleteMessage(mailbox, folder, message.uid))}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
          {!message.seen && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Mark as read"
              onClick={() => startTransition(() => markAsRead(mailbox, folder, message.uid))}
            >
              <MailOpen className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
