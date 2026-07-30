import { EmptyState } from "@/components/dashboard/EmptyState";
import { TaskCard } from "@/components/dashboard/TaskCard";
import { safe } from "@/lib/dashboard-helpers";
import type { createClient } from "@/lib/supabase/server";

// project_tasks isn't in types/index.ts yet (Projects module isn't fully typed).
type ProjectTaskRow = { id: string; title: string; due_date: string | null; status: string };

export async function StaffDashboard({
  userId,
  supabase,
}: {
  userId: string;
  supabase: Awaited<ReturnType<typeof createClient>>;
}) {
  const tasks = await safe<ProjectTaskRow[]>(
    supabase.from("project_tasks").select("id, title, due_date, status").eq("assignee_id", userId).order("due_date"),
    [],
  );

  return (
    <>
      <h1 className="font-display text-3xl font-bold tracking-tight lg:font-heading lg:text-2xl lg:font-semibold lg:tracking-normal">
        My Dashboard
      </h1>

      <section>
        <h2 className="mb-3 font-heading text-lg font-medium">My tasks</h2>
        {tasks.length === 0 ? (
          <EmptyState message="You have no open tasks." />
        ) : (
          <div className="space-y-2">
            {tasks.map((t) => (
              <TaskCard key={t.id} title={t.title} dueDate={t.due_date} status={t.status} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
