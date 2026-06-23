"use client";

import { useActionState } from "react";
import { createJobOpening, type FormState } from "../actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function JobOpeningForm({ managers }: { managers: { id: string; full_name: string }[] }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(createJobOpening, undefined);

  return (
    <form action={formAction} className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="title">Role title *</Label>
          <Input id="title" name="title" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="department">Department</Label>
          <Input id="department" name="department" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="hiring_manager_id">Hiring manager</Label>
          <Select name="hiring_manager_id">
            <SelectTrigger id="hiring_manager_id">
              <SelectValue placeholder="Assign a hiring manager" />
            </SelectTrigger>
            <SelectContent>
              {managers.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.full_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="headcount">Headcount</Label>
          <Input id="headcount" name="headcount" type="number" min={1} defaultValue={1} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="target_close_date">Target close date</Label>
          <Input id="target_close_date" name="target_close_date" type="date" />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Role description</Label>
        <Textarea id="description" name="description" rows={4} />
      </div>

      {state?.error && <p className="text-sm text-danger">{state.error}</p>}

      <Button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create role"}
      </Button>
    </form>
  );
}
