import Link from "next/link";
import { ShieldAlert, FileClock } from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { RecentActivityFeed } from "@/components/dashboard/RecentActivityFeed";
import { CommissionBalanceCard } from "@/components/dashboard/CommissionBalanceCard";
import { safe, resolveActorNames } from "@/lib/dashboard-helpers";
import { getAvailableBalance } from "@/app/(portal)/commissions/actions";
import type { createClient } from "@/lib/supabase/server";
import type { AuditLogEntry, Contract } from "@/types";

export async function GovernanceRiskDashboard({
  userId,
  supabase,
}: {
  userId: string;
  supabase: Awaited<ReturnType<typeof createClient>>;
}) {
  const sixtyDaysOut = new Date();
  sixtyDaysOut.setDate(sixtyDaysOut.getDate() + 60);

  const [openConflicts, expiringContracts, activityRaw, commissionBalance] = await Promise.all([
    safe<{ id: string }[]>(supabase.from("conflict_register").select("id").eq("status", "open"), []),
    safe<Contract[]>(
      supabase
        .from("contracts")
        .select("*")
        .lte("expiry_date", sixtyDaysOut.toISOString().slice(0, 10))
        .neq("status", "expired")
        .neq("status", "terminated")
        .order("expiry_date"),
      [],
    ),
    safe<AuditLogEntry[]>(
      supabase.from("audit_log").select("*").order("created_at", { ascending: false }).limit(5),
      [],
    ),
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

  return (
    <>
      <h1 className="font-display text-3xl font-bold tracking-tight lg:font-heading lg:text-2xl lg:font-semibold lg:tracking-normal">
        Compliance Dashboard
      </h1>

      <div className="grid grid-cols-2 gap-3 lg:gap-4">
        <StatCard label="Open conflict declarations" value={openConflicts.length} icon={ShieldAlert} color="red" />
        <StatCard
          label="Contracts expiring within 60 days"
          value={expiringContracts.length}
          icon={FileClock}
          color="amber"
        />
      </div>

      <CommissionBalanceCard balance={commissionBalance} currency="NGN" />

      <section>
        <h2 className="mb-3 font-heading text-lg font-medium">Contracts expiring soon</h2>
        {expiringContracts.length === 0 ? (
          <EmptyState message="No contracts are expiring within 60 days." />
        ) : (
          <div className="space-y-2">
            {expiringContracts.map((c) => (
              <Link
                key={c.id}
                href="/compliance/contracts"
                className="flex items-center justify-between gap-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-foreground/5 transition-transform active:scale-[0.98] lg:rounded-md lg:border lg:border-warning/30 lg:bg-warning/5 lg:p-2 lg:px-3 lg:shadow-none lg:ring-0 lg:active:scale-100"
              >
                <span className="truncate text-sm font-semibold lg:font-medium">{c.title}</span>
                <span className="shrink-0 text-xs text-text-muted">
                  expires {c.expiry_date ? new Date(c.expiry_date).toLocaleDateString() : "—"}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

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
