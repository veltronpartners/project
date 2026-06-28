import "server-only";
import { randomBytes } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { initializeTransaction, verifyTransaction } from "@/lib/payments/flutterwave";
import { notifyMany } from "@/lib/notifications";

export function generatePaymentToken(): string {
  return randomBytes(24).toString("hex");
}

const PAYMENT_LINK_TTL_DAYS = 14;

type PaymentLookupResult =
  | {
      usable: true;
      payment: { id: string; engagement_id: string; amount_kobo: number; description: string; status: string };
      engagement: { company_name: string };
    }
  | { usable: false; reason: "not_found" | "expired" | "paid" | "cancelled" };

export async function getEngagementPaymentByToken(token: string): Promise<PaymentLookupResult> {
  const admin = createAdminClient();
  const { data: payment } = await admin.from("engagement_payments").select("*").eq("token", token).maybeSingle();
  if (!payment) return { usable: false, reason: "not_found" };

  if (payment.status === "paid" || payment.status === "cancelled") {
    return { usable: false, reason: payment.status };
  }
  if (payment.status === "expired" || new Date(payment.expires_at) < new Date()) {
    if (payment.status !== "expired") {
      await admin.from("engagement_payments").update({ status: "expired" }).eq("id", payment.id);
    }
    return { usable: false, reason: "expired" };
  }

  const { data: engagement } = await admin
    .from("engagements")
    .select("company_name")
    .eq("id", payment.engagement_id)
    .maybeSingle();
  if (!engagement) return { usable: false, reason: "not_found" };

  return { usable: true, payment, engagement };
}

export async function createEngagementPaymentRequest(params: {
  engagementId: string;
  amountKobo: number;
  description: string;
  createdBy: string;
}): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const admin = createAdminClient();
  const token = generatePaymentToken();
  const expiresAt = new Date(Date.now() + PAYMENT_LINK_TTL_DAYS * 24 * 60 * 60 * 1000);

  const { error } = await admin.from("engagement_payments").insert({
    engagement_id: params.engagementId,
    amount_kobo: params.amountKobo,
    description: params.description,
    token,
    created_by: params.createdBy,
    expires_at: expiresAt.toISOString(),
  });
  if (error) return { ok: false, error: "Couldn't create the payment request: " + error.message };

  return { ok: true, token };
}

/** Starts a Flutterwave checkout for a pending payment request. */
export async function initiateEngagementPayment(params: {
  token: string;
  payerEmail: string;
  payerName?: string;
  origin: string;
}): Promise<{ ok: true; redirectUrl: string } | { ok: false; error: string }> {
  const admin = createAdminClient();
  const found = await getEngagementPaymentByToken(params.token);
  if (!found.usable) return { ok: false, error: "This payment link is no longer active." };

  const txRef = `consult_${found.payment.id}_${randomBytes(8).toString("hex")}`;
  await admin.from("engagement_payments").update({ flutterwave_tx_ref: txRef }).eq("id", found.payment.id);

  const result = await initializeTransaction({
    email: params.payerEmail,
    name: params.payerName,
    amountKobo: found.payment.amount_kobo,
    reference: txRef,
    callbackUrl: `${params.origin}/pay/${params.token}/callback`,
    metadata: { engagementPaymentId: found.payment.id, engagementId: found.payment.engagement_id },
  });
  if (!result.ok) return { ok: false, error: result.error };

  return { ok: true, redirectUrl: result.authorizationUrl };
}

export async function confirmEngagementPayment(
  flutterwaveTransactionId: string,
): Promise<{ status: "paid" | "failed" | "not_found" }> {
  const admin = createAdminClient();
  const result = await verifyTransaction(flutterwaveTransactionId);
  if (!result.ok) return { status: "not_found" };

  const { data: payment } = await admin
    .from("engagement_payments")
    .select("id, engagement_id, status, description, created_by")
    .eq("flutterwave_tx_ref", result.txRef)
    .maybeSingle();
  if (!payment) return { status: "not_found" };
  if (payment.status === "paid") return { status: "paid" };

  if (!result.success) return { status: "failed" };

  await admin
    .from("engagement_payments")
    .update({ status: "paid", paid_at: new Date().toISOString() })
    .eq("id", payment.id);

  const { data: engagement } = await admin
    .from("engagements")
    .select("company_name")
    .eq("id", payment.engagement_id)
    .maybeSingle();

  const { data: financeStaff } = await admin.from("users").select("id").in("role", ["finance_officer", "director"]);
  await notifyMany(
    (financeStaff ?? []).map((s) => s.id),
    {
      type: "flagged_item",
      title: `Consultation fee received — ${engagement?.company_name ?? "engagement"}`,
      message: payment.description,
      link: `/intake/${payment.engagement_id}`,
    },
  );

  // Direct admin insert, not logAudit(): no Supabase session exists on this
  // public route, and the audit_log RLS policy requires actor_id = auth.uid().
  // Attributed to whoever generated the link, not the anonymous payer.
  await admin.from("audit_log").insert({
    actor_id: payment.created_by,
    action: "updated",
    resource_type: "engagement_payment",
    resource_id: payment.id,
    resource_name: engagement?.company_name ?? null,
    new_value: { status: "paid" },
  });

  return { status: "paid" };
}
