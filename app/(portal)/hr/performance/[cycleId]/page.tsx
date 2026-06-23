import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { hasAccess } from "@/lib/permissions";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Badge } from "@/components/ui/badge";
import type { PerformanceReview, PerformanceReviewCycle } from "@/types";

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-warning/15 text-warning",
  in_progress: "bg-veltron-gold-muted text-veltron-charcoal",
  complete: "bg-success/15 text-success",
};

export default async function ReviewCyclePage({
  params,
}: {
  params: Promise<{ cycleId: string }>;
}) {
  const { cycleId } = await params;
  const user = await getCurrentStaffUser();
  if (!hasAccess(user.role, "hr") || user.role === "staff") redirect("/dashboard");

  const supabase = await createClient();
  const { data: cycle } = await supabase.from("performance_review_cycles").select("*").eq("id", cycleId).maybeSingle();
  if (!cycle) notFound();

  const { data: reviews } = await supabase
    .from("performance_reviews")
    .select("*")
    .eq("cycle_id", cycleId)
    .order("created_at", { ascending: false });
  const rows = (reviews ?? []) as PerformanceReview[];

  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const { data: people } = userIds.length
    ? await supabase.from("users").select("id, full_name").in("id", userIds)
    : { data: [] as { id: string; full_name: string }[] };
  const nameById = new Map((people ?? []).map((p) => [p.id, p.full_name]));

  const c = cycle as PerformanceReviewCycle;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold">{c.name}</h1>
        <p className="text-sm text-text-muted capitalize">
          {c.cadence} · {new Date(c.period_start).toLocaleDateString()} – {new Date(c.period_end).toLocaleDateString()}
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState message="No staff included in this cycle." />
      ) : (
        <div className="space-y-2">
          {rows.map((r) => (
            <Link
              key={r.id}
              href={`/hr/performance/review/${r.id}`}
              className="flex items-center justify-between rounded-md border border-border px-4 py-3 hover:bg-muted/30"
            >
              <span className="font-medium">{nameById.get(r.user_id) ?? "—"}</span>
              <Badge className={`border-0 capitalize ${STATUS_STYLES[r.status]}`}>{r.status.replace("_", " ")}</Badge>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
