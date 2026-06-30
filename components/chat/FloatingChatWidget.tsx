"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { MessageCircle, X, Minus, Maximize2, Minimize2, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { sendChatMessage, markChannelRead } from "@/app/(portal)/chat/actions";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/types";

type Channel = {
  id: string;
  displayName: string;
  type: string;
  status: string;
  unread: boolean;
  lastMessage: ChatMessage | null;
};

type Position = { x: number; y: number };

export function FloatingChatWidget({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [nameById, setNameById] = useState<Map<string, string>>(new Map());
  const [body, setBody] = useState("");
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [pos, setPos] = useState<Position>({ x: 0, y: 0 });
  const dragging = useRef(false);
  const dragOffset = useRef<Position>({ x: 0, y: 0 });
  const bottomRef = useRef<HTMLDivElement>(null);
  const supabaseRef = useRef(createClient());

  // Load channels
  useEffect(() => {
    if (!open) return;
    const supabase = supabaseRef.current;
    async function load() {
      const [{ data: memberships }, { data: team }] = await Promise.all([
        supabase.from("chat_channel_members").select("channel_id, last_read_at").eq("user_id", userId),
        supabase.from("users").select("id, full_name").neq("id", userId),
      ]);
      const channelIds = (memberships ?? []).map((m: { channel_id: string }) => m.channel_id);
      const names = new Map(
        [{ id: userId, full_name: "You" }, ...(team ?? [])].map((t: { id: string; full_name: string }) => [t.id, t.full_name])
      );
      setNameById(names);
      if (!channelIds.length) return;

      const lastReadByChannel = new Map(
        (memberships ?? []).map((m: { channel_id: string; last_read_at: string | null }) => [m.channel_id, m.last_read_at])
      );

      const [{ data: chans }, { data: allMembers }, { data: recent }] = await Promise.all([
        supabase.from("chat_channels").select("*").in("id", channelIds),
        supabase.from("chat_channel_members").select("channel_id, user_id").in("channel_id", channelIds),
        supabase.from("chat_messages").select("*").in("channel_id", channelIds)
          .order("created_at", { ascending: false }).limit(500),
      ]);

      const lastMsgByChannel = new Map<string, ChatMessage>();
      for (const msg of (recent ?? []) as ChatMessage[]) {
        if (!lastMsgByChannel.has(msg.channel_id)) lastMsgByChannel.set(msg.channel_id, msg);
      }

      const list = (chans ?? []).map((c: { id: string; name: string | null; type: string; status: string; created_at: string }) => {
        let displayName = c.name ?? "Chat";
        if (c.type === "direct") {
          const otherId = (allMembers ?? []).find(
            (m: { channel_id: string; user_id: string }) => m.channel_id === c.id && m.user_id !== userId
          )?.user_id;
          displayName = otherId ? (names.get(otherId) ?? "Direct message") : "Direct message";
        }
        const lastMessage = lastMsgByChannel.get(c.id) ?? null;
        const lastReadAt = lastReadByChannel.get(c.id) ?? null;
        const unread = lastMessage && lastReadAt ? new Date(lastMessage.created_at) > new Date(lastReadAt) : false;
        return { id: c.id, displayName, type: c.type, status: c.status, unread, lastMessage };
      }).sort((a: Channel, b: Channel) => {
        const aT = a.lastMessage?.created_at ?? "";
        const bT = b.lastMessage?.created_at ?? "";
        return bT.localeCompare(aT);
      });

      setChannels(list);
      setUnreadTotal(list.filter((c: Channel) => c.unread).length);
    }
    load();
  }, [open, userId]);

  // Load messages for active channel
  useEffect(() => {
    if (!activeChannelId) return;
    const supabase = supabaseRef.current;
    supabase.from("chat_messages").select("*")
      .eq("channel_id", activeChannelId)
      .order("created_at", { ascending: true })
      .limit(200)
      .then(({ data }) => setMessages((data ?? []) as ChatMessage[]));
    markChannelRead(activeChannelId);
    setChannels((prev) => prev.map((c) => c.id === activeChannelId ? { ...c, unread: false } : c));
    setUnreadTotal((prev) => Math.max(0, prev - 1));

    const channel = supabase.channel(`float-chat:${activeChannelId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: `channel_id=eq.${activeChannelId}` },
        (payload) => {
          const msg = payload.new as ChatMessage;
          setMessages((prev) => prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]);
          markChannelRead(activeChannelId);
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [activeChannelId]);

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSend() {
    if (!activeChannelId || !body.trim()) return;
    const fd = new FormData();
    fd.set("body", body.trim());
    setBody("");
    await sendChatMessage(activeChannelId, undefined, fd);
  }

  // Dragging
  const onMouseDown = useCallback((e: React.MouseEvent) => {
    if (fullscreen) return;
    dragging.current = true;
    dragOffset.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
  }, [fullscreen, pos]);

  useEffect(() => {
    function onMouseMove(e: MouseEvent) {
      if (!dragging.current) return;
      setPos({ x: e.clientX - dragOffset.current.x, y: e.clientY - dragOffset.current.y });
    }
    function onMouseUp() { dragging.current = false; }
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => { window.removeEventListener("mousemove", onMouseMove); window.removeEventListener("mouseup", onMouseUp); };
  }, []);

  const panelStyle = fullscreen
    ? { inset: "0", width: "100%", height: "100%", transform: "none" }
    : pos.x === 0 && pos.y === 0
      ? { bottom: "80px", right: "24px", width: "380px", height: "480px" }
      : { top: `${pos.y}px`, left: `${pos.x}px`, width: "380px", height: "480px" };

  return (
    <>
      {/* Floating trigger button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-veltron-gold shadow-lg transition-transform hover:scale-105 focus:outline-none"
          aria-label="Open chat"
        >
          <MessageCircle className="h-6 w-6 text-veltron-charcoal" />
          {unreadTotal > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-danger text-[10px] font-bold text-white">
              {unreadTotal > 9 ? "9+" : unreadTotal}
            </span>
          )}
        </button>
      )}

      {/* Chat panel */}
      {open && (
        <div
          className={cn(
            "fixed z-50 flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl",
            fullscreen && "!inset-0 !w-full !h-full !rounded-none",
          )}
          style={panelStyle as React.CSSProperties}
        >
          {/* Header */}
          <div
            className="flex cursor-move items-center justify-between bg-veltron-charcoal px-4 py-3 text-white"
            onMouseDown={onMouseDown}
          >
            <div className="flex items-center gap-2 text-sm font-medium">
              <MessageCircle className="h-4 w-4" />
              {activeChannelId
                ? (channels.find((c) => c.id === activeChannelId)?.displayName ?? "Chat")
                : "Chat"}
            </div>
            <div className="flex items-center gap-1">
              {activeChannelId && (
                <button
                  onClick={() => setActiveChannelId(null)}
                  className="rounded p-1 hover:bg-white/10"
                  aria-label="Back to channel list"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                onClick={() => setFullscreen((f) => !f)}
                className="rounded p-1 hover:bg-white/10"
                aria-label={fullscreen ? "Exit full screen" : "Full screen"}
              >
                {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </button>
              <button
                onClick={() => { setOpen(false); setActiveChannelId(null); }}
                className="rounded p-1 hover:bg-white/10"
                aria-label="Close chat"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Body */}
          {!activeChannelId ? (
            // Channel list
            <div className="flex-1 overflow-y-auto p-2">
              {channels.length === 0 ? (
                <p className="p-4 text-center text-sm text-text-muted">
                  No conversations yet. Go to <a href="/chat" className="underline">Chat</a> to start one.
                </p>
              ) : (
                channels.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setActiveChannelId(c.id)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-muted/40",
                      c.unread && "font-semibold",
                    )}
                  >
                    <span className="truncate">{c.displayName}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {c.unread && <span className="h-2 w-2 rounded-full bg-veltron-gold" />}
                      {c.lastMessage && (
                        <span className="text-xs text-text-muted">
                          {new Date(c.lastMessage.created_at).toLocaleTimeString(undefined, { timeStyle: "short" })}
                        </span>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>
          ) : (
            // Messages
            <>
              <div className="flex-1 space-y-2 overflow-y-auto p-3">
                {messages.map((m) => {
                  const mine = m.sender_id === userId;
                  return (
                    <div key={m.id} className={mine ? "flex justify-end" : "flex justify-start"}>
                      <div className={cn(
                        "max-w-[75%] rounded-lg px-3 py-2 text-sm",
                        mine ? "bg-veltron-gold text-veltron-charcoal" : "bg-muted",
                      )}>
                        {!mine && (
                          <p className="mb-0.5 text-[10px] font-medium text-text-muted">
                            {nameById.get(m.sender_id) ?? "Unknown"}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap break-words">{m.body}</p>
                        <p className="mt-1 text-[10px] opacity-60">
                          {new Date(m.created_at).toLocaleTimeString(undefined, { timeStyle: "short" })}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>
              {/* Input */}
              <div className="flex items-end gap-2 border-t border-border p-2">
                <textarea
                  className="flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  rows={1}
                  placeholder="Message…"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                />
                <button
                  onClick={handleSend}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-veltron-gold text-veltron-charcoal hover:opacity-90 disabled:opacity-50"
                  disabled={!body.trim()}
                  aria-label="Send"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
