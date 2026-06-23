import { notFound } from "next/navigation";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { isDirector } from "@/lib/permissions";
import { ReviewForm } from "./review-form";
import type { PerformanceReview } from "@/types";

export default async function ReviewPage({
  params,
}: {
  params: Promise<{ reviewId: string }>;
}) {
  const { reviewId } = await params;
  const user = await getCurrentStaffUser();
  const supabase = await createClient();

  const { data: reviewRow } = await supabase.from("performance_reviews").select("*").eq("id", reviewId).maybeSingle();
  if (!reviewRow) notFound();
  const review = reviewRow as PerformanceReview;

  const isReviewer = review.reviewer_id === user.id || isDirector(user.role) || user.role === "hr_officer";
  const isReviewee = review.user_id === user.id;
  if (!isReviewer && !isReviewee) notFound();

  const { data: reviewee } = await supabase.from("users").select("full_name").eq("id", review.user_id).maybeSingle();

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Performance Review</h1>
        <p className="text-sm text-text-muted">{reviewee?.full_name}</p>
      </div>
      <ReviewForm review={review} isReviewer={isReviewer} isReviewee={isReviewee} />
    </div>
  );
}
