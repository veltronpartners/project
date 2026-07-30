import Link from "next/link";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { canEdit } from "@/lib/permissions";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Meeting } from "@/types";

const PAGE_SIZE = 30;

export default async function MeetingsListPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await getCurrentStaffUser();
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  const [{ data: upcoming }, { data: past, count: pastCount }] = await Promise.all([
    supabase
      .from("meetings")
      .select("*")
      .gte("date", nowIso)
      .neq("status", "cancelled")
      .order("date", { ascending: true }),
    supabase
      .from("meetings")
      .select("*", { count: "exact" })
      .or(`date.lt.${nowIso},status.eq.cancelled`)
      .order("date", { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
  ]);

  const upcomingRows = (upcoming ?? []) as Meeting[];
  const pastRows = (past ?? []) as Meeting[];
  const totalPastPages = Math.max(1, Math.ceil((pastCount ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-2xl font-semibold">Meetings</h1>
        {canEdit(user.role, "calendar") && (
          <Button asChild>
            <Link href="/calendar">Schedule Meeting</Link>
          </Button>
        )}
      </div>

      <section className="space-y-2">
        <h2 className="font-heading text-lg font-medium">Upcoming</h2>
        {upcomingRows.length === 0 ? (
          <EmptyState message="No upcoming meetings." />
        ) : (
          <MeetingTable rows={upcomingRows} />
        )}
      </section>

      <section className="space-y-2">
        <h2 className="font-heading text-lg font-medium">Past</h2>
        {pastRows.length === 0 ? (
          <EmptyState message="No past meetings." />
        ) : (
          <>
            <MeetingTable rows={pastRows} />
            {totalPastPages > 1 && (
              <div className="flex items-center justify-between text-sm text-text-muted">
                <span>
                  Page {page} of {totalPastPages}
                </span>
                <div className="flex gap-2">
                  {page > 1 && (
                    <Button asChild variant="outline" size="sm">
                      <Link href={`?page=${page - 1}`}>Previous</Link>
                    </Button>
                  )}
                  {page < totalPastPages && (
                    <Button asChild variant="outline" size="sm">
                      <Link href={`?page=${page + 1}`}>Next</Link>
                    </Button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function MeetingTable({ rows }: { rows: Meeting[] }) {
  return (
    <div className="overflow-x-hidden lg:overflow-x-auto rounded-md border border-border">
      <table className="w-full table-fixed text-sm lg:table-auto">
        <thead className="bg-muted/40 text-left text-text-muted">
          <tr>
            <th className="px-4 py-2 font-medium">Title</th>
            <th className="px-4 py-2 font-medium">Type</th>
            <th className="px-4 py-2 font-medium">Date</th>
            <th className="px-4 py-2 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.id} className="border-t border-border hover:bg-muted/30">
              <td className="px-4 py-2">
                <Link href={`/meetings/${m.id}`} className="font-medium hover:underline">
                  {m.title}
                </Link>
              </td>
              <td className="px-4 py-2 text-text-muted">{m.meeting_type ?? "—"}</td>
              <td className="px-4 py-2 text-text-muted">
                {new Date(m.date).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
              </td>
              <td className="px-4 py-2">
                <Badge variant="outline" className="capitalize">
                  {m.status}
                </Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
