"use client";

import type { AuditLogEntry } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ActivityEntryWithActor = AuditLogEntry & { actorName: string; isPartner?: boolean };

export function downloadActivityEntry(entry: ActivityEntryWithActor) {
  const fields: [string, string][] = [
    ["Timestamp", new Date(entry.created_at).toLocaleString()],
    ["Actor", entry.actorName],
    ["Action", entry.action.replace(/_/g, " ")],
    ["Resource type", entry.resource_type],
    ["Resource name", entry.resource_name ?? ""],
    ["Previous value", entry.old_value ? JSON.stringify(entry.old_value) : ""],
    ["New value", entry.new_value ? JSON.stringify(entry.new_value) : ""],
    ["IP address", entry.ip_address ?? ""],
    ["User agent", entry.user_agent ?? ""],
  ];
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv = ["Field,Value", ...fields.map(([k, v]) => `${escape(k)},${escape(v)}`)].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `activity-${entry.id}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function DetailRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-border/50 py-2 last:border-0">
      <dt className="shrink-0 text-xs font-medium text-text-muted">{label}</dt>
      <dd className={cn("min-w-0 break-words text-right text-sm text-foreground", mono && "font-mono text-xs")}>
        {value}
      </dd>
    </div>
  );
}

export function ActivityDetailDialog({
  entry,
  onClose,
}: {
  entry: ActivityEntryWithActor | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!entry} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        {entry && (
          <>
            <DialogHeader>
              <DialogTitle>Activity details</DialogTitle>
            </DialogHeader>
            <dl>
              <DetailRow label="Actor" value={entry.actorName} />
              <DetailRow label="Action" value={entry.action.replace(/_/g, " ")} />
              <DetailRow label="Resource type" value={entry.resource_type} />
              <DetailRow label="Resource name" value={entry.resource_name ?? "—"} />
              <DetailRow label="Timestamp" value={new Date(entry.created_at).toLocaleString()} />
              <DetailRow label="IP address" value={entry.ip_address ?? "—"} />
              <DetailRow label="User agent" value={entry.user_agent ?? "—"} />
              {entry.old_value != null && (
                <DetailRow label="Previous value" value={JSON.stringify(entry.old_value)} mono />
              )}
              {entry.new_value != null && (
                <DetailRow label="New value" value={JSON.stringify(entry.new_value)} mono />
              )}
            </dl>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => downloadActivityEntry(entry)}>
                Download this entry
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
