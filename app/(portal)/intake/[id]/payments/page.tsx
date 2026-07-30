import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { canEdit, hasAccess } from "@/lib/permissions";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Badge } from "@/components/ui/badge";
import { GeneratePaymentLinkForm } from "./generate-payment-link-form";
import type { EngagementPayment } from "@/types";

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-warning/15 text-warning",
  paid: "bg-success/15 text-success",
  expired: "bg-muted text-text-muted",
  cancelled: "bg-danger/15 text-danger",
};

export default async function EngagementPaymentsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentStaffUser();
  if (!hasAccess(user.role, "intake")) redirect("/dashboard");
  const supabase = await createClient();

  const { data: engagement } = await supabase
    .from("engagements")
    .select("id, company_name")
    .eq("id", id)
    .maybeSingle();
  if (!engagement) notFound();

  const { data: payments } = await supabase
    .from("engagement_payments")
    .select("*")
    .eq("engagement_id", id)
    .order("created_at", { ascending: false });

  const headersList = await headers();
  const host = headersList.get("host") ?? "localhost:3000";
  const protocol = host.includes("localhost") ? "http" : "https";
  const origin = `${protocol}://${host}`;

  const rows = (payments ?? []) as EngagementPayment[];

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/intake/${id}`} className="text-xs text-text-muted hover:underline">
          ← Back to {engagement.company_name}
        </Link>
        <h1 className="font-heading text-2xl font-semibold">Consultation Fee Payments</h1>
      </div>

      {canEdit(user.role, "intake") && <GeneratePaymentLinkForm engagementId={id} origin={origin} />}

      {rows.length === 0 ? (
        <EmptyState message="No payment requests yet." />
      ) : (
        <div className="overflow-x-hidden lg:overflow-x-auto rounded-md border border-border">
          <table className="w-full table-fixed text-sm lg:table-auto">
            <thead className="bg-muted/40 text-left text-text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Description</th>
                <th className="px-4 py-2 font-medium">Amount</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Paid</th>
                <th className="px-4 py-2 font-medium">Link</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t border-border">
                  <td className="px-4 py-2">{p.description}</td>
                  <td className="px-4 py-2">₦{(p.amount_kobo / 100).toLocaleString()}</td>
                  <td className="px-4 py-2">
                    <Badge className={`border-0 capitalize ${STATUS_STYLES[p.status]}`}>{p.status}</Badge>
                  </td>
                  <td className="px-4 py-2 text-text-muted">
                    {p.paid_at ? new Date(p.paid_at).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-4 py-2">
                    {p.status === "pending" ? (
                      <code className="text-xs text-text-muted">{origin}/pay/{p.token}</code>
                    ) : (
                      <span className="text-text-muted">—</span>
                    )}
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
