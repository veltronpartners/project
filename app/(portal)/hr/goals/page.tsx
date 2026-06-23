import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Badge } from "@/components/ui/badge";
import { NewGoalForm } from "./new-goal-form";
import { GoalProgressControl } from "./goal-progress-control";
import type { EmployeeGoal } from "@/types";

const STATUS_STYLES: Record<string, string> = {
  not_started: "bg-muted text-text-muted",
  in_progress: "bg-veltron-gold-muted text-veltron-charcoal",
  complete: "bg-success/15 text-success",
  at_risk: "bg-danger/15 text-danger",
};

export default async function GoalsPage() {
  const user = await getCurrentStaffUser();
  const canManage = user.role === "director" || user.role === "hr_officer";
  const supabase = await createClient();

  let query = supabase.from("employee_goals").select("*").order("created_at", { ascending: false });
  if (!canManage) query = query.eq("user_id", user.id);
  const [{ data: goals }, { data: staff }] = await Promise.all([
    query,
    canManage ? supabase.from("users").select("id, full_name").eq("is_active", true).order("full_name") : Promise.resolve({ data: [] }),
  ]);
  const rows = (goals ?? []) as EmployeeGoal[];

  const userIds = [...new Set(rows.map((g) => g.user_id))];
  const { data: people } = userIds.length
    ? await supabase.from("users").select("id, full_name").in("id", userIds)
    : { data: [] as { id: string; full_name: string }[] };
  const nameById = new Map((people ?? []).map((p) => [p.id, p.full_name]));

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-semibold">Goals &amp; KPIs</h1>

      {canManage && <NewGoalForm staff={staff ?? []} />}

      {rows.length === 0 ? (
        <EmptyState message="No goals yet." />
      ) : (
        <div className="space-y-2">
          {rows.map((g) => {
            const pct =
              g.target_value && g.target_value > 0 && g.current_value !== null
                ? Math.min(100, Math.round((g.current_value / g.target_value) * 100))
                : null;
            const isOwner = g.user_id === user.id;
            return (
              <div key={g.id} className="rounded-md border border-border p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{g.title}</p>
                    {canManage && <p className="text-xs text-text-muted">{nameById.get(g.user_id) ?? "—"}</p>}
                  </div>
                  <Badge className={`border-0 capitalize ${STATUS_STYLES[g.status]}`}>{g.status.replace("_", " ")}</Badge>
                </div>
                {g.description && <p className="mt-2 text-sm text-text-muted">{g.description}</p>}
                <p className="mt-2 text-sm">
                  {g.current_value ?? 0} / {g.target_value ?? "—"} {g.unit ?? ""}
                  {pct !== null && <span className="ml-2 text-text-muted">({pct}%)</span>}
                  {g.due_date && <span className="ml-2 text-text-muted">· due {new Date(g.due_date).toLocaleDateString()}</span>}
                </p>
                {(isOwner || canManage) && (
                  <div className="mt-3">
                    <GoalProgressControl goal={g} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
