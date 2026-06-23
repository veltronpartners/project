"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { logAudit } from "@/lib/audit";

export type FormState = { error?: string } | undefined;

function canManageHr(role: string) {
  return role === "director" || role === "hr_officer";
}

function emptyToNull(value: FormDataEntryValue | null) {
  const str = value?.toString() ?? "";
  return str.length > 0 ? str : null;
}

const payrollSchema = z.object({
  salary_amount: z.string().optional(),
  salary_currency: z.string().optional(),
  pay_frequency: z.string().optional(),
  bank_name: z.string().optional(),
  bank_account_number: z.string().optional(),
  bank_account_name: z.string().optional(),
  tax_id: z.string().optional(),
  pension_id: z.string().optional(),
});

export async function upsertPayrollInfo(userId: string, _prevState: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentStaffUser();
  if (!canManageHr(user.role)) return { error: "Only HR or a Director can edit payroll information." };

  const parsed = payrollSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };

  const supabase = await createClient();
  const { error } = await supabase.from("payroll_info").upsert(
    {
      user_id: userId,
      salary_amount: emptyToNull(formData.get("salary_amount")),
      salary_currency: emptyToNull(formData.get("salary_currency")) ?? "NGN",
      pay_frequency: emptyToNull(formData.get("pay_frequency")),
      bank_name: emptyToNull(formData.get("bank_name")),
      bank_account_number: emptyToNull(formData.get("bank_account_number")),
      bank_account_name: emptyToNull(formData.get("bank_account_name")),
      tax_id: emptyToNull(formData.get("tax_id")),
      pension_id: emptyToNull(formData.get("pension_id")),
    },
    { onConflict: "user_id" },
  );
  if (error) return { error: "Couldn't save payroll info: " + error.message };

  await logAudit({
    actorId: user.id,
    action: "updated",
    resourceType: "payroll_info",
    resourceId: userId,
  });

  revalidatePath(`/hr/staff/${userId}/payroll`);
  return undefined;
}
