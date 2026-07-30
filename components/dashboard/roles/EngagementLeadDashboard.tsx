import { EmptyState } from "@/components/dashboard/EmptyState";
import { MeetingCard } from "@/components/dashboard/MeetingCard";
import { HealthBadge } from "@/components/shared/HealthBadge";
import { safe } from "@/lib/dashboard-helpers";
import type { createClient } from "@/lib/supabase/server";
import type { PortfolioCompany } from "@/types";

export async function EngagementLeadDashboard({
  userId,
  supabase,
}: {
  userId: string;
  supabase: Awaited<ReturnType<typeof createClient>>;
}) {
  const [portfolios, meetings] = await Promise.all([
    safe<PortfolioCompany[]>(supabase.from("portfolio_companies").select("*").eq("veltron_lead_id", userId), []),
    safe<{ id: string; title: string; date: string }[]>(
      supabase
        .from("meetings")
        .select("id, title, date")
        .contains("attendees", [userId])
        .gte("date", new Date().toISOString())
        .order("date")
        .limit(5),
      [],
    ),
  ]);

  return (
    <>
      <h1 className="font-display text-3xl font-bold tracking-tight lg:font-heading lg:text-2xl lg:font-semibold lg:tracking-normal">
        My Engagements
      </h1>

      <section>
        <h2 className="mb-3 font-heading text-lg font-medium">My portfolios</h2>
        {portfolios.length === 0 ? (
          <EmptyState message="No portfolio companies are assigned to you yet." />
        ) : (
          <div className="space-y-2">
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
        <h2 className="mb-3 font-heading text-lg font-medium">Upcoming meetings</h2>
        {meetings.length === 0 ? (
          <EmptyState message="No upcoming meetings on your calendar." />
        ) : (
          <div className="space-y-2">
            {meetings.map((m) => (
              <MeetingCard key={m.id} title={m.title} date={m.date} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
