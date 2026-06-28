"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { logAudit } from "@/lib/audit";
import { canEdit } from "@/lib/permissions";
import { createEngagementPaymentRequest } from "@/lib/engagements/payment-flow";

export type FormState = { error?: string; success?: string } | undefined;

const requestSchema = z.object({
  amount_naira: z.coerce.number().positive("Amount must be greater than zero"),
  description: z.string().min(1, "Description is required"),
});

export async function generatePaymentRequest(
  engagementId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "intake")) {
    return { error: "You don't have permission to request payments on this engagement." };
  }

  const parsed = requestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };

  const result = await createEngagementPaymentRequest({
    engagementId,
    amountKobo: Math.round(parsed.data.amount_naira * 100),
    description: parsed.data.description,
    createdBy: user.id,
  });
  if (!result.ok) return { error: result.error };

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "engagement_payment",
    resourceName: parsed.data.description,
  });

  revalidatePath(`/intake/${engagementId}/payments`);
  return { success: result.token };
}
