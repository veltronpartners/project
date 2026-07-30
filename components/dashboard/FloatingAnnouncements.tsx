"use client";

import { useEffect, useState } from "react";
import { Megaphone, X, ChevronDown, ChevronUp } from "lucide-react";
import type { DashboardAnnouncement } from "@/lib/dashboard-helpers";
import { cn } from "@/lib/utils";

const DISMISSED_KEY = "veltron-dismissed-announcements";

function readDismissed(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}

export function FloatingAnnouncements({ announcements }: { announcements: DashboardAnnouncement[] }) {
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [minimized, setMinimized] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setDismissed(readDismissed());
    setMounted(true);
  }, []);

  function dismiss(id: string) {
    const next = new Set(dismissed);
    next.add(id);
    setDismissed(next);
    localStorage.setItem(DISMISSED_KEY, JSON.stringify([...next]));
  }

  if (!mounted) return null;
  const visible = announcements.filter((a) => !dismissed.has(a.id));
  if (visible.length === 0) return null;

  return (
    <div
      className={cn(
        "fixed inset-x-4 z-40 flex flex-col gap-2 sm:inset-x-auto sm:left-4 sm:w-96",
        "bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-4",
      )}
    >
      {minimized ? (
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="animate-tile-in flex w-fit items-center gap-2 rounded-full bg-veltron-charcoal px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
        >
          <Megaphone className="h-4 w-4 text-veltron-gold" />
          {visible.length} announcement{visible.length > 1 ? "s" : ""}
          <ChevronUp className="h-3.5 w-3.5" />
        </button>
      ) : (
        <>
          {visible.map((a, index) => (
            <div
              key={a.id}
              style={{ animationDelay: `${index * 60}ms` }}
              className={cn(
                "animate-tile-in relative rounded-2xl border-l-4 bg-card p-4 pr-9 shadow-xl ring-1 ring-foreground/5",
                {
                  "border-danger bg-danger/5": a.priority === "urgent",
                  "border-veltron-gold bg-accent": a.priority === "normal",
                  "border-border": a.priority === "info",
                },
              )}
            >
              <button
                type="button"
                onClick={() => dismiss(a.id)}
                aria-label="Dismiss announcement"
                className="absolute right-2.5 top-2.5 rounded-full p-1 text-text-muted transition-colors hover:bg-foreground/10 hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <p className="pr-2 text-sm font-bold text-foreground">{a.title}</p>
              <p className="mt-1 text-sm text-text-muted">{a.body}</p>
            </div>
          ))}
          {visible.length > 0 && (
            <button
              type="button"
              onClick={() => setMinimized(true)}
              className="flex w-fit items-center gap-1 self-start rounded-full bg-card px-3 py-1.5 text-xs font-medium text-text-muted shadow-sm ring-1 ring-foreground/5 transition-colors hover:text-foreground"
            >
              <ChevronDown className="h-3 w-3" />
              Minimize
            </button>
          )}
        </>
      )}
    </div>
  );
}
