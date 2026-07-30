"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { createNotification, notifyMany } from "@/lib/notifications";
import { FOUNDING_STAFF_ROLES, FOUNDING_ROLE_LABELS, isFoundingStaff } from "@/lib/commissions";
import type { Role } from "@/types";

export type CommissionFormState = { error?: string } | undefined;

/** Approved shares minus every withdrawal that isn't rejected (pending
 *  withdrawals are "spoken for" too, so two requests can't double-spend the
 *  same money while both are in flight). */
export async function getAvailableBalance(client: SupabaseClient, userId: string): Promise<number> {
  const [{ data: sharesRaw }, { data: withdrawalsRaw }] = await Promise.all([
    client.from("commission_split_shares").select("amount, commission_splits(status)").eq("user_id", userId),
    client.from("commission_withdrawals").select("amount, status").eq("user_id", userId),
  ]);

  const shares = (sharesRaw ?? []) as unknown as { amount: number; commission_splits: { status: string } | null }[];
  const withdrawals = (withdrawalsRaw ?? []) as unknown as { amount: number; status: string }[];

  const credited = shares
    .filter((s) => s.commission_splits?.status === "approved")
    .reduce((sum, s) => sum + Number(s.amount), 0);
  const debitedOrPending = withdrawals
    .filter((w) => w.status !== "rejected")
    .reduce((sum, w) => sum + Number(w.amount), 0);

  return credited - debitedOrPending;
}

export async function createCommissionSplit(
  _prevState: CommissionFormState,
  formData: FormData,
): Promise<CommissionFormState> {
  const user = await getCurrentStaffUser();
  if (user.role !== "director" && user.role !== "finance_officer") {
    return { error: "Only Finance or the Director can create a commission split." };
  }

  const title = (formData.get("title") ?? "").toString().trim();
  const totalAmount = Number((formData.get("total_amount") ?? "").toString());
  const currency = (formData.get("currency") ?? "NGN").toString().trim() || "NGN";

  if (!title) return { error: "Title is required." };
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) return { error: "Total amount must be greater than zero." };

  const admin = createAdminClient();
  const { data: foundingStaff } = await admin
    .from("users")
    .select("id, full_name, role")
    .in("role", FOUNDING_STAFF_ROLES);

  const shares: { user_id: string; role_label: string; percentage: number; amount: number }[] = [];
  for (const person of foundingStaff ?? []) {
    const pctRaw = formData.get(`pct_${person.id}`);
    const pct = pctRaw ? Number(pctRaw.toString()) : 0;
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      return { error: `Invalid percentage for ${person.full_name}.` };
    }
    if (pct > 0) {
      shares.push({
        user_id: person.id,
        role_label: FOUNDING_ROLE_LABELS[person.role as Role] ?? person.role,
        percentage: pct,
        amount: Math.round(totalAmount * pct) / 100,
      });
    }
  }
  if (shares.length === 0) return { error: "Assign a percentage to at least one person." };

  const isDirectorCreated = user.role === "director";
  const nowIso = new Date().toISOString();

  const { data: split, error: insertError } = await admin
    .from("commission_splits")
    .insert({
      title,
      total_amount: totalAmount,
      currency,
      created_by: user.id,
      status: isDirectorCreated ? "approved" : "pending_approval",
      approved_by: isDirectorCreated ? user.id : null,
      approved_at: isDirectorCreated ? nowIso : null,
    })
    .select("id")
    .single();
  if (insertError || !split) return { error: "Failed to create commission split." };

  await admin.from("commission_split_shares").insert(shares.map((s) => ({ ...s, split_id: split.id })));

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "commission_split",
    resourceId: split.id,
    resourceName: title,
    newValue: { total_amount: totalAmount, currency, status: isDirectorCreated ? "approved" : "pending_approval" },
  });

  if (isDirectorCreated) {
    await Promise.all(
      shares.map((s) =>
        createNotification({
          userId: s.user_id,
          type: "commission_activity",
          title: "Commission credited",
          message: `${title}: ${currency} ${s.amount.toLocaleString()} (${s.percentage}%) is now available.`,
          link: "/commissions",
        }),
      ),
    );
  } else {
    const { data: directors } = await admin.from("users").select("id").eq("role", "director");
    await notifyMany((directors ?? []).map((d) => d.id), {
      type: "commission_activity",
      title: "Commission split awaiting your approval",
      message: `${title} — ${currency} ${totalAmount.toLocaleString()}`,
      link: "/commissions",
    });
  }

  revalidatePath("/commissions");
  return undefined;
}

