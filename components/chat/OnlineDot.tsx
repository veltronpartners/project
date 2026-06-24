"use client";

import { useOnlineUsers } from "./ChatPresenceProvider";
import { cn } from "@/lib/utils";

export function OnlineDot({
  userId,
  className,
  showLabel,
}: {
  userId: string;
  className?: string;
  showLabel?: boolean;
}) {
  const online = useOnlineUsers();
  const isOnline = online.has(userId);

  if (showLabel) {
    return (
      <span className="flex items-center gap-1.5 text-xs text-text-muted">
        <span
          className={cn("inline-block h-2 w-2 shrink-0 rounded-full", isOnline ? "bg-success" : "bg-text-muted/40", className)}
        />
        {isOnline ? "Online" : "Offline"}
      </span>
    );
  }

  return (
    <span
      title={isOnline ? "Online" : "Offline"}
      className={cn(
        "inline-block h-2 w-2 shrink-0 rounded-full",
        isOnline ? "bg-success" : "bg-text-muted/40",
        className,
      )}
    />
  );
}
