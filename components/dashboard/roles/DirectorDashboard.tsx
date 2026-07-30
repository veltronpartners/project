import { Briefcase, AlertTriangle, ClipboardList, ShieldAlert } from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { TaskCard } from "@/components/dashboard/TaskCard";
import { RecentActivityFeed } from "@/components/dashboard/RecentActivityFeed";
import { CommissionBalanceCard } from "@/components/dashboard/CommissionBalanceCard";
import { PortfolioHealthDonut } from "@/components/dashboard/charts/PortfolioHealthDonut";
import { HealthBadge } from "@/components/shared/HealthBadge";
import { safe, resolveActorNames } from "@/lib/dashboard-helpers";
import { getAvailableBalance } from "@/app/(portal)/commissions/actions";
import type { createClient } from "@/lib/supabase/server";
import type { AuditLogEntry, Decision, PortfolioCompany } from "@/types";

export async function DirectorDashboard({
  userId,
  supabase,
}: {
  userId: string;
  supabase: Awaited<ReturnType<typeof createClient>>;
}) {
  const [portfolios, decisions, activityRaw, openIntakes, conflicts, commissionBalance] = await Promise.all([
    safe<PortfolioCompany[]>(supabase.from("portfolio_companies").select("*").order("name"), []),
    safe<Decision[]>(
      supabase.from("decisions").select("*").not("review_date", "is", null).order("review_date").limit(5),
      [],
    ),
    safe<AuditLogEntry[]>(
      supabase.from("audit_log").select("*").order("created_at", { ascending: false }).limit(5),
      [],
    ),
    safe<{ id: string }[]>(
      supabase.from("engagements").select("id").in("overall_status", ["pending", "in_progress"]),
      [],
    ),
    safe<{ id: string }[]>(supabase.from("conflict_register").select("id").eq("status", "open"), []),
    getAvailableBalance(supabase, userId),
  ]);

  const actorNames = await resolveActorNames(
    supabase,
    [...new Set(activityRaw.map((a) => a.actor_id).filter(Boolean))] as string[],
  );
  const activity = activityRaw.map((a) => ({
    ...a,
    actorName: a.actor_id ? (actorNames.get(a.actor_id) ?? "Unknown") : "System",
  }));

  const atRisk = portfolios.filter((p) => p.health_indicator === "red").length;
  const needsAttention = portfolios.filter((p) => p.health_indicator === "yellow").length;
  const onTrack = portfolios.filter((p) => p.health_indicator === "green").length;

  return (
    <>
      <h1 className="font-display text-3xl font-bold tracking-tight lg:font-heading lg:text-2xl lg:font-semibold lg:tracking-normal">
        Command Dashboard
      </h1>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="Total portfolios" value={portfolios.length} icon={Briefcase} color="violet" />
        <StatCard label="At-risk portfolios" value={atRisk} icon={AlertTriangle} color="red" />
        <StatCard label="Open engagement intakes" value={openIntakes.length} icon={ClipboardList} color="sky" />
        <StatCard label="Open compliance flags" value={conflicts.length} icon={ShieldAlert} color="rose" />
      </div>

      <CommissionBalanceCard balance={commissionBalance} currency="NGN" />

      <div className="grid gap-6 md:grid-cols-2">
        <section>
          <h2 className="mb-3 font-heading text-lg font-medium">Portfolio health</h2>
          {portfolios.length === 0 ? (
            <EmptyState message="No portfolio companies yet — add your first one from Portfolio → Add New Portfolio." />
          ) : (
            <div className="space-y-2">
              <PortfolioHealthDonut green={onTrack} yellow={needsAttention} red={atRisk} />
              {portfolios.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-foreground/5 transition-shadow duration-200 lg:rounded-xl lg:p-3 lg:hover:shadow-md"
                >
                  <span className="text-sm font-semibold lg:font-medium">{p.name}</span>
                  <HealthBadge status={p.health_indicator} />
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-3 font-heading text-lg font-medium">Decisions due for review</h2>
          {decisions.length === 0 ? (
            <EmptyState message="No decisions are currently due for review." />
          ) : (
            <div className="space-y-2">
              {decisions.map((d) => (
                <TaskCard key={d.id} title={`${d.log_id} — ${d.decision_summary}`} dueDate={d.review_date} status={d.status} />
              ))}
            </div>
          )}
        </section>
      </div>

      <section>
        <h2 className="mb-3 font-heading text-lg font-medium">Recent activity</h2>
        {activity.length === 0 ? (
          <EmptyState message="Nothing has been logged yet." />
        ) : (
          <RecentActivityFeed entries={activity} />
        )}
      </section>
    </>
  );
}
