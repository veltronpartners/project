"use client";

import { updateJobOpeningStatus } from "../actions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const OPTIONS = [
  { value: "open", label: "Open" },
  { value: "on_hold", label: "On hold" },
  { value: "filled", label: "Filled" },
  { value: "closed", label: "Closed" },
];

export function JobOpeningStatusSelect({
  jobOpeningId,
  status,
  disabled,
}: {
  jobOpeningId: string;
  status: string;
  disabled: boolean;
}) {
  return (
    <Select
      defaultValue={status}
      disabled={disabled}
      onValueChange={(next) => updateJobOpeningStatus(jobOpeningId, next)}
    >
      <SelectTrigger className="w-[160px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {OPTIONS.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
