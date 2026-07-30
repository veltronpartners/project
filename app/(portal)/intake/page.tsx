import Link from "next/link";
import { LayoutList, Kanban } from "lucide-react";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { canEdit } from "@/lib/permissions";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { IntakeBoard } from "@/components/intake/IntakeBoard";
import type { Engagement } from "@/types";
import { healthScoreBand } from "@/lib/vcore";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-muted text-text-muted",
  in_progress: "bg-veltron-gold-muted text-veltron-charcoal",
  approved: "bg-success/15 text-success",
  declined: "bg-danger/15 text-danger",
  under_review: "bg-warning/15 text-warning",
};

export default async function IntakeListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; view?: string }>;
}) {
  const user = await getCurrentStaffUser();
  const { q, view } = await searchParams;
  const isBoard = view === "board";
  const supabase = await createClient();

  let query = supabase.from("engagements").select("*").order("created_at", { ascending: false });
  if (q) query = query.ilike("company_name", `%${q}%`);
  const { data: engagements } = await query;
  const rows = (engagements ?? []) as Engagement[];

  const viewHref = (v: string) => `/intake?${new URLSearchParams({ ...(q ? { q } : {}), view: v }).toString()}`;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-2xl font-semibold">Engagement Intake</h1>
        {canEdit(user.role, "intake") && (
          <Button asChild>
            <Link href="/intake/new">New Intake</Link>
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <form className="flex gap-2" method="get">
          {isBoard && <input type="hidden" name="view" value="board" />}
          <Input name="q" placeholder="Search by company name" defaultValue={q ?? ""} className="max-w-sm" />
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>
        <div className="flex gap-1 rounded-lg border border-border p-1">
          <Link
            href={viewHref("list")}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium",
              !isBoard ? "bg-veltron-gold-muted text-veltron-charcoal" : "text-text-muted hover:bg-muted/40",
            )}
          >
            <LayoutList className="h-3.5 w-3.5" />
            List
          </Link>
          <Link
            href={viewHref("board")}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium",
              isBoard ? "bg-veltron-gold-muted text-veltron-charcoal" : "text-text-muted hover:bg-muted/40",
            )}
          >
            <Kanban className="h-3.5 w-3.5" />
            Board
          </Link>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState message="No engagement intakes yet — start one with New Intake." />
      ) : isBoard ? (
        <IntakeBoard engagements={rows} canDrag={canEdit(user.role, "intake")} />
      ) : (
        <div className="overflow-x-hidden lg:overflow-x-auto rounded-md border border-border">
          <table className="w-full table-fixed text-sm lg:table-auto">
            <thead className="bg-muted/40 text-left text-text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Ref #</th>
                <th className="px-4 py-2 font-medium">Company</th>
                <th className="px-4 py-2 font-medium">Type</th>
                <th className="px-4 py-2 font-medium">Stage</th>
                <th className="px-4 py-2 font-medium">Health Score</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Priority</th>
                <th className="px-4 py-2 font-medium">Target Date</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id} className="border-t border-border hover:bg-muted/30">
                  <td className="px-4 py-2 font-mono text-xs">
                    <Link href={`/intake/${e.id}/stage/${e.current_stage}`} className="hover:underline">
                      {e.ref_number}
                    </Link>
                  </td>
                  <td className="px-4 py-2 font-medium">{e.company_name}</td>
                  <td className="px-4 py-2 text-text-muted">{e.engagement_type ?? "—"}</td>
                  <td className="px-4 py-2 text-text-muted">{e.current_stage} / 6</td>
                  <td className="px-4 py-2 text-text-muted">
                    {e.health_score !== null ? `${e.health_score} — ${healthScoreBand(e.health_score)}` : "—"}
                  </td>
                  <td className="px-4 py-2">
                    <Badge className={cn("border-0", STATUS_STYLES[e.overall_status])}>
                      {e.overall_status.replace("_", " ")}
                    </Badge>
                  </td>
                  <td className="px-4 py-2 text-text-muted">{e.priority_level ?? "—"}</td>
                  <td className="px-4 py-2 text-text-muted">
                    {e.target_decision_date ? new Date(e.target_decision_date).toLocaleDateString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
