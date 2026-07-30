"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { exportAuditLog, type AuditLogExportFilters } from "./actions";

function downloadCsv(csv: string, filename: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function AuditLogExportButtons({
  filters,
  hasActiveFilters,
}: {
  filters: AuditLogExportFilters;
  hasActiveFilters: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [pendingKind, setPendingKind] = useState<"total" | "custom" | null>(null);

  function handleExport(kind: "total" | "custom") {
    setPendingKind(kind);
    startTransition(async () => {
      const csv = await exportAuditLog(kind === "custom" ? filters : {});
      downloadCsv(csv, kind === "custom" ? "veltron-audit-log-filtered.csv" : "veltron-audit-log-total.csv");
      setPendingKind(null);
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {hasActiveFilters && (
        <Button type="button" variant="outline" onClick={() => handleExport("custom")} disabled={isPending}>
          {isPending && pendingKind === "custom" ? "Preparing…" : "Download filtered"}
        </Button>
      )}
      <Button type="button" variant="outline" onClick={() => handleExport("total")} disabled={isPending}>
        {isPending && pendingKind === "total" ? "Preparing…" : "Download total"}
      </Button>
    </div>
  );
}
