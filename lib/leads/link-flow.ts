import "server-only";
import { randomBytes } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { initializeTransaction, verifyTransaction } from "@/lib/payments/flutterwave";

/** Fallback used only if the fee config row is missing from the DB. */
const FALLBACK_FEE_KOBO = 25_000_000; // ₦250,000

export function generateLinkToken(): string {
  return randomBytes(24).toString("hex");
}

type LinkLookupResult =
  | {
      usable: true;
      link: {
        id: string;
        form_id: string;
        status: string;
        expires_at: string;
        fee_mandatory: boolean;
        company_size: string | null;
        custom_fee_kobo: number | null;
      };
      form: { id: string; title: string; description: string | null; schema: unknown; form_type: string | null };
    }
  | { usable: false; reason: "submitted" | "expired" | "revoked" | "not_found" };

/** Looks up a public form link by token — bypasses RLS since the
 * prospect filling it out never has a Supabase session. The token
 * itself is the authorization. */
export async function getFormLinkByToken(token: string): Promise<LinkLookupResult> {
  const admin = createAdminClient();
  const { data: link } = await admin.from("form_link_tokens").select("*").eq("token", token).maybeSingle();
  if (!link) return { usable: false, reason: "not_found" };

  if (link.status === "submitted" || link.status === "revoked") {
    return { usable: false, reason: link.status };
  }

  if (link.status === "expired" || new Date(link.expires_at) < new Date()) {
    if (link.status !== "expired") {
      await admin.from("form_link_tokens").update({ status: "expired" }).eq("id", link.id);
    }
    return { usable: false, reason: "expired" };
  }

  const { data: form } = await admin.from("forms").select("*").eq("id", link.form_id).maybeSingle();
  if (!form) return { usable: false, reason: "not_found" };

  return {
    usable: true,
    link: {
      ...link,
      fee_mandatory: link.fee_mandatory ?? false,
      company_size: link.company_size ?? null,
      custom_fee_kobo: link.custom_fee_kobo ?? null,
    },
    form,
  };
}

/** Returns the fee in kobo for a given company size, or the medium-tier
 * fallback if size is unspecified. A "custom" size uses customFeeKobo
 * (the one-off amount staff typed when generating the link) instead of
 * a standard tier. Admin-client-safe (no session needed). */
export async function getOnboardingFeeKobo(
  companySize: string | null,
  customFeeKobo?: number | null,
): Promise<number> {
  if (companySize === "custom") return customFeeKobo ?? FALLBACK_FEE_KOBO;
  const admin = createAdminClient();
  const { data } = await admin.from("onboarding_fee_config").select("*").maybeSingle();
  if (!data) return FALLBACK_FEE_KOBO;
  if (companySize === "small") return data.fee_small_kobo as number;
  if (companySize === "large") return data.fee_large_kobo as number;
  return data.fee_medium_kobo as number;
}

export async function uploadLeadFieldFile(
  token: string,
  fieldId: string,
  file: File,
): Promise<{ path?: string; error?: string }> {
  const admin = createAdminClient();
  const found = await getFormLinkByToken(token);
  if (!found.usable) return { error: "This link is no longer active." };

  if (file.size === 0) return { error: "Empty file." };
  if (file.size > 25 * 1024 * 1024) return { error: "Files must be 25MB or smaller." };

  const storagePath = `lead-uploads/${found.link.id}/${fieldId}-${randomBytes(8).toString("hex")}-${file.name}`;
  const { error } = await admin.storage.from("documents").upload(storagePath, file, {
    contentType: file.type || "application/octet-stream",
  });
  if (error) return { error: "Upload failed: " + error.message };
  return { path: storagePath };
}

export async function getLeadFieldFileUrl(storagePath: string): Promise<string | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.storage.from("documents").createSignedUrl(storagePath, 60 * 60);
  if (error || !data) return null;
  return data.signedUrl;
}

