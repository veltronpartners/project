import Link from "next/link";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-warning/15 text-warning",
  approved: "bg-success/15 text-success",
  declined: "bg-danger/15 text-danger",
  more_info_requested: "bg-muted text-text-muted",
};
const PAGE_SIZE = 30;

export default async function ApprovalsQueuePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await getCurrentStaffUser();
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const supabase = await createClient();

  let query = supabase
    .from("approval_requests")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (user.role === "cpo") {
    query = query.or(`routed_to_user_id.eq.${user.id},category.in.(chat_group,hr_action,user_management)`);
  } else if (user.role !== "director") {
    query = query.eq("routed_to_user_id", user.id);
  }
  const { data: requests, count } = await query;
  const rows = requests ?? [];
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-semibold">Approvals</h1>
      <p className="text-sm text-text-muted">
        Nothing irreversible or company-defining leaves Veltron without sign-off here.
      </p>

      {rows.length === 0 ? (
        <EmptyState message="No approval requests right now." />
      ) : (
        <div className="space-y-2">
          {rows.map((r) => (
            <Link
              key={r.id}
              href={`/approvals/${r.id}`}
              className="flex items-center justify-between rounded-md border border-border px-4 py-3 hover:bg-muted/30"
            >
              <div>
                <div className="text-sm font-medium">{r.summary}</div>
                <div className="text-xs text-text-muted">
                  {r.category.replace("_", " ")} · requested {new Date(r.created_at).toLocaleDateString()}
                </div>
              </div>
              <Badge className={cn("border-0", STATUS_STYLES[r.status])}>
                {r.status.replace("_", " ")}
              </Badge>
            </Link>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-text-muted">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Button asChild variant="outline" size="sm">
                <Link href={`?page=${page - 1}`}>Previous</Link>
              </Button>
            )}
            {page < totalPages && (
              <Button asChild variant="outline" size="sm">
                <Link href={`?page=${page + 1}`}>Next</Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
