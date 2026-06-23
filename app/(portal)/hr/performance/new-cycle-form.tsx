"use client";

import { useActionState, useState } from "react";
import { createReviewCycle, type FormState } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function NewCycleForm({ staff }: { staff: { id: string; full_name: string }[] }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(createReviewCycle, undefined);
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        New Cycle
      </Button>
    );
  }

  return (
    <form action={formAction} className="space-y-4 rounded-md border border-border p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="name">Cycle name *</Label>
          <Input id="name" name="name" placeholder="Q1 2026" required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="cadence">Cadence *</Label>
          <Select name="cadence" defaultValue="quarterly">
            <SelectTrigger id="cadence">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="quarterly">Quarterly</SelectItem>
              <SelectItem value="biannual">Bi-annual</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="period_start">Period start *</Label>
          <Input id="period_start" name="period_start" type="date" required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="period_end">Period end *</Label>
          <Input id="period_end" name="period_end" type="date" required />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Include staff in this cycle</Label>
        <div className="grid max-h-48 gap-2 overflow-y-auto rounded-md border border-border p-3 sm:grid-cols-2">
          {staff.map((s) => (
            <label key={s.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="reviewee_ids[]" value={s.id} />
              {s.full_name}
            </label>
          ))}
        </div>
      </div>

      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create cycle"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
