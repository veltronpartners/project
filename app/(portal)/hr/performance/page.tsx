import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { hasAccess } from "@/lib/permissions";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Badge } from "@/components/ui/badge";
import { NewCycleForm } from "./new-cycle-form";
import type { PerformanceReviewCycle } from "@/types";

export default async function PerformancePage() {
  const user = await getCurrentStaffUser();
  if (!hasAccess(user.role, "hr") || user.role === "staff") redirect("/dashboard");

  const canManage = user.role === "director" || user.role === "hr_officer";
  const supabase = await createClient();

  const [{ data: cycles }, { data: staff }] = await Promise.all([
    supabase.from("performance_review_cycles").select("*").order("created_at", { ascending: false }),
    supabase.from("users").select("id, full_name").eq("is_active", true).order("full_name"),
  ]);

  const rows = (cycles ?? []) as PerformanceReviewCycle[];

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-semibold">Performance Reviews</h1>

      {canManage && <NewCycleForm staff={staff ?? []} />}

      {rows.length === 0 ? (
        <EmptyState message="No review cycles yet." />
      ) : (
        <div className="space-y-2">
          {rows.map((c) => (
            <Link
              key={c.id}
              href={`/hr/performance/${c.id}`}
              className="flex items-center justify-between rounded-md border border-border px-4 py-3 hover:bg-muted/30"
            >
              <div>
                <p className="font-medium">{c.name}</p>
                <p className="text-xs text-text-muted capitalize">
                  {c.cadence} · {new Date(c.period_start).toLocaleDateString()} – {new Date(c.period_end).toLocaleDateString()}
                </p>
              </div>
              <Badge variant="outline" className="capitalize">
                {c.status}
              </Badge>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
