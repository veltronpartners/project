"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getResetLinkByToken } from "@/lib/password-reset";
import { setMailboxPassword } from "@/lib/cpanel";
import { encrypt } from "@/lib/encryption";

export type SubmitState = { error?: string; success?: boolean } | undefined;

export async function submitPasswordReset(
  token: string,
  _prevState: SubmitState,
  formData: FormData,
): Promise<SubmitState> {
  const lookup = await getResetLinkByToken(token);
  if (!lookup.usable) {
    return { error: "This link is no longer active. Ask your Director for a new one." };
  }

  const password = (formData.get("password") ?? "").toString();
  const confirmPassword = (formData.get("confirm_password") ?? "").toString();
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (password !== confirmPassword) return { error: "Passwords don't match." };

  const admin = createAdminClient();
  const userId = lookup.link.user_id;

  const { error: passwordError } = await admin.auth.admin.updateUserById(userId, { password });
  if (passwordError) return { error: "Couldn't set your password: " + passwordError.message };

  // Same one-password-for-both pattern as onboarding: keep the real
  // mailbox password in sync if they have one.
  const companyEmail = lookup.link.companyEmail;
  const mailboxResult = await setMailboxPassword(companyEmail, password);
  if (mailboxResult.ok) {
    await admin
      .from("mailbox_connections")
      .update({ encrypted_password: encrypt(password), last_connection_check: new Date().toISOString() })
      .eq("user_id", userId)
      .eq("email_address", companyEmail);
  }

  await admin.from("password_reset_links").update({ status: "used", used_at: new Date().toISOString() }).eq("id", lookup.link.id);

  // Direct admin insert, not logAudit(): no Supabase session exists on this
  // public route, and the audit_log RLS policy requires actor_id = auth.uid().
  await admin.from("audit_log").insert({
    actor_id: userId,
    action: "updated",
    resource_type: "password_reset",
    resource_id: userId,
    new_value: { mailbox_synced: mailboxResult.ok },
  });

  return { success: true };
}
