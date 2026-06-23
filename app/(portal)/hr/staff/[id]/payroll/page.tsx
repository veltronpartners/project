import { notFound, redirect } from "next/navigation";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { PayrollForm } from "./payroll-form";
import type { PayrollInfo, User } from "@/types";

export default async function PayrollPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const currentUser = await getCurrentStaffUser();
  const canManage = currentUser.role === "director" || currentUser.role === "hr_officer";
  const isSelf = currentUser.id === id;
  if (!canManage && !isSelf) redirect("/dashboard");

  const supabase = await createClient();
  const { data: staffRow } = await supabase.from("users").select("id, full_name").eq("id", id).maybeSingle();
  if (!staffRow) notFound();
  const staffUser = staffRow as Pick<User, "id" | "full_name">;

  const { data: payroll } = await supabase.from("payroll_info").select("*").eq("user_id", id).maybeSingle();

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Payroll</h1>
        <p className="text-sm text-text-muted">{staffUser.full_name}</p>
      </div>
      <PayrollForm userId={id} payroll={payroll as PayrollInfo | null} readOnly={!canManage} />
    </div>
  );
}
