"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { logAudit } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";
import { isDirector } from "@/lib/permissions";

export type FormState = { error?: string } | undefined;

function canManageHr(role: string) {
  return role === "director" || role === "hr_officer";
}

const cycleSchema = z.object({
  name: z.string().min(1, "Cycle name is required"),
  cadence: z.enum(["quarterly", "biannual"]),
  period_start: z.string().min(1, "Start date is required"),
  period_end: z.string().min(1, "End date is required"),
});

export async function createReviewCycle(_prevState: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentStaffUser();
  if (!canManageHr(user.role)) return { error: "Only HR or a Director can create a review cycle." };

  const parsed = cycleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };

  const reviewerIds = formData.getAll("reviewee_ids[]").map(String);
  const supabase = await createClient();

  const { data: cycle, error } = await supabase
    .from("performance_review_cycles")
    .insert({ ...parsed.data, status: "active", created_by: user.id })
    .select("id")
    .single();
  if (error || !cycle) return { error: "Couldn't create the cycle: " + (error?.message ?? "") };

  if (reviewerIds.length > 0) {
    const rows = reviewerIds.map((id) => ({
      cycle_id: cycle.id,
      user_id: id,
      reviewer_id: user.id,
    }));
    const { data: created } = await supabase.from("performance_reviews").insert(rows).select("id, user_id");

    await Promise.all(
      (created ?? []).map((r) =>
        createNotification({
          userId: r.user_id,
          type: "task_due",
          title: `Performance review opened: ${parsed.data.name}`,
          link: `/hr/performance/review/${r.id}`,
        }),
      ),
    );
  }

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "performance_review_cycle",
    resourceId: cycle.id,
    resourceName: parsed.data.name,
  });

  revalidatePath("/hr/performance");
  return undefined;
}

const reviewSchema = z.object({
  overall_rating: z.coerce.number().int().min(1).max(5).optional(),
  strengths: z.string().optional(),
  areas_for_improvement: z.string().optional(),
  reviewer_comments: z.string().optional(),
  employee_comments: z.string().optional(),
});

export async function submitReview(reviewId: string, _prevState: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentStaffUser();
  const supabase = await createClient();

  const { data: review } = await supabase.from("performance_reviews").select("user_id, reviewer_id").eq("id", reviewId).maybeSingle();
  if (!review) return { error: "Review not found." };

  const isReviewer = review.reviewer_id === user.id || isDirector(user.role) || user.role === "hr_officer";
  const isReviewee = review.user_id === user.id;
  if (!isReviewer && !isReviewee) return { error: "You don't have permission to edit this review." };

  const parsed = reviewSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };

  const update: Record<string, unknown> = {};
  if (isReviewer) {
    if (parsed.data.overall_rating !== undefined) update.overall_rating = parsed.data.overall_rating;
    if (formData.has("strengths")) update.strengths = parsed.data.strengths || null;
    if (formData.has("areas_for_improvement")) update.areas_for_improvement = parsed.data.areas_for_improvement || null;
    if (formData.has("reviewer_comments")) update.reviewer_comments = parsed.data.reviewer_comments || null;
  }
  if (isReviewee && formData.has("employee_comments")) {
    update.employee_comments = parsed.data.employee_comments || null;
  }

  const markComplete = formData.get("status") === "complete" && isReviewer;
  if (markComplete) {
    update.status = "complete";
    update.submitted_at = new Date().toISOString();
  } else if (Object.keys(update).length > 0) {
    update.status = "in_progress";
  }

  const { error } = await supabase.from("performance_reviews").update(update).eq("id", reviewId);
  if (error) return { error: "Couldn't save the review: " + error.message };

  if (markComplete) {
    await createNotification({
      userId: review.user_id,
      type: "task_due",
      title: "Your performance review is complete",
      link: "/hr/performance",
    });
  }

  await logAudit({
    actorId: user.id,
    action: "updated",
    resourceType: "performance_review",
    resourceId: reviewId,
  });

  revalidatePath(`/hr/performance/review/${reviewId}`);
  return undefined;
}
