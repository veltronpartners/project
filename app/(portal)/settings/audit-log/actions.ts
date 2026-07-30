"use server";

import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { hasAccess } from "@/lib/permissions";

const EXPORT_ROW_LIMIT = 20000;

export type AuditLogExportFilters = {
  resource_type?: string;
  from?: string;
  to?: string;
};

export async function exportAuditLog(filters: AuditLogExportFilters): Promise<string> {
  const user = await getCurrentStaffUser();
  if (!hasAccess(user.role, "audit_log")) throw new Error("Not authorized.");

  const supabase = await createClient();
  let query = supabase
    .from("audit_log")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(EXPORT_ROW_LIMIT);
  if (filters.resource_type) query = query.eq("resource_type", filters.resource_type);
  if (filters.from) query = query.gte("created_at", filters.from);
  if (filters.to) query = query.lte("created_at", filters.to);

  const { data } = await query;
  const rows = data ?? [];

  const actorIds = [...new Set(rows.map((r) => r.actor_id).filter(Boolean))] as string[];
  const [{ data: staff }, { data: partners }] = actorIds.length
    ? await Promise.all([
        supabase.from("users").select("id, full_name").in("id", actorIds),
        supabase.from("partner_contacts").select("id, full_name").in("id", actorIds),
      ])
    : [{ data: [] as { id: string; full_name: string }[] }, { data: [] as { id: string; full_name: string }[] }];
  const nameById = new Map([...(staff ?? []), ...(partners ?? [])].map((a) => [a.id, a.full_name]));

  const headers = [
    "Timestamp",
    "Actor",
    "Action",
    "Resource type",
    "Resource name",
    "Previous value",
    "New value",
    "IP address",
    "User agent",
  ];
  const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csvRows = rows.map((r) =>
    [
      new Date(r.created_at).toLocaleString(),
      r.actor_id ? (nameById.get(r.actor_id) ?? r.actor_id) : "System",
      r.action.replace(/_/g, " "),
      r.resource_type,
      r.resource_name ?? "",
      r.old_value ? JSON.stringify(r.old_value) : "",
      r.new_value ? JSON.stringify(r.new_value) : "",
      r.ip_address ?? "",
      r.user_agent ?? "",
    ]
      .map(escape)
      .join(","),
  );

  return [headers.map(escape).join(","), ...csvRows].join("\n");
}
