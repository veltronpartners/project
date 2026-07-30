"use client";

import { useActionState, useMemo, useState } from "react";
import { createCommissionSplit, type CommissionFormState } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

type FoundingPerson = { id: string; full_name: string; roleLabel: string };

export function CommissionSplitForm({
  people,
  isDirector,
}: {
  people: FoundingPerson[];
  isDirector: boolean;
}) {
  const [state, formAction, pending] = useActionState<CommissionFormState, FormData>(createCommissionSplit, undefined);
  const [totalAmount, setTotalAmount] = useState<number>(0);
  const [percentages, setPercentages] = useState<Record<string, number>>({});

  const totalPct = useMemo(() => Object.values(percentages).reduce((sum, v) => sum + (v || 0), 0), [percentages]);

  return (
    <form action={formAction} className="space-y-4 rounded-2xl border border-border bg-card p-4">
      <h3 className="font-heading text-sm font-semibold">New commission split</h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="title">Deal / title *</Label>
          <Input id="title" name="title" required placeholder="e.g. Acme Co. advisory fee" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="total_amount">Total amount *</Label>
          <div className="flex gap-1.5">
            <Input
              id="currency"
              name="currency"
              defaultValue="NGN"
              className="w-16 shrink-0 px-2 text-center"
              maxLength={3}
            />
            <Input
              id="total_amount"
              name="total_amount"
              type="number"
              min="1"
              step="0.01"
              required
              value={totalAmount || ""}
              onChange={(e) => setTotalAmount(Number(e.target.value))}
            />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Split by percentage</Label>
        <div className="space-y-1.5">
          {people.map((p) => {
            const pct = percentages[p.id] ?? 0;
            const amount = totalAmount > 0 ? Math.round(totalAmount * pct) / 100 : 0;
            return (
              <div key={p.id} className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-1.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{p.full_name}</p>
                  <p className="text-xs text-text-muted">{p.roleLabel}</p>
                </div>
                <Input
                  name={`pct_${p.id}`}
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={pct || ""}
                  onChange={(e) => setPercentages((prev) => ({ ...prev, [p.id]: Number(e.target.value) }))}
                  className="w-20 text-right"
                  placeholder="0"
                />
                <span className="w-6 shrink-0 text-xs text-text-muted">%</span>
                <span className="w-28 shrink-0 text-right text-xs text-text-muted">
                  {amount > 0 ? amount.toLocaleString() : "—"}
                </span>
              </div>
            );
          })}
        </div>
        <p className="text-xs text-text-muted">Total allocated: {totalPct}%</p>
      </div>

      {state?.error && <p className="text-sm text-danger">{state.error}</p>}

      <Button type="submit" disabled={pending}>
        {pending ? "Submitting…" : isDirector ? "Create & approve" : "Submit for director approval"}
      </Button>
    </form>
  );
}
