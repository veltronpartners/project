import { redirect } from "next/navigation";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { hasAccess } from "@/lib/permissions";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Badge } from "@/components/ui/badge";
import { NewComplianceItemForm } from "./new-compliance-item-form";
import type { KbArticle, StaffComplianceItem } from "@/types";

const ITEM_TYPE_LABELS: Record<string, string> = {
  id_document: "ID Document",
  work_permit: "Work Permit",
  contract: "Contract",
  nda: "NDA",
  certification: "Certification",
  other: "Other",
};

function expiryStatus(expiryDate: string | null): { label: string; style: string } {
  if (!expiryDate) return { label: "No expiry", style: "bg-muted text-text-muted" };
  const days = (new Date(expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  if (days < 0) return { label: "Expired", style: "bg-danger/15 text-danger" };
  if (days <= 30) return { label: "Expiring soon", style: "bg-warning/15 text-warning" };
  return { label: "Valid", style: "bg-success/15 text-success" };
}

export default async function HrCompliancePage() {
  const user = await getCurrentStaffUser();
  if (!hasAccess(user.role, "hr") || user.role === "staff") redirect("/dashboard");

  const supabase = await createClient();
  const [{ data: items }, { data: staff }, { data: policies }, { data: acks }] = await Promise.all([
    supabase.from("staff_compliance_items").select("*").order("expiry_date", { ascending: true, nullsFirst: false }),
    supabase.from("users").select("id, full_name").eq("is_active", true).order("full_name"),
    supabase.from("kb_articles").select("id, title").eq("category", "policy").eq("is_published", true).order("title"),
    supabase.from("policy_acknowledgments").select("user_id, kb_article_id"),
  ]);

  const itemRows = (items ?? []) as StaffComplianceItem[];
  const staffRows = staff ?? [];
  const policyRows = (policies ?? []) as Pick<KbArticle, "id" | "title">[];
  const nameById = new Map(staffRows.map((s) => [s.id, s.full_name]));
  const ackSet = new Set((acks ?? []).map((a) => `${a.user_id}:${a.kb_article_id}`));

  return (
    <div className="space-y-8">
      <h1 className="font-heading text-2xl font-semibold">HR Compliance</h1>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-lg font-medium">Document &amp; certification expiry</h2>
        </div>
        <NewComplianceItemForm staff={staffRows} />
        {itemRows.length === 0 ? (
          <EmptyState message="No compliance items tracked yet." />
        ) : (
          <div className="overflow-x-hidden lg:overflow-x-auto rounded-md border border-border">
            <table className="w-full table-fixed text-sm lg:table-auto">
              <thead className="bg-muted/40 text-left text-text-muted">
                <tr>
                  <th className="px-4 py-2 font-medium">Staff</th>
                  <th className="px-4 py-2 font-medium">Type</th>
                  <th className="px-4 py-2 font-medium">Title</th>
                  <th className="px-4 py-2 font-medium">Expiry</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {itemRows.map((item) => {
                  const status = expiryStatus(item.expiry_date);
                  return (
                    <tr key={item.id} className="border-t border-border">
                      <td className="px-4 py-2">{nameById.get(item.user_id) ?? "—"}</td>
                      <td className="px-4 py-2 text-text-muted">{ITEM_TYPE_LABELS[item.item_type]}</td>
                      <td className="px-4 py-2">{item.title}</td>
                      <td className="px-4 py-2 text-text-muted">
                        {item.expiry_date ? new Date(item.expiry_date).toLocaleDateString() : "—"}
                      </td>
                      <td className="px-4 py-2">
                        <Badge className={`border-0 ${status.style}`}>{status.label}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-lg font-medium">Policy acknowledgment</h2>
        {policyRows.length === 0 ? (
          <EmptyState message="No published policies in the Knowledge Base yet." />
        ) : (
          <div className="overflow-x-hidden lg:overflow-x-auto rounded-md border border-border">
            <table className="w-full table-fixed text-sm lg:table-auto">
              <thead className="bg-muted/40 text-left text-text-muted">
                <tr>
                  <th className="px-4 py-2 font-medium">Staff</th>
                  {policyRows.map((p) => (
                    <th key={p.id} className="px-4 py-2 font-medium">
                      {p.title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {staffRows.map((s) => (
                  <tr key={s.id} className="border-t border-border">
                    <td className="px-4 py-2 font-medium">{s.full_name}</td>
                    {policyRows.map((p) => (
                      <td key={p.id} className="px-4 py-2">
                        {ackSet.has(`${s.id}:${p.id}`) ? (
                          <Badge className="border-0 bg-success/15 text-success">Acknowledged</Badge>
                        ) : (
                          <Badge variant="outline">Pending</Badge>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
