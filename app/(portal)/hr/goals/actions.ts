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

const goalSchema = z.object({
  user_id: z.string().min(1, "Select an employee"),
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  target_value: z.string().optional(),
  unit: z.string().optional(),
  due_date: z.string().optional(),
});

export async function createGoal(_prevState: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentStaffUser();
  if (!canManageHr(user.role)) return { error: "Only HR or a Director can assign a goal." };

  const parsed = goalSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };

  const supabase = await createClient();
  const { error } = await supabase.from("employee_goals").insert({
    user_id: parsed.data.user_id,
    title: parsed.data.title,
    description: emptyToNull(formData.get("description")),
    target_value: emptyToNull(formData.get("target_value")),
    unit: emptyToNull(formData.get("unit")),
    due_date: emptyToNull(formData.get("due_date")),
    created_by: user.id,
  });
  if (error) return { error: "Couldn't create the goal: " + error.message };

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "employee_goal",
    resourceName: parsed.data.title,
  });

  revalidatePath("/hr/goals");
  return undefined;
}

export async function updateGoalProgress(goalId: string, currentValue: number, status: string) {
  const user = await getCurrentStaffUser();
  const supabase = await createClient();

  const { error } = await supabase
    .from("employee_goals")
    .update({ current_value: currentValue, status })
    .eq("id", goalId);
  if (error) return;

  await logAudit({
    actorId: user.id,
    action: "updated",
    resourceType: "employee_goal",
    resourceId: goalId,
    newValue: { current_value: currentValue, status },
  });

  revalidatePath("/hr/goals");
}