export async function approveCommissionSplit(splitId: string) {
  const user = await getCurrentStaffUser();
  if (user.role !== "director") return;
  const admin = createAdminClient();

  const { data: split } = await admin.from("commission_splits").select("*").eq("id", splitId).maybeSingle();
  if (!split || split.status !== "pending_approval") return;

  await admin
    .from("commission_splits")
    .update({ status: "approved", approved_by: user.id, approved_at: new Date().toISOString() })
    .eq("id", splitId);

  const { data: shares } = await admin
    .from("commission_split_shares")
    .select("user_id, amount, percentage")
    .eq("split_id", splitId);

  await Promise.all(
    (shares ?? []).map((s) =>
      createNotification({
        userId: s.user_id,
        type: "commission_activity",
        title: "Commission approved",
        message: `${split.title}: ${split.currency} ${Number(s.amount).toLocaleString()} (${s.percentage}%) is now available.`,
        link: "/commissions",
      }),
    ),
  );

  await logAudit({
    actorId: user.id,
    action: "approved",
    resourceType: "commission_split",
    resourceId: splitId,
    resourceName: split.title,
  });

  revalidatePath("/commissions");
}

export async function rejectCommissionSplit(splitId: string, reason: string) {
  const user = await getCurrentStaffUser();
  if (user.role !== "director") return;
  const admin = createAdminClient();

  const { data: split } = await admin
    .from("commission_splits")
    .select("id, title, status, created_by")
    .eq("id", splitId)
    .maybeSingle();
  if (!split || split.status !== "pending_approval") return;

  await admin
    .from("commission_splits")
    .update({
      status: "rejected",
      rejected_by: user.id,
      rejected_at: new Date().toISOString(),
      rejected_reason: reason || null,
    })
    .eq("id", splitId);

  await createNotification({
    userId: split.created_by,
    type: "commission_activity",
    title: "Commission split rejected",
    message: reason ? `${split.title}: ${reason}` : split.title,
    link: "/commissions",
  });

  await logAudit({
    actorId: user.id,
    action: "declined",
    resourceType: "commission_split",
    resourceId: splitId,
    resourceName: split.title,
    newValue: { reason },
  });

  revalidatePath("/commissions");
}

export async function requestWithdrawal(
  _prevState: CommissionFormState,
  formData: FormData,
): Promise<CommissionFormState> {
  const user = await getCurrentStaffUser();
  if (!isFoundingStaff(user.role)) return { error: "You don't have access to commission withdrawals." };

  const amount = Number((formData.get("amount") ?? "").toString());
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Enter a valid amount." };

  const admin = createAdminClient();
  const balance = await getAvailableBalance(admin, user.id);
  if (amount > balance) return { error: "You can't withdraw more than your available balance." };

  const { error: insertError } = await admin.from("commission_withdrawals").insert({
    user_id: user.id,
    amount,
    status: "pending_finance",
  });
  if (insertError) return { error: "Failed to submit withdrawal request." };

  const { data: financeStaff } = await admin.from("users").select("id").eq("role", "finance_officer");
  await notifyMany((financeStaff ?? []).map((f) => f.id), {
    type: "commission_activity",
    title: "Commission withdrawal request",
    message: `${user.full_name} requested a withdrawal.`,
    link: "/commissions",
  });

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "commission_withdrawal",
    newValue: { amount },
  });

  revalidatePath("/commissions");
  return undefined;
}

