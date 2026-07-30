"use client";

import { useEffect, useRef, useState, useCallback, useTransition } from "react";
import { MessageCircle, X, Maximize2, Minimize2, Send, Users, Plus, ArrowLeft, Hash, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { sendChatMessage, markChannelRead, createGroupChannel, getOrCreateDirectChannel } from "@/app/(portal)/chat/actions";
import { useOnlineUsers } from "@/components/chat/ChatPresenceProvider";
import { useNotifications } from "@/components/shared/NotificationsProvider";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/types";

type Channel = {
  id: string;
  displayName: string;
  type: string;
  status: string;
  unread: boolean;
  lastMessage: ChatMessage | null;
  otherMemberId: string | null;
};

type StaffMember = { id: string; full_name: string; role: string };
type Position = { x: number; y: number };
type View = "list" | "thread" | "new-group" | "new-dm";

export function FloatingChatWidget({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [view, setView] = useState<View>("list");
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [nameById, setNameById] = useState<Map<string, string>>(new Map());
  const [body, setBody] = useState("");
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [pos, setPos] = useState<Position>({ x: 0, y: 0 });
  const [dmQuery, setDmQuery] = useState("");
  const [isStartingDm, startDmCreate] = useTransition();

  const online = useOnlineUsers();
  const { clearChatChannel } = useNotifications();

  // New group form state
  const [allStaff, setAllStaff] = useState<StaffMember[]>([]);
  const [groupName, setGroupName] = useState("");
  const [groupPurpose, setGroupPurpose] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [groupError, setGroupError] = useState<string | null>(null);
  const [isCreatingGroup, startGroupCreate] = useTransition();

  const dragging = useRef(false);
  const dragOffset = useRef<Position>({ x: 0, y: 0 });
  const bottomRef = useRef<HTMLDivElement>(null);
  const supabaseRef = useRef(createClient());

  // Sidebar "Chat" nav item dispatches this instead of navigating.
  useEffect(() => {
    function onOpenRequest() {
      setOpen(true);
      setView("list");
    }
    window.addEventListener("veltron:open-chat", onOpenRequest);
    return () => window.removeEventListener("veltron:open-chat", onOpenRequest);
  }, []);

  // Load channels when widget opens
  useEffect(() => {
    if (!open) return;
    const supabase = supabaseRef.current;
    async function load() {
      const [{ data: memberships }, { data: team }] = await Promise.all([
        supabase.from("chat_channel_members").select("channel_id, last_read_at").eq("user_id", userId),
        supabase.from("users").select("id, full_name, role"),
      ]);
      const channelIds = (memberships ?? []).map((m: { channel_id: string }) => m.channel_id);
      const names = new Map(
        [{ id: userId, full_name: "You" }, ...(team ?? [])].map((t: { id: string; full_name: string }) => [t.id, t.full_name])
      );
      setNameById(names);
      setAllStaff((team ?? []).filter((t: { id: string }) => t.id !== userId) as StaffMember[]);
      if (!channelIds.length) { setChannels([]); setUnreadTotal(0); return; }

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
        let otherMemberId: string | null = null;
        if (c.type === "direct") {
          otherMemberId = (allMembers ?? []).find(
            (m: { channel_id: string; user_id: string }) => m.channel_id === c.id && m.user_id !== userId
          )?.user_id ?? null;
          displayName = otherMemberId ? (names.get(otherMemberId) ?? "Direct message") : "Direct message";
        }
        const lastMessage = lastMsgByChannel.get(c.id) ?? null;
        const lastReadAt = lastReadByChannel.get(c.id) ?? null;
        const unread = lastMessage && lastReadAt ? new Date(lastMessage.created_at) > new Date(lastReadAt) : false;
        return { id: c.id, displayName, type: c.type, status: c.status, unread, lastMessage, otherMemberId };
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
    clearChatChannel(activeChannelId);
    setChannels((prev) => prev.map((c) => c.id === activeChannelId ? { ...c, unread: false } : c));
    setUnreadTotal((prev) => Math.max(0, prev - 1));

    const channel = supabase.channel(`float-chat:${activeChannelId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: `channel_id=eq.${activeChannelId}` },
        (payload) => {
          const msg = payload.new as ChatMessage;
          setMessages((prev) => prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]);
          markChannelRead(activeChannelId);
          clearChatChannel(activeChannelId);
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [activeChannelId]);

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

  function handleOpenGroup() {
    setGroupName("");
    setGroupPurpose("");
    setSelectedMembers([]);
    setGroupError(null);
    setView("new-group");
  }

  function handleCreateGroup() {
    if (!groupName.trim()) { setGroupError("Group name is required."); return; }
    if (!groupPurpose.trim()) { setGroupError("Purpose is required."); return; }
    if (selectedMembers.length === 0) { setGroupError("Select at least one member."); return; }
    setGroupError(null);

    startGroupCreate(async () => {
      const fd = new FormData();
      fd.set("name", groupName.trim());
      fd.set("purpose", groupPurpose.trim());
      selectedMembers.forEach((id) => fd.append("member_ids", id));
      const result = await createGroupChannel(undefined, fd);
      if (result?.error) {
        setGroupError(result.error);
      } else {
        setView("list");
        // Reload channels after a moment so new group appears
        setTimeout(() => setOpen((o) => { if (o) setOpen(false); setOpen(true); return true; }), 300);
      }
    });
  }

  function handleStartDm(otherId: string) {
    startDmCreate(async () => {
      const channelId = await getOrCreateDirectChannel(otherId);
      if (channelId) {
        // Make sure the channel shows up in state even if it's brand new.
        setChannels((prev) =>
          prev.some((c) => c.id === channelId)
            ? prev
            : [
                {
                  id: channelId,
                  displayName: nameById.get(otherId) ?? "Direct message",
                  type: "direct",
                  status: "active",
                  unread: false,
                  lastMessage: null,
                  otherMemberId: otherId,
                },
                ...prev,
              ],
        );
        setActiveChannelId(channelId);
        setView("thread");
        setDmQuery("");
      }
    });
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
    ? { inset: "0", width: "100%", height: "100dvh", transform: "none" }
    : pos.x === 0 && pos.y === 0
      ? { bottom: "80px", right: "24px", width: "380px", height: "500px" }
      : { top: `${pos.y}px`, left: `${pos.x}px`, width: "380px", height: "500px" };

  const activeChannel = channels.find((c) => c.id === activeChannelId);
  const activeIsOnline = activeChannel?.otherMemberId ? online.has(activeChannel.otherMemberId) : false;

  const filteredStaff = allStaff.filter((s) =>
    s.full_name.toLowerCase().includes(dmQuery.trim().toLowerCase())
  );

  function headerTitle() {
    if (view === "new-group") return "New group chat";
    if (view === "new-dm") return "New message";
    if (view === "thread") return activeChannel?.displayName ?? "Chat";
    return "Chat";
  }

  return (
    <>
      {!open && (
        <button
          onClick={() => { setOpen(true); setView("list"); }}
          className="fixed right-6 z-50 hidden h-14 w-14 items-center justify-center rounded-full bg-veltron-gold shadow-lg transition-transform hover:scale-105 focus:outline-none bottom-[calc(1.5rem+env(safe-area-inset-bottom))] lg:flex"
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

      {open && (
        <div
          className={cn(
            "fixed z-50 flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl",
            fullscreen && "!inset-0 !w-full !h-full !rounded-none",
            // A 380px floating panel doesn't fit a phone-width viewport — force
            // the same edge-to-edge treatment as the manual fullscreen toggle.
            "max-sm:!inset-0 max-sm:!w-full max-sm:!h-dvh max-sm:!rounded-none",
          )}
          style={panelStyle as React.CSSProperties}
        >
          {/* Header */}
          <div
            className={cn(
              "flex cursor-move items-center justify-between bg-veltron-charcoal px-4 py-3 text-white",
              "max-sm:pt-[calc(0.75rem+env(safe-area-inset-top))]",
              fullscreen && "pt-[calc(0.75rem+env(safe-area-inset-top))]",
            )}
            onMouseDown={onMouseDown}
          >
            <div className="flex items-center gap-2 text-sm font-medium">
              {view === "thread" && activeChannel?.type === "group" && <Hash className="h-4 w-4" />}
              {view === "thread" && activeChannel?.type === "direct" && <MessageCircle className="h-4 w-4" />}
              {view === "new-group" && <Users className="h-4 w-4" />}
              {view === "new-dm" && <UserPlus className="h-4 w-4" />}
              {view === "list" && <MessageCircle className="h-4 w-4" />}
              <span className="truncate max-w-[160px]">{headerTitle()}</span>
              {view === "thread" && activeChannel?.type === "direct" && (
                <span
                  title={activeIsOnline ? "Online" : "Offline"}
                  className={cn(
                    "inline-block h-2 w-2 shrink-0 rounded-full",
                    activeIsOnline ? "bg-success" : "bg-white/30",
                  )}
                />
              )}
            </div>
            <div className="flex items-center gap-1">
              {(view === "thread" || view === "new-group" || view === "new-dm") && (
                <button
                  onClick={() => { setView("list"); setActiveChannelId(null); }}
                  className="rounded p-1 hover:bg-white/10"
                  aria-label="Back"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
              )}
              <button onClick={() => setFullscreen((f) => !f)} className="rounded p-1 hover:bg-white/10" aria-label="Toggle fullscreen">
                {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </button>
              <button onClick={() => { setOpen(false); setView("list"); setActiveChannelId(null); }} className="rounded p-1 hover:bg-white/10" aria-label="Close">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Channel list */}
          {view === "list" && (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-3 py-2">
                <span className="text-xs font-medium text-text-muted">Conversations</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => { setDmQuery(""); setView("new-dm"); }}
                    className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-veltron-gold hover:bg-veltron-gold/10"
                    title="New direct message"
                  >
                    <UserPlus className="h-3.5 w-3.5" /> DM
                  </button>
                  <button
                    onClick={handleOpenGroup}
                    className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-veltron-gold hover:bg-veltron-gold/10"
                    title="New group chat"
                  >
                    <Plus className="h-3.5 w-3.5" /> Group
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-2">
                {channels.length === 0 ? (
                  <p className="p-4 text-center text-sm text-text-muted">
                    No conversations yet. Start a direct message or group above.
                  </p>
                ) : (
                  channels.map((c) => {
                    const isOnline = c.otherMemberId ? online.has(c.otherMemberId) : false;
                    return (
                      <button
                        key={c.id}
                        onClick={() => { setActiveChannelId(c.id); setView("thread"); }}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-muted/40",
                          c.unread && "font-semibold",
                        )}
                      >
                        <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] text-text-muted">
                          {c.type === "group" ? <Hash className="h-3.5 w-3.5" /> : <MessageCircle className="h-3.5 w-3.5" />}
                          {c.type === "direct" && (
                            <span
                              className={cn(
                                "absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full border border-card",
                                isOnline ? "bg-success" : "bg-text-muted/40",
                              )}
                            />
                          )}
                        </span>
                        <span className="flex-1 truncate">{c.displayName}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          {c.unread && <span className="h-2 w-2 rounded-full bg-veltron-gold" />}
                          {c.lastMessage && (
                            <span className="text-xs text-text-muted">
                              {new Date(c.lastMessage.created_at).toLocaleTimeString(undefined, { timeStyle: "short" })}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Thread view */}
          {view === "thread" && (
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
              <div
                className={cn(
                  "flex items-end gap-2 border-t border-border p-2",
                  "max-sm:pb-[calc(0.5rem+env(safe-area-inset-bottom))]",
                  fullscreen && "pb-[calc(0.5rem+env(safe-area-inset-bottom))]",
                )}
              >
                <textarea
                  className="flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  rows={1}
                  placeholder="Message…"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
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

          {/* New direct message picker */}
          {view === "new-dm" && (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="border-b border-border p-2">
                <input
                  autoFocus
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  placeholder="Search staff…"
                  value={dmQuery}
                  onChange={(e) => setDmQuery(e.target.value)}
                />
              </div>
              <div className="flex-1 overflow-y-auto p-2">
                {filteredStaff.length === 0 ? (
                  <p className="p-4 text-center text-sm text-text-muted">No staff found.</p>
                ) : (
                  filteredStaff.map((s) => {
                    const isOnline = online.has(s.id);
                    return (
                      <button
                        key={s.id}
                        onClick={() => handleStartDm(s.id)}
                        disabled={isStartingDm}
                        className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-muted/40 disabled:opacity-50"
                      >
                        <span
                          className={cn(
                            "h-2 w-2 shrink-0 rounded-full",
                            isOnline ? "bg-success" : "bg-text-muted/40",
                          )}
                        />
                        <span className="flex-1 truncate">{s.full_name}</span>
                        <span className="text-xs capitalize text-text-muted">{s.role.replace(/_/g, " ")}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* New group form */}
          {view === "new-group" && (
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-text-muted">Group name *</label>
                <input
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  placeholder="e.g. Marketing Team"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-text-muted">Purpose *</label>
                <textarea
                  className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  rows={2}
                  placeholder="What is this group for?"
                  value={groupPurpose}
                  onChange={(e) => setGroupPurpose(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-text-muted">Members *</label>
                <div className="max-h-44 overflow-y-auto rounded-md border border-border">
                  {allStaff.map((s) => {
                    const isOnline = online.has(s.id);
                    return (
                      <label key={s.id} className="flex cursor-pointer items-center gap-2 px-3 py-2 hover:bg-muted/40">
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 rounded"
                          checked={selectedMembers.includes(s.id)}
                          onChange={(e) => {
                            setSelectedMembers((prev) =>
                              e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)
                            );
                          }}
                        />
                        <span
                          className={cn(
                            "h-1.5 w-1.5 shrink-0 rounded-full",
                            isOnline ? "bg-success" : "bg-text-muted/40",
                          )}
                        />
                        <span className="text-sm">{s.full_name}</span>
                        <span className="ml-auto text-xs capitalize text-text-muted">{s.role.replace(/_/g, " ")}</span>
                      </label>
                    );
                  })}
                </div>
                {selectedMembers.length > 0 && (
                  <p className="text-xs text-text-muted">{selectedMembers.length} member{selectedMembers.length > 1 ? "s" : ""} selected</p>
                )}
              </div>
              {groupError && <p className="text-xs text-danger">{groupError}</p>}
              <button
                onClick={handleCreateGroup}
                disabled={isCreatingGroup}
                className="w-full rounded-md bg-veltron-gold py-2 text-sm font-medium text-veltron-charcoal hover:opacity-90 disabled:opacity-50"
              >
                {isCreatingGroup ? "Creating…" : "Create group"}
              </button>
              <p className="text-xs text-text-muted text-center">Group chats require director approval before becoming active.</p>
            </div>
          )}
        </div>
      )}
    </>
  );
}
