"use client";

import { useActionState } from "react";
import { recordDiligenceRating } from "@/app/(portal)/intake/actions";
import type { FormState } from "@/app/(portal)/intake/actions";
import { DILIGENCE_RATING_LABELS, type DiligenceRating } from "@/lib/vcore";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function DiligenceRatingForm({
  engagementId,
  allowedRatings,
  currentRating,
}: {
  engagementId: string;
  allowedRatings: DiligenceRating[];
  currentRating: string | null;
}) {
  const action = recordDiligenceRating.bind(null, engagementId);
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, undefined);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3 rounded-md border border-veltron-gold/30 bg-accent p-4">
      <div className="space-y-1">
        <label className="text-xs font-medium text-text-muted">Diligence rating</label>
        <Select name="diligence_rating" defaultValue={currentRating ?? undefined}>
          <SelectTrigger className="w-56">
            <SelectValue placeholder="Select rating" />
          </SelectTrigger>
          <SelectContent>
            {allowedRatings.map((r) => (
              <SelectItem key={r} value={r}>
                {DILIGENCE_RATING_LABELS[r]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Recording…" : currentRating ? "Update rating" : "Record diligence rating"}
      </Button>
    </form>
  );
}
