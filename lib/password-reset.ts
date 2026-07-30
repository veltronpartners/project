import "server-only";
import { randomBytes } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt } from "@/lib/encryption";
import { sendMail } from "@/lib/mail/smtp";
import { getCompanyBranding } from "@/lib/branding";
import { buildBrandedEmailHtml } from "@/lib/email/template";

const RESET_LINK_TTL_HOURS = 48;
const FALLBACK_SENDER = "notifications@veltronpartners.com";

export function generateResetToken(): string {
  return randomBytes(24).toString("hex");
}

/** Creates a password reset link and emails it to the person's company
 * mailbox (they already have one -- this is an existing account, not a
 * new hire). Any still-pending reset link for this user is expired first
 * so only the latest one is usable. */
export async function sendPasswordResetLink(params: {
  userId: string;
  userEmail: string;
  userName: string;
  createdBy: string;
  origin: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = createAdminClient();

  await admin
    .from("password_reset_links")
    .update({ status: "expired" })
    .eq("user_id", params.userId)
    .eq("status", "pending");

  const token = generateResetToken();
  const expiresAt = new Date(Date.now() + RESET_LINK_TTL_HOURS * 60 * 60 * 1000);
  const { error: insertError } = await admin.from("password_reset_links").insert({
    user_id: params.userId,
    token,
    expires_at: expiresAt.toISOString(),
    created_by: params.createdBy,
  });
  if (insertError) return { ok: false, error: "Couldn't create the reset link: " + insertError.message };

  const link = `${params.origin}/reset-password/${token}`;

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
  if (!mailbox) return { ok: false, error: "No mailbox available to send the reset email from." };

  const branding = await getCompanyBranding();
  const bodyHtml = `
    <p>Hi ${params.userName},</p>
    <p>Use this link to set a new password for your portal account:</p>
    <p><a href="${link}">${link}</a></p>
    <p>This link is valid for ${RESET_LINK_TTL_HOURS} hours. If you didn't request this, contact your
    Director.</p>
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
      to: params.userEmail,
      subject: "Reset your Veltron Partners portal password",
      fromName: "Veltron Partners",
      html: buildBrandedEmailHtml(branding, { body: bodyHtml, isHtml: true }, "standard"),
    },
  );
  if (!result.ok) return { ok: false, error: "Couldn't send the reset email: " + result.error };

  return { ok: true };
}

type ResetLinkLookup =
  | { usable: true; link: { id: string; user_id: string; companyEmail: string } }
  | { usable: false; reason: "not_found" | "expired" | "used" };

export async function getResetLinkByToken(token: string): Promise<ResetLinkLookup> {
  const admin = createAdminClient();
  const { data: link } = await admin
    .from("password_reset_links")
    .select("id, user_id, status, expires_at, users!password_reset_links_user_id_fkey(email)")
    .eq("token", token)
    .maybeSingle();
  if (!link) return { usable: false, reason: "not_found" };

  if (link.status === "used") return { usable: false, reason: "used" };

  if (link.status === "expired" || new Date(link.expires_at) < new Date()) {
    if (link.status !== "expired") {
      await admin.from("password_reset_links").update({ status: "expired" }).eq("id", link.id);
    }
    return { usable: false, reason: "expired" };
  }

  const userRow = link.users as unknown as { email: string } | { email: string }[] | null;
  const companyEmail = Array.isArray(userRow) ? userRow[0]?.email : userRow?.email;

  return { usable: true, link: { id: link.id, user_id: link.user_id, companyEmail: companyEmail ?? "" } };
}