export async function financeApproveWithdrawal(withdrawalId: string) {
  const user = await getCurrentStaffUser();
  if (user.role !== "finance_officer") return;
  const admin = createAdminClient();

  const { data: withdrawal } = await admin
    .from("commission_withdrawals")
    .select("*")
    .eq("id", withdrawalId)
    .maybeSingle();
  if (!withdrawal || withdrawal.status !== "pending_finance") return;

  await admin
    .from("commission_withdrawals")
    .update({ status: "pending_director", finance_reviewed_by: user.id, finance_reviewed_at: new Date().toISOString() })
    .eq("id", withdrawalId);

  const { data: directors } = await admin.from("users").select("id").eq("role", "director");
  await notifyMany((directors ?? []).map((d) => d.id), {
    type: "commission_activity",
    title: "Withdrawal awaiting your final approval",
    message: "Finance approved a commission withdrawal request — your sign-off is needed.",
    link: "/commissions",
  });

  await logAudit({
    actorId: user.id,
    action: "approved",
    resourceType: "commission_withdrawal",
    resourceId: withdrawalId,
  });

  revalidatePath("/commissions");
}

export async function financeRejectWithdrawal(withdrawalId: string, reason: string) {
  const user = await getCurrentStaffUser();
  if (user.role !== "finance_officer") return;
  const admin = createAdminClient();

  const { data: withdrawal } = await admin
    .from("commission_withdrawals")
    .select("*")
    .eq("id", withdrawalId)
    .maybeSingle();
  if (!withdrawal || withdrawal.status !== "pending_finance") return;

  await admin
    .from("commission_withdrawals")
    .update({
      status: "rejected",
      rejected_by: user.id,
      rejected_at: new Date().toISOString(),
      rejection_reason: reason || null,
    })
    .eq("id", withdrawalId);

  await createNotification({
    userId: withdrawal.user_id,
    type: "commission_activity",
    title: "Withdrawal request declined",
    message: reason || undefined,
    link: "/commissions",
  });

  await logAudit({
    actorId: user.id,
    action: "declined",
    resourceType: "commission_withdrawal",
    resourceId: withdrawalId,
    newValue: { reason },
  });

  revalidatePath("/commissions");
}

export async function directorApproveWithdrawal(withdrawalId: string) {
  const user = await getCurrentStaffUser();
  if (user.role !== "director") return;
  const admin = createAdminClient();

  const { data: withdrawal } = await admin
    .from("commission_withdrawals")
    .select("*")
    .eq("id", withdrawalId)
    .maybeSingle();
  if (!withdrawal || withdrawal.status !== "pending_director") return;

  await admin
    .from("commission_withdrawals")
    .update({ status: "approved", director_approved_by: user.id, director_approved_at: new Date().toISOString() })
    .eq("id", withdrawalId);

  await createNotification({
    userId: withdrawal.user_id,
    type: "commission_activity",
    title: "Withdrawal approved",
    message: "Your withdrawal has been approved and debited from your balance.",
    link: "/commissions",
  });

  await logAudit({
    actorId: user.id,
    action: "approved",
    resourceType: "commission_withdrawal",
    resourceId: withdrawalId,
  });

  revalidatePath("/commissions");
}

export async function directorRejectWithdrawal(withdrawalId: string, reason: string) {
  const user = await getCurrentStaffUser();
  if (user.role !== "director") return;
  const admin = createAdminClient();

  const { data: withdrawal } = await admin
    .from("commission_withdrawals")
    .select("*")
    .eq("id", withdrawalId)
    .maybeSingle();
  if (!withdrawal || withdrawal.status !== "pending_director") return;

  await admin
    .from("commission_withdrawals")
    .update({
      status: "rejected",
      rejected_by: user.id,
      rejected_at: new Date().toISOString(),
      rejection_reason: reason || null,
    })
    .eq("id", withdrawalId);

  await createNotification({
    userId: withdrawal.user_id,
    type: "commission_activity",
    title: "Withdrawal request declined",
    message: reason || undefined,
    link: "/commissions",
  });

  await logAudit({
    actorId: user.id,
    action: "declined",
    resourceType: "commission_withdrawal",
    resourceId: withdrawalId,
    newValue: { reason },
  });

  revalidatePath("/commissions");
}
