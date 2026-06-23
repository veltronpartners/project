"use client";

import { useActionState } from "react";
import { submitReview, type FormState } from "../../actions";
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
import type { PerformanceReview } from "@/types";

export function ReviewForm({
  review,
  isReviewer,
  isReviewee,
}: {
  review: PerformanceReview;
  isReviewer: boolean;
  isReviewee: boolean;
}) {
  const action = submitReview.bind(null, review.id);
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, undefined);
  const readOnly = review.status === "complete";

  return (
    <form action={formAction} className="space-y-6">
      {isReviewee && (
        <div className="space-y-3 rounded-md border border-border p-4">
          <h3 className="font-heading text-sm font-semibold">Self-review</h3>
          <div className="space-y-1">
            <Label htmlFor="employee_comments">Your comments</Label>
            <Textarea
              id="employee_comments"
              name="employee_comments"
              rows={4}
              defaultValue={review.employee_comments ?? ""}
              disabled={readOnly}
            />
          </div>
        </div>
      )}

      {isReviewer && (
        <div className="space-y-3 rounded-md border border-border p-4">
          <h3 className="font-heading text-sm font-semibold">Reviewer assessment</h3>
          <div className="space-y-1">
            <Label htmlFor="overall_rating">Overall rating (1–5)</Label>
            <Select name="overall_rating" defaultValue={review.overall_rating ? String(review.overall_rating) : undefined} disabled={readOnly}>
              <SelectTrigger id="overall_rating" className="w-32">
                <SelectValue placeholder="Rate" />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 4, 5].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="strengths">Strengths</Label>
            <Textarea id="strengths" name="strengths" rows={3} defaultValue={review.strengths ?? ""} disabled={readOnly} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="areas_for_improvement">Areas for improvement</Label>
            <Textarea
              id="areas_for_improvement"
              name="areas_for_improvement"
              rows={3}
              defaultValue={review.areas_for_improvement ?? ""}
              disabled={readOnly}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="reviewer_comments">Additional comments</Label>
            <Textarea id="reviewer_comments" name="reviewer_comments" rows={3} defaultValue={review.reviewer_comments ?? ""} disabled={readOnly} />
          </div>
        </div>
      )}

      {state?.error && <p className="text-sm text-danger">{state.error}</p>}

      {!readOnly && (
        <div className="flex gap-2">
          <Button type="submit" name="status" value="in_progress" disabled={pending}>
            {pending ? "Saving…" : "Save progress"}
          </Button>
          {isReviewer && (
            <Button type="submit" name="status" value="complete" variant="outline" disabled={pending}>
              Mark complete
            </Button>
          )}
        </div>
      )}
    </form>
  );
}
