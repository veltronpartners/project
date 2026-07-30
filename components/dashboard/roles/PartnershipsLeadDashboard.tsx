import Link from "next/link";
import { Clock, TrendingUp, Eye, Flame } from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Badge } from "@/components/ui/badge";
import { safe } from "@/lib/dashboard-helpers";
import type { createClient } from "@/lib/supabase/server";
import type { Engagement } from "@/types";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-muted text-text-muted",
  in_progress: "bg-veltron-gold-muted text-veltron-charcoal",
  approved: "bg-success/15 text-success",
  declined: "bg-danger/15 text-danger",
  under_review: "bg-warning/15 text-warning",
};

export async function PartnershipsLeadDashboard({ supabase }: { supabase: Awaited<ReturnType<typeof createClient>> }) {
  const engagements = await safe<Engagement[]>(
    supabase.from("engagements").select("*").order("created_at", { ascending: false }),
    [],
  );

  const pending = engagements.filter((e) => e.overall_status === "pending").length;
  const inProgress = engagements.filter((e) => e.overall_status === "in_progress").length;
  const underReview = engagements.filter((e) => e.overall_status === "under_review").length;
  const highPriority = engagements.filter(
    (e) => e.priority_level === "high" && (e.overall_status === "pending" || e.overall_status === "in_progress"),
  ).length;

  const recent = engagements.slice(0, 8);

  return (
    <>
      <h1 className="font-display text-3xl font-bold tracking-tight lg:font-heading lg:text-2xl lg:font-semibold lg:tracking-normal">
        Pipeline Dashboard
      </h1>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="Pending" value={pending} icon={Clock} color="slate" />
        <StatCard label="In progress" value={inProgress} icon={TrendingUp} color="sky" />
        <StatCard label="Under review" value={underReview} icon={Eye} color="amber" />
        <StatCard label="High priority open" value={highPriority} icon={Flame} color="red" />
      </div>

      <section>
        <h2 className="mb-3 font-heading text-lg font-medium">Recent intakes</h2>
        {recent.length === 0 ? (
          <EmptyState message="No engagement intakes yet — start one from Engagement Intake → New Intake." />
        ) : (
          <div className="space-y-2">
            {recent.map((e) => (
              <Link
                key={e.id}
                href={`/intake/${e.id}/stage/${e.current_stage}`}
                className="flex items-center justify-between gap-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-foreground/5 transition-all duration-200 active:scale-[0.98] lg:rounded-xl lg:p-3 lg:hover:-translate-y-0.5 lg:hover:shadow-md lg:active:scale-100"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold lg:font-medium">{e.company_name}</p>
                  <p className="text-xs text-text-muted">
                    {e.ref_number} · Stage {e.current_stage}/6
                    {e.priority_level && ` · ${e.priority_level} priority`}
                  </p>
                </div>
                <Badge className={cn("border-0 shrink-0 capitalize", STATUS_STYLES[e.overall_status])}>
                  {e.overall_status.replace("_", " ")}
                </Badge>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
