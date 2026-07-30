"use client";

import { useState } from "react";
import Link from "next/link";
import { SendCampaignDialog } from "./send-campaign-dialog";
import type { Contact } from "@/types";

export function ContactsTable({ rows, canSendCampaign }: { rows: Contact[]; canSendCampaign: boolean }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected((prev) => (prev.size === rows.length ? new Set() : new Set(rows.map((r) => r.id))));
  }

  const selectedContacts = rows.filter((r) => selected.has(r.id));

  return (
    <div className="space-y-3">
      {canSendCampaign && selected.size > 0 && (
        <div className="flex items-center justify-between rounded-md border border-veltron-gold/30 bg-veltron-gold-muted/40 px-4 py-2">
          <span className="text-sm">{selected.size} selected</span>
          <SendCampaignDialog contacts={selectedContacts} />
        </div>
      )}
      <div className="overflow-x-hidden lg:overflow-x-auto rounded-md border border-border">
        <table className="w-full table-fixed text-sm lg:table-auto">
          <thead className="bg-muted/40 text-left text-text-muted">
            <tr>
              {canSendCampaign && (
                <th className="px-4 py-2 font-medium">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-input"
                    checked={selected.size === rows.length && rows.length > 0}
                    onChange={toggleAll}
                  />
                </th>
              )}
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Organisation</th>
              <th className="px-4 py-2 font-medium">Type</th>
              <th className="px-4 py-2 font-medium">Email</th>
              <th className="px-4 py-2 font-medium">Phone</th>
              <th className="px-4 py-2 font-medium">Last Contact</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="border-t border-border hover:bg-muted/30">
                {canSendCampaign && (
                  <td className="px-4 py-2">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-input"
                      checked={selected.has(c.id)}
                      onChange={() => toggle(c.id)}
                    />
                  </td>
                )}
                <td className="px-4 py-2">
                  <Link href={`/contacts/${c.id}`} className="font-medium hover:underline">
                    {c.full_name}
                  </Link>
                </td>
                <td className="px-4 py-2 text-text-muted">{c.organisation ?? "—"}</td>
                <td className="px-4 py-2 text-text-muted">{c.contact_type ?? "—"}</td>
                <td className="px-4 py-2 text-text-muted">{c.email ?? "—"}</td>
                <td className="px-4 py-2 text-text-muted">{c.phone ?? "—"}</td>
                <td className="px-4 py-2 text-text-muted">
                  {c.last_contact ? new Date(c.last_contact).toLocaleDateString() : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
