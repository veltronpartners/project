"use client";

import { useState } from "react";
import { updateGoalProgress } from "./actions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { EmployeeGoal } from "@/types";

export function GoalProgressControl({ goal }: { goal: EmployeeGoal }) {
  const [currentValue, setCurrentValue] = useState(String(goal.current_value ?? 0));
  const [status, setStatus] = useState(goal.status);
  const [pending, setPending] = useState(false);

  async function save() {
    setPending(true);
    await updateGoalProgress(goal.id, Number(currentValue) || 0, status);
    setPending(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        type="number"
        step="any"
        value={currentValue}
        onChange={(e) => setCurrentValue(e.target.value)}
        className="h-8 w-24"
      />
      <Select value={status} onValueChange={(v) => setStatus(v as EmployeeGoal["status"])}>
        <SelectTrigger className="h-8 w-36">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="not_started">Not started</SelectItem>
          <SelectItem value="in_progress">In progress</SelectItem>
          <SelectItem value="complete">Complete</SelectItem>
          <SelectItem value="at_risk">At risk</SelectItem>
        </SelectContent>
      </Select>
      <Button type="button" size="sm" disabled={pending} onClick={save}>
        {pending ? "Saving…" : "Update"}
      </Button>
    </div>
  );
}
