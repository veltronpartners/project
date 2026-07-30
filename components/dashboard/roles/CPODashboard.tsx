import Link from "next/link";
import { UserCheck, Users, Briefcase, UserPlus } from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Badge } from "@/components/ui/badge";
import { CategoryBarChart } from "@/components/dashboard/charts/CategoryBarChart";
import { CommissionBalanceCard } from "@/components/dashboard/CommissionBalanceCard";
import { safe } from "@/lib/dashboard-helpers";
import { getAvailableBalance } from "@/app/(portal)/commissions/actions";
import type { createClient } from "@/lib/supabase/server";
import type { JobOpening, User } from "@/types";

const STATUS_STYLES: Record<string, string> = {
  open: "bg-success/15 text-success",
  on_hold: "bg-warning/15 text-warning",
  filled: "bg-veltron-gold-muted text-veltron-charcoal",
  closed: "bg-muted text-text-muted",
};

// Mirrors app/(portal)/recruitment/page.tsx's STAGE_LABELS — same six stages, same order.
const STAGE_LABELS = ["Sourcing", "Shortlisting", "Interviewing", "Negotiation", "Offer", "Close"];

export async function CPODashboard({
  userId,
  supabase,
}: {
  userId: string;
  supabase: Awaited<ReturnType<typeof createClient>>;
}) {
  const [staff, openings, candidatesInPipeline, commissionBalance] = await Promise.all([
    safe<User[]>(supabase.from("users").select("*").order("full_name"), []),
    safe<JobOpening[]>(supabase.from("job_openings").select("*").order("created_at", { ascending: false }), []),
    safe<{ id: string; current_stage: number }[]>(
      supabase.from("candidates").select("id, current_stage").is("outcome", null),
      [],
    ),
    getAvailableBalance(supabase, userId),
  ]);

  const activeStaff = staff.filter((s) => s.is_active).length;
  const openRoles = openings.filter((o) => o.status === "open");
  const stageChartData = STAGE_LABELS.map((label, i) => ({
    label,
    value: candidatesInPipeline.filter((c) => c.current_stage === i + 1).length,
  }));

  return (
    <>
      <h1 className="font-display text-3xl font-bold tracking-tight lg:font-heading lg:text-2xl lg:font-semibold lg:tracking-normal">
        People Dashboard
      </h1>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="Active staff" value={activeStaff} icon={UserCheck} color="emerald" />
        <StatCard label="Total staff" value={staff.length} icon={Users} color="blue" />
        <StatCard label="Open roles" value={openRoles.length} icon={Briefcase} color="teal" />
        <StatCard label="Candidates in pipeline" value={candidatesInPipeline.length} icon={UserPlus} color="purple" />
      </div>

      <CommissionBalanceCard balance={commissionBalance} currency="NGN" />

      {candidatesInPipeline.length > 0 && (
        <section>
          <h2 className="mb-3 font-heading text-lg font-medium">Candidates by stage</h2>
          <div className="rounded-2xl bg-card p-3 shadow-sm ring-1 ring-foreground/5 lg:rounded-xl">
            <CategoryBarChart data={stageChartData} valueLabel="Candidates" />
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 font-heading text-lg font-medium">Open roles</h2>
        {openRoles.length === 0 ? (
          <EmptyState message="No open roles right now — post one from Recruitment → New Role." />
        ) : (
          <div className="space-y-2">
            {openRoles.map((o) => (
              <Link
                key={o.id}
                href={`/recruitment/${o.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-foreground/5 transition-all duration-200 active:scale-[0.98] lg:rounded-xl lg:p-3 lg:hover:-translate-y-0.5 lg:hover:shadow-md lg:active:scale-100"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold lg:font-medium">{o.title}</p>
                  <p className="text-xs text-text-muted">{o.department ?? "—"} · headcount {o.headcount}</p>
                </div>
                <Badge className={`border-0 shrink-0 capitalize ${STATUS_STYLES[o.status]}`}>
                  {o.status.replace("_", " ")}
                </Badge>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
