"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { logAudit } from "@/lib/audit";
import { canEdit } from "@/lib/permissions";
import { generateLinkToken } from "@/lib/leads/link-flow";
import { decrypt } from "@/lib/encryption";
import { sendMail } from "@/lib/mail/smtp";
import { getCompanyBranding } from "@/lib/branding";
import { buildBrandedEmailHtml } from "@/lib/email/template";

export type FormState = { error?: string; success?: string; linkId?: string } | undefined;
export type SendEmailState = { error?: string; success?: boolean } | undefined;

const SENDER_MAILBOX = "partnerships@veltronpartners.com";

const generateSchema = z.object({
  recipient_name: z.string().optional(),
  recipient_email: z.string().email().optional().or(z.literal("")),
  expires_in_days: z.coerce.number().int().min(1).max(90),
  fee_mandatory: z.literal("1").optional(),
  company_size: z.enum(["small", "medium", "large", "custom"]).optional(),
  custom_amount_naira: z.coerce.number().positive().optional(),
});

export async function generateFormLink(formId: string, _prevState: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "forms")) return { error: "You don't have permission to generate form links." };

  const parsed = generateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };

  const token = generateLinkToken();
  const expiresAt = new Date(Date.now() + parsed.data.expires_in_days * 24 * 60 * 60 * 1000);
  const feeMandatory = parsed.data.fee_mandatory === "1";
  const companySize = feeMandatory ? (parsed.data.company_size ?? "medium") : null;
  if (feeMandatory && companySize === "custom" && !parsed.data.custom_amount_naira) {
    return { error: "Enter the custom amount for this company." };
  }
  const customFeeKobo =
    feeMandatory && companySize === "custom" ? Math.round(parsed.data.custom_amount_naira! * 100) : null;

  const supabase = await createClient();
  const { data: inserted, error } = await supabase
    .from("form_link_tokens")
    .insert({
      form_id: formId,
      token,
      recipient_name: parsed.data.recipient_name || null,
      recipient_email: parsed.data.recipient_email || null,
      created_by: user.id,
      expires_at: expiresAt.toISOString(),
      fee_mandatory: feeMandatory,
      company_size: companySize,
      custom_fee_kobo: customFeeKobo,
    })
    .select("id")
    .single();
  if (error || !inserted) return { error: "Couldn't generate the link: " + (error?.message ?? "") };

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "form_link_token",
    resourceName: parsed.data.recipient_email || parsed.data.recipient_name || "unnamed recipient",
  });

  revalidatePath(`/forms/${formId}/links`);
  return { success: token, linkId: inserted.id };
}

export async function revokeFormLink(linkId: string, formId: string) {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "forms")) return;

  const supabase = await createClient();
  await supabase.from("form_link_tokens").update({ status: "revoked" }).eq("id", linkId).eq("status", "active");

  await logAudit({ actorId: user.id, action: "updated", resourceType: "form_link_token", resourceId: linkId, newValue: { status: "revoked" } });
  revalidatePath(`/forms/${formId}/links`);
}

export async function sendFormLinkEmail(linkId: string, formId: string, origin: string): Promise<SendEmailState> {
  const user = await getCurrentStaffUser();
  if (!canEdit(user.role, "forms")) return { error: "You don't have permission to send form links." };

  const supabase = await createClient();
  const [{ data: link }, { data: form }] = await Promise.all([
    supabase.from("form_link_tokens").select("*").eq("id", linkId).eq("form_id", formId).maybeSingle(),
    supabase.from("forms").select("title, description").eq("id", formId).maybeSingle(),
  ]);
  if (!link || !form) return { error: "Link not found." };
  if (!link.recipient_email) return { error: "This link has no recipient email on file." };
  if (link.status !== "active") return { error: "This link is no longer active." };

  const admin = createAdminClient();
  const { data: mailbox } = await admin
    .from("mailbox_connections")
    .select("*")
    .eq("email_address", SENDER_MAILBOX)
    .eq("is_connected", true)
    .maybeSingle();
  if (!mailbox) return { error: `${SENDER_MAILBOX} isn't connected — connect it under Settings → Email Accounts.` };

  const creds = {
    host: mailbox.imap_host,
    port: mailbox.imap_port,
    smtpHost: mailbox.smtp_host,
    smtpPort: mailbox.smtp_port,
    email: mailbox.email_address,
    password: decrypt(mailbox.encrypted_password),
  };

  const url = `${origin}/respond/${link.token}`;
  const greeting = link.recipient_name ? `Hi ${link.recipient_name},` : "Hi,";
  const bodyHtml = `
    <p>${greeting}</p>
    <p>Thanks for your interest in partnering with Veltron Partners. Please take a few minutes to complete
    "${form.title}" so we can learn more about what you're looking for:</p>
    <p><a href="${url}">${url}</a></p>
    <p>This link expires on ${new Date(link.expires_at).toLocaleDateString()}.</p>
    <p>Best,<br/>${user.full_name}<br/>Veltron Partners</p>
  `;
  const branding = await getCompanyBranding();
  const html = buildBrandedEmailHtml(branding, { body: bodyHtml, isHtml: true }, "standard");

  const result = await sendMail(creds, {
    to: link.recipient_email,
    subject: `Veltron Partners — ${form.title}`,
    html,
    fromName: user.full_name,
  });
  if (!result.ok) return { error: "Send failed: " + result.error };

  await supabase.from("form_link_tokens").update({ email_sent_at: new Date().toISOString() }).eq("id", linkId);

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "form_link_email",
    resourceId: linkId,
    resourceName: link.recipient_email,
  });

  revalidatePath(`/forms/${formId}/links`);
  return { success: true };
}
