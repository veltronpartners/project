import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { hasAccess } from "@/lib/permissions";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Badge } from "@/components/ui/badge";
import { ResendOnboardingLinkButton } from "./resend-onboarding-link-button";
import type { OnboardingTask, User } from "@/types";

function canManage(role: string) {
  return role === "director" || role === "cpo";
}

export default async function OnboardingTrackerPage() {
  const currentUser = await getCurrentStaffUser();
  if (!hasAccess(currentUser.role, "hr") || currentUser.role === "staff") redirect("/dashboard");

  const supabase = await createClient();
  const [{ data: staff }, { data: tasks }, { data: profiles }, { data: links }] = await Promise.all([
    supabase.from("users").select("id, full_name").order("full_name"),
    supabase.from("onboarding_tasks").select("*").order("due_date"),
    supabase.from("staff_profiles").select("user_id, onboarding_complete"),
    supabase.from("staff_onboarding_links").select("user_id, status, created_at").order("created_at", { ascending: false }),
  ]);

  const onboardedByUserId = new Map((profiles ?? []).map((p) => [p.user_id, p.onboarding_complete]));
  const latestLinkByUserId = new Map<string, { status: string; created_at: string }>();
  for (const link of links ?? []) {
    if (!latestLinkByUserId.has(link.user_id)) latestLinkByUserId.set(link.user_id, link);
  }

  const tasksByUser = new Map<string, OnboardingTask[]>();
  for (const task of (tasks ?? []) as OnboardingTask[]) {
    const list = tasksByUser.get(task.user_id) ?? [];
    list.push(task);
    tasksByUser.set(task.user_id, list);
  }

  const staffWithTasks = ((staff ?? []) as Pick<User, "id" | "full_name">[]).filter((s) =>
    tasksByUser.has(s.id),
  );

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-semibold">Onboarding Tracker</h1>

      <div className="space-y-2">
        <h2 className="font-heading text-sm font-semibold">Account onboarding</h2>
        <div className="overflow-x-hidden lg:overflow-x-auto rounded-md border border-border">
          <table className="w-full table-fixed text-sm lg:table-auto">
            <thead className="bg-muted/40 text-left text-text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Name</th>
                <th className="px-4 py-2 font-medium">Status</th>
                {canManage(currentUser.role) && <th className="px-4 py-2 font-medium">Action</th>}
              </tr>
            </thead>
            <tbody>
              {((staff ?? []) as Pick<User, "id" | "full_name">[]).map((s) => {
                const complete = onboardedByUserId.get(s.id);
                const link = latestLinkByUserId.get(s.id);
                return (
                  <tr key={s.id} className="border-t border-border">
                    <td className="px-4 py-2">
                      <Link href={`/hr/staff/${s.id}`} className="font-medium hover:underline">
                        {s.full_name}
                      </Link>
                    </td>
                    <td className="px-4 py-2">
                      {complete ? (
                        <Badge>Onboarded</Badge>
                      ) : link?.status === "expired" ? (
                        <Badge variant="outline">Link expired</Badge>
                      ) : link ? (
                        <Badge variant="outline">Link sent, awaiting completion</Badge>
                      ) : (
                        <Badge variant="outline">No link sent</Badge>
                      )}
                    </td>
                    {canManage(currentUser.role) && (
                      <td className="px-4 py-2">
                        {!complete && <ResendOnboardingLinkButton userId={s.id} />}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <h2 className="font-heading text-sm font-semibold">Onboarding tasks</h2>

      {staffWithTasks.length === 0 ? (
        <EmptyState message="No staff currently have onboarding tasks. Add tasks from a staff member's profile." />
      ) : (
        <div className="space-y-4">
          {staffWithTasks.map((s) => {
            const tasks = tasksByUser.get(s.id) ?? [];
            const complete = tasks.filter((t) => t.status === "complete").length;
            return (
              <div key={s.id} className="rounded-md border border-border p-4">
                <div className="flex items-center justify-between">
                  <Link href={`/hr/staff/${s.id}`} className="font-medium hover:underline">
                    {s.full_name}
                  </Link>
                  <span className="text-xs text-text-muted">
                    {complete} / {tasks.length} complete
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {tasks.map((t) => (
                    <Badge
                      key={t.id}
                      variant={t.status === "complete" ? "default" : "outline"}
                      className="text-xs"
                    >
                      {t.task_name}
                    </Badge>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