export async function recordLeadSubmission(params: {
  token: string;
  respondentName: string;
  respondentEmail: string;
  respondentCompany?: string;
  answers: Record<string, unknown>;
}): Promise<{ ok: boolean; error?: string }> {
  const admin = createAdminClient();
  const found = await getFormLinkByToken(params.token);
  if (!found.usable) {
    return { ok: false, error: "This link is no longer active." };
  }

  const { data: submission, error } = await admin
    .from("lead_form_submissions")
    .insert({
      token_id: found.link.id,
      form_id: found.form.id,
      respondent_name: params.respondentName,
      respondent_email: params.respondentEmail,
      respondent_company: params.respondentCompany || null,
      answers: params.answers,
    })
    .select("id")
    .single();
  if (error || !submission) return { ok: false, error: "Couldn't record your response: " + (error?.message ?? "") };

  await admin
    .from("form_link_tokens")
    .update({ status: "submitted", submission_id: submission.id })
    .eq("id", found.link.id);

  return { ok: true };
}

/** Onboarding forms require payment before the submission counts as complete.
 * Creates a pending submission, starts a Flutterwave transaction, and
 * returns the URL to redirect the respondent to. The link itself stays
 * "active" so they can retry if the payment fails or is abandoned. */
export async function initiateOnboardingPayment(params: {
  token: string;
  respondentName: string;
  respondentEmail: string;
  respondentCompany?: string;
  answers: Record<string, unknown>;
  origin: string;
}): Promise<{ ok: true; redirectUrl: string } | { ok: false; error: string }> {
  const admin = createAdminClient();
  const found = await getFormLinkByToken(params.token);
  if (!found.usable) return { ok: false, error: "This link is no longer active." };

  const feeKobo = await getOnboardingFeeKobo(found.link.company_size, found.link.custom_fee_kobo);

  const reference = `onboard_${found.link.id}_${randomBytes(8).toString("hex")}`;

  const { data: submission, error } = await admin
    .from("lead_form_submissions")
    .insert({
      token_id: found.link.id,
      form_id: found.form.id,
      respondent_name: params.respondentName,
      respondent_email: params.respondentEmail,
      respondent_company: params.respondentCompany || null,
      answers: params.answers,
      submitted_at: null,
      payment_status: "pending",
      payment_reference: reference,
      amount_kobo: feeKobo,
    })
    .select("id")
    .single();
  if (error || !submission) return { ok: false, error: "Couldn't start your application: " + (error?.message ?? "") };

  const result = await initializeTransaction({
    email: params.respondentEmail,
    name: params.respondentName,
    amountKobo: feeKobo,
    reference,
    callbackUrl: `${params.origin}/respond/${params.token}/payment-callback`,
    metadata: { submissionId: submission.id, tokenId: found.link.id },
  });
  if (!result.ok) return { ok: false, error: result.error };

  return { ok: true, redirectUrl: result.authorizationUrl };
}

/** Verifies a Flutterwave transaction by ITS OWN id (not our reference --
 * Flutterwave's redirect only gives back transaction_id), then cross-checks
 * the txRef it returns against our own lead_form_submissions row before
 * finalizing. Safe to call more than once for the same transaction —
 * already-paid rows are left alone. */
export async function confirmOnboardingPayment(
  flutterwaveTransactionId: string,
): Promise<{ status: "paid" | "failed" | "not_found" }> {
  const admin = createAdminClient();
  const result = await verifyTransaction(flutterwaveTransactionId);
  if (!result.ok) return { status: "not_found" };

  const { data: submission } = await admin
    .from("lead_form_submissions")
    .select("id, token_id, payment_status")
    .eq("payment_reference", result.txRef)
    .maybeSingle();
  if (!submission) return { status: "not_found" };
  if (submission.payment_status === "paid") return { status: "paid" };

  if (!result.success) {
    await admin.from("lead_form_submissions").update({ payment_status: "failed" }).eq("id", submission.id);
    return { status: "failed" };
  }

  await admin
    .from("lead_form_submissions")
    .update({ payment_status: "paid", submitted_at: new Date().toISOString() })
    .eq("id", submission.id);
  await admin
    .from("form_link_tokens")
    .update({ status: "submitted", submission_id: submission.id })
    .eq("id", submission.token_id);

  return { status: "paid" };
}
