import Link from "next/link";
import { Calendar, Users } from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { MeetingCard } from "@/components/dashboard/MeetingCard";
import { CommissionBalanceCard } from "@/components/dashboard/CommissionBalanceCard";
import { safe } from "@/lib/dashboard-helpers";
import { getAvailableBalance } from "@/app/(portal)/commissions/actions";
import type { createClient } from "@/lib/supabase/server";
import type { Contact } from "@/types";

export async function SecretaryDashboard({
  userId,
  supabase,
}: {
  userId: string;
  supabase: Awaited<ReturnType<typeof createClient>>;
}) {
  const [meetings, contacts, commissionBalance] = await Promise.all([
    safe<{ id: string; title: string; date: string }[]>(
      supabase.from("meetings").select("id, title, date").gte("date", new Date().toISOString()).order("date").limit(6),
      [],
    ),
    safe<Contact[]>(
      supabase.from("contacts").select("*").neq("status", "archived").order("created_at", { ascending: false }).limit(6),
      [],
    ),
    getAvailableBalance(supabase, userId),
  ]);

  return (
    <>
      <h1 className="font-display text-3xl font-bold tracking-tight lg:font-heading lg:text-2xl lg:font-semibold lg:tracking-normal">
        Operations Dashboard
      </h1>

      <div className="grid grid-cols-2 gap-3 lg:gap-4">
        <StatCard label="Upcoming meetings" value={meetings.length} icon={Calendar} color="orange" />
        <StatCard label="Contacts on file" value={contacts.length} icon={Users} color="teal" />
      </div>

      <CommissionBalanceCard balance={commissionBalance} currency="NGN" />

      <section>
        <h2 className="mb-3 font-heading text-lg font-medium">Upcoming meetings</h2>
        {meetings.length === 0 ? (
          <EmptyState message="No upcoming meetings on the calendar." />
        ) : (
          <div className="space-y-2">
            {meetings.map((m) => (
              <MeetingCard key={m.id} title={m.title} date={m.date} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 font-heading text-lg font-medium">Recently added contacts</h2>
        {contacts.length === 0 ? (
          <EmptyState message="No contacts yet — add your first one from Contacts → Add Contact." />
        ) : (
          <div className="space-y-2">
            {contacts.map((c) => (
              <Link
                key={c.id}
                href="/contacts"
                className="flex items-center justify-between gap-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-foreground/5 transition-all duration-200 active:scale-[0.98] lg:rounded-xl lg:p-3 lg:hover:-translate-y-0.5 lg:hover:shadow-md lg:active:scale-100"
              >
                <span className="truncate text-sm font-semibold lg:font-medium">{c.full_name}</span>
                <span className="shrink-0 text-xs text-text-muted">{c.organisation ?? c.contact_type ?? "—"}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
