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

const complianceItemSchema = z.object({
  user_id: z.string().min(1, "Select an employee"),
  item_type: z.string().min(1, "Select a type"),
  title: z.string().min(1, "Title is required"),
  issue_date: z.string().optional(),
  expiry_date: z.string().optional(),
});

export async function addComplianceItem(_prevState: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentStaffUser();
  if (!canManageHr(user.role)) return { error: "Only HR or a Director can add a compliance item." };

  const parsed = complianceItemSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };

  const supabase = await createClient();
  const { error } = await supabase.from("staff_compliance_items").insert({
    user_id: parsed.data.user_id,
    item_type: parsed.data.item_type,
    title: parsed.data.title,
    issue_date: emptyToNull(formData.get("issue_date")),
    expiry_date: emptyToNull(formData.get("expiry_date")),
    notes: emptyToNull(formData.get("notes")),
  });
  if (error) return { error: "Couldn't add the item: " + error.message };

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "staff_compliance_item",
    resourceName: parsed.data.title,
  });

  revalidatePath("/hr/compliance");
  return undefined;
}

export async function acknowledgePolicy(kbArticleId: string) {
  const user = await getCurrentStaffUser();
  const supabase = await createClient();

  const { error } = await supabase
    .from("policy_acknowledgments")
    .insert({ user_id: user.id, kb_article_id: kbArticleId })
    .select()
    .maybeSingle();
  if (error && !error.message.includes("duplicate")) return;

  revalidatePath(`/kb/${kbArticleId}`);
  revalidatePath("/hr/compliance");
}
