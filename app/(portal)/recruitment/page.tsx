import Link from "next/link";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { canEdit } from "@/lib/permissions";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { StatCard } from "@/components/dashboard/StatCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { JobOpening } from "@/types";

const STAGE_LABELS = ["Sourcing", "Shortlisting", "Interviewing/Assessment", "Negotiation", "Offer", "Close"];

const STATUS_STYLES: Record<string, string> = {
  open: "bg-success/15 text-success",
  on_hold: "bg-warning/15 text-warning",
  filled: "bg-veltron-gold-muted text-veltron-charcoal",
  closed: "bg-muted text-text-muted",
};

export default async function RecruitmentPage() {
  const user = await getCurrentStaffUser();
  const supabase = await createClient();

  const { data: openings } = await supabase.from("job_openings").select("*").order("created_at", { ascending: false });
  const rows = (openings ?? []) as JobOpening[];

  const { data: candidates } = await supabase
    .from("candidates")
    .select("current_stage, outcome")
    .is("outcome", null);
  const stageCounts = STAGE_LABELS.map((_, i) => (candidates ?? []).filter((c) => c.current_stage === i + 1).length);

  const openCount = rows.filter((r) => r.status === "open").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-2xl font-semibold">Recruitment</h1>
        {canEdit(user.role, "recruitment") && (
          <Button asChild>
            <Link href="/recruitment/new">New Role</Link>
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Open roles" value={openCount} />
        {STAGE_LABELS.map((label, i) => (
          <StatCard key={label} label={label} value={stageCounts[i]} />
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState message="No roles yet — create the first one." />
      ) : (
        <div className="overflow-x-hidden lg:overflow-x-auto rounded-md border border-border">
          <table className="w-full table-fixed text-sm lg:table-auto">
            <thead className="bg-muted/40 text-left text-text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Ref</th>
                <th className="px-4 py-2 font-medium">Role</th>
                <th className="px-4 py-2 font-medium">Department</th>
                <th className="px-4 py-2 font-medium">Headcount</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Target Close</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-border hover:bg-muted/30">
                  <td className="px-4 py-2 text-text-muted">{r.ref_number}</td>
                  <td className="px-4 py-2">
                    <Link href={`/recruitment/${r.id}`} className="font-medium hover:underline">
                      {r.title}
                    </Link>
                  </td>
                  <td className="px-4 py-2 text-text-muted">{r.department ?? "—"}</td>
                  <td className="px-4 py-2 text-text-muted">{r.headcount}</td>
                  <td className="px-4 py-2">
                    <Badge className={`border-0 capitalize ${STATUS_STYLES[r.status]}`}>{r.status.replace("_", " ")}</Badge>
                  </td>
                  <td className="px-4 py-2 text-text-muted">
                    {r.target_close_date ? new Date(r.target_close_date).toLocaleDateString() : "—"}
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
