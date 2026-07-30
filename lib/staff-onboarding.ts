import "server-only";
import { randomBytes } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt } from "@/lib/encryption";
import { sendMail } from "@/lib/mail/smtp";
import { getCompanyBranding } from "@/lib/branding";
import { buildBrandedEmailHtml } from "@/lib/email/template";

const ONBOARDING_LINK_TTL_DAYS = 7;
const FALLBACK_SENDER = "notifications@veltronpartners.com";

export function generateOnboardingToken(): string {
  return randomBytes(24).toString("hex");
}

/** Creates (or replaces) a staff member's onboarding link and emails it to
 * them. Used both at account creation and for a manual "resend" action --
 * any still-pending link for this user is expired first so only the latest
 * one is usable.
 *
 * contactEmail, not the portal account's own @veltronpartners.com address:
 * a brand-new hire's company address is generated, not a real provisioned
 * inbox, so the link has to reach them somewhere they can actually check.
 * Stored on the link row so a later resend doesn't need it re-supplied. */
export async function sendOnboardingLink(params: {
  userId: string;
  contactEmail: string;
  userName: string;
  createdBy: string;
  origin: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = createAdminClient();

  await admin
    .from("staff_onboarding_links")
    .update({ status: "expired" })
    .eq("user_id", params.userId)
    .eq("status", "pending");

  const token = generateOnboardingToken();
  const expiresAt = new Date(Date.now() + ONBOARDING_LINK_TTL_DAYS * 24 * 60 * 60 * 1000);
  const { error: insertError } = await admin.from("staff_onboarding_links").insert({
    user_id: params.userId,
    token,
    expires_at: expiresAt.toISOString(),
    created_by: params.createdBy,
    contact_email: params.contactEmail,
  });
  if (insertError) return { ok: false, error: "Couldn't create the onboarding link: " + insertError.message };

  const link = `${params.origin}/staff-onboarding/${token}`;

  const { data: creatorMailbox } = await admin
    .from("mailbox_connections")
    .select("email_address, encrypted_password, smtp_host, smtp_port")
    .eq("user_id", params.createdBy)
    .eq("is_connected", true)
    .limit(1)
    .maybeSingle();

  const { data: fallbackMailbox } = creatorMailbox
    ? { data: null }
    : await admin
        .from("mailbox_connections")
        .select("email_address, encrypted_password, smtp_host, smtp_port")
        .eq("email_address", FALLBACK_SENDER)
        .eq("is_connected", true)
        .maybeSingle();

  const mailbox = creatorMailbox ?? fallbackMailbox;
  if (!mailbox) return { ok: false, error: "No mailbox available to send the onboarding email from." };

  const branding = await getCompanyBranding();
  const bodyHtml = `
    <p>Hi ${params.userName},</p>
    <p>Welcome to Veltron Partners. To set up your portal account, please complete your onboarding form:</p>
    <p><a href="${link}">${link}</a></p>
    <p>This link is valid for ${ONBOARDING_LINK_TTL_DAYS} days. You'll choose your own password as the last
    step, and you won't be able to log in until the form is complete.</p>
  `;

  const result = await sendMail(
    {
      host: mailbox.smtp_host,
      port: mailbox.smtp_port,
      email: mailbox.email_address,
      password: decrypt(mailbox.encrypted_password),
      smtpHost: mailbox.smtp_host,
      smtpPort: mailbox.smtp_port,
    },
    {
      to: params.contactEmail,
      subject: "Welcome to Veltron Partners — complete your onboarding",
      fromName: "Veltron Partners",
      html: buildBrandedEmailHtml(branding, { body: bodyHtml, isHtml: true }, "standard"),
    },
  );
  if (!result.ok) return { ok: false, error: "Couldn't send the onboarding email: " + result.error };

  return { ok: true };
}

export async function getLatestContactEmail(userId: string): Promise<string | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("staff_onboarding_links")
    .select("contact_email")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data?.contact_email ?? null;
}

type OnboardingLinkLookup =
  | { usable: true; link: { id: string; user_id: string; companyEmail: string } }
  | { usable: false; reason: "not_found" | "expired" | "submitted" };

export async function getOnboardingLinkByToken(token: string): Promise<OnboardingLinkLookup> {
  const admin = createAdminClient();
  const { data: link } = await admin
    .from("staff_onboarding_links")
    .select("id, user_id, status, expires_at, users!staff_onboarding_links_user_id_fkey(email)")
    .eq("token", token)
    .maybeSingle();
  if (!link) return { usable: false, reason: "not_found" };

  if (link.status === "submitted") return { usable: false, reason: "submitted" };

  if (link.status === "expired" || new Date(link.expires_at) < new Date()) {
    if (link.status !== "expired") {
      await admin.from("staff_onboarding_links").update({ status: "expired" }).eq("id", link.id);
    }
    return { usable: false, reason: "expired" };
  }

  const userRow = link.users as unknown as { email: string } | { email: string }[] | null;
  const companyEmail = Array.isArray(userRow) ? userRow[0]?.email : userRow?.email;

  return { usable: true, link: { id: link.id, user_id: link.user_id, companyEmail: companyEmail ?? "" } };
}
