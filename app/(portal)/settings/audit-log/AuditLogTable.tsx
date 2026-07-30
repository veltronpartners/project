"use client";

import { useState } from "react";
import { ActivityDetailDialog, type ActivityEntryWithActor } from "@/components/shared/ActivityDetail";

export function AuditLogTable({ rows }: { rows: ActivityEntryWithActor[] }) {
  const [selected, setSelected] = useState<ActivityEntryWithActor | null>(null);

  return (
    <>
      <div className="overflow-x-hidden lg:overflow-x-auto rounded-md border border-border">
        <table className="w-full table-fixed text-sm lg:table-auto">
          <thead className="bg-muted/40 text-left text-text-muted">
            <tr>
              <th className="px-4 py-2 font-medium">Timestamp</th>
              <th className="px-4 py-2 font-medium">Actor</th>
              <th className="px-4 py-2 font-medium">Action</th>
              <th className="px-4 py-2 font-medium">Resource</th>
              <th className="px-4 py-2 font-medium">Name</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((entry) => (
              <tr
                key={entry.id}
                onClick={() => setSelected(entry)}
                className="cursor-pointer border-t border-border transition-colors hover:bg-muted/40"
              >
                <td className="px-4 py-2 text-text-muted">{new Date(entry.created_at).toLocaleString()}</td>
                <td className="px-4 py-2">
                  {entry.actorName}
                  {entry.isPartner && <span className="ml-1 text-xs text-text-muted">(Partner)</span>}
                </td>
                <td className="px-4 py-2 capitalize">{entry.action.replace(/_/g, " ")}</td>
                <td className="px-4 py-2 text-text-muted">{entry.resource_type}</td>
                <td className="px-4 py-2">{entry.resource_name ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ActivityDetailDialog entry={selected} onClose={() => setSelected(null)} />
    </>
  );
}
