"use client";

import { useState } from "react";
import Link from "next/link";
import { ActivityDetailDialog, type ActivityEntryWithActor } from "@/components/shared/ActivityDetail";

function formatTimestamp(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function RecentActivityFeed({ entries }: { entries: ActivityEntryWithActor[] }) {
  const [selected, setSelected] = useState<ActivityEntryWithActor | null>(null);

  return (
    <>
      <div className="divide-y divide-border/50 rounded-2xl bg-card shadow-sm ring-1 ring-foreground/5 lg:rounded-xl">
        {entries.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => setSelected(entry)}
            className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/40"
          >
            <p className="min-w-0 truncate text-sm text-foreground">
              <span className="font-semibold">{entry.actorName}</span>{" "}
              <span className="text-text-muted">{entry.action.replace(/_/g, " ")}</span>
              {entry.resource_name ? <span className="text-text-muted"> — {entry.resource_name}</span> : null}
            </p>
            <span className="shrink-0 text-xs text-text-muted">{formatTimestamp(entry.created_at)}</span>
          </button>
        ))}
      </div>
      <Link
        href="/settings/audit-log"
        className="mt-2 inline-block text-xs font-medium text-veltron-gold hover:underline"
      >
        View full audit log →
      </Link>
      <ActivityDetailDialog entry={selected} onClose={() => setSelected(null)} />
    </>
  );
}
