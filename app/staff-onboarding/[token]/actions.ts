"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getOnboardingLinkByToken } from "@/lib/staff-onboarding";
import { setMailboxPassword } from "@/lib/cpanel";
import { encrypt } from "@/lib/encryption";
import { notifyMany } from "@/lib/notifications";

export type SubmitState = { error?: string; success?: boolean } | undefined;

export async function submitStaffOnboarding(
  token: string,
  _prevState: SubmitState,
  formData: FormData,
): Promise<SubmitState> {
  const lookup = await getOnboardingLinkByToken(token);
  if (!lookup.usable) {
    return { error: "This link is no longer active. Contact HR for a new one." };
  }

  const password = (formData.get("password") ?? "").toString();
  const confirmPassword = (formData.get("confirm_password") ?? "").toString();
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (password !== confirmPassword) return { error: "Passwords don't match." };

  const phone = (formData.get("phone") ?? "").toString().trim();
  const username = (formData.get("username") ?? "").toString().trim().toLowerCase();
  const emergencyContactName = (formData.get("emergency_contact_name") ?? "").toString().trim();
  const emergencyContactPhone = (formData.get("emergency_contact_phone") ?? "").toString().trim();
  const locationCountry = (formData.get("location_country") ?? "").toString().trim();
  const timezone = (formData.get("timezone") ?? "").toString().trim();
  const bankName = (formData.get("bank_name") ?? "").toString().trim();
  const bankAccountNumber = (formData.get("bank_account_number") ?? "").toString().trim();
  const bankAccountName = (formData.get("bank_account_name") ?? "").toString().trim();
  const taxId = (formData.get("tax_id") ?? "").toString().trim();
  const pensionId = (formData.get("pension_id") ?? "").toString().trim();

  if (!phone || !emergencyContactName || !emergencyContactPhone) {
    return { error: "Phone and emergency contact details are required." };
  }
  if (!username || !/^[a-zA-Z0-9._-]+$/.test(username)) {
    return { error: "Username is required and may only contain letters, numbers, dots, hyphens, and underscores." };
  }

  // Check username uniqueness
  const admin = createAdminClient();
  const { data: existing } = await admin.from("users").select("id").eq("username", username).maybeSingle();
  if (existing) return { error: "That username is already taken — please choose another." };

  const userId = lookup.link.user_id;

  // Avatar upload (required)
  const avatarFile = formData.get("avatar");
  let avatarUrl: string | null = null;
  if (avatarFile instanceof File && avatarFile.size > 0) {
    if (avatarFile.size > 10 * 1024 * 1024) return { error: "Profile photo must be 10 MB or smaller." };
    const ext = avatarFile.name.split(".").pop() ?? "jpg";
    const avatarPath = `${userId}/avatar-${Date.now()}.${ext}`;
    const { data: avatarData, error: avatarErr } = await admin.storage
      .from("profiles")
      .upload(avatarPath, avatarFile, { contentType: avatarFile.type || "image/jpeg", upsert: true });
    if (avatarErr) return { error: "Profile photo upload failed: " + avatarErr.message };
    const { data: { publicUrl } } = admin.storage.from("profiles").getPublicUrl(avatarData.path);
    avatarUrl = publicUrl;
  } else {
    return { error: "A profile photo is required." };
  }

  const idDocument = formData.get("id_document");
  if (idDocument instanceof File && idDocument.size > 0) {
    if (idDocument.size > 25 * 1024 * 1024) return { error: "ID document must be 25MB or smaller." };
    const storagePath = `staff-onboarding/${userId}/id-document-${Date.now()}-${idDocument.name}`;
    const { error: uploadError } = await admin.storage.from("documents").upload(storagePath, idDocument, {
      contentType: idDocument.type || "application/octet-stream",
    });
    if (uploadError) return { error: "ID document upload failed: " + uploadError.message };

    await admin.from("staff_compliance_items").insert({
      user_id: userId,
      item_type: "id_document",
      title: "ID document (submitted at onboarding)",
      file_url: storagePath,
    });
  }

  const { error: userUpdateError } = await admin
    .from("users")
    .update({ phone, username, avatar_url: avatarUrl, profile_complete: true })
    .eq("id", userId);
  if (userUpdateError) return { error: "Couldn't save your details: " + userUpdateError.message };

  const { error: profileError } = await admin
    .from("staff_profiles")
    .update({
      emergency_contact_name: emergencyContactName,
      emergency_contact_phone: emergencyContactPhone,
      location_country: locationCountry || null,
      timezone: timezone || null,
      onboarding_complete: true,
    })
    .eq("user_id", userId);
  if (profileError) return { error: "Couldn't save your profile: " + profileError.message };

  if (bankName || bankAccountNumber || bankAccountName || taxId || pensionId) {
    await admin.from("payroll_info").upsert(
      {
        user_id: userId,
        bank_name: bankName || null,
        bank_account_number: bankAccountNumber || null,
        bank_account_name: bankAccountName || null,
        tax_id: taxId || null,
        pension_id: pensionId || null,
      },
      { onConflict: "user_id" },
    );
  }

  const { error: passwordError } = await admin.auth.admin.updateUserById(userId, { password });
  if (passwordError) return { error: "Couldn't set your password: " + passwordError.message };

  // Same password unlocks their real mailbox too, and it's connected into
  // the portal's own Email tab right away -- one password, no separate
  // mail client setup needed.
  const companyEmail = lookup.link.companyEmail;
  const mailboxResult = await setMailboxPassword(companyEmail, password);
  if (mailboxResult.ok) {
    const host = process.env.MAIL_SERVER_HOST ?? "mail.veltronpartners.com";
    const imapPort = Number(process.env.MAIL_IMAP_PORT ?? 993);
    const smtpPort = Number(process.env.MAIL_SMTP_PORT ?? 465);
    await admin.from("mailbox_connections").upsert(
      {
        user_id: userId,
        email_address: companyEmail,
        encrypted_password: encrypt(password),
        imap_host: host,
        imap_port: imapPort,
        smtp_host: host,
        smtp_port: smtpPort,
        is_connected: true,
        is_shared: false,
        last_connection_check: new Date().toISOString(),
      },
      { onConflict: "user_id,email_address" },
    );
  }

  await admin.from("staff_onboarding_links").update({ status: "submitted", submitted_at: new Date().toISOString() }).eq("id", lookup.link.id);

  const { data: staff } = await admin.from("users").select("full_name").eq("id", userId).maybeSingle();
  const { data: approvers } = await admin.from("users").select("id").in("role", ["director", "cpo"]);
  await notifyMany(
    (approvers ?? []).map((a) => a.id),
    {
      type: "flagged_item",
      title: `${staff?.full_name ?? "A new staff member"} has completed onboarding`,
      link: `/hr/staff/${userId}`,
    },
  );

  // Direct admin insert, not logAudit(): this runs with no Supabase session
  // at all (public token-gated page), and the audit_log RLS policy requires
  // actor_id = auth.uid(), which logAudit()'s request-scoped client can't
  // satisfy here.
  await admin.from("audit_log").insert({
    actor_id: userId,
    action: "updated",
    resource_type: "staff_onboarding",
    resource_id: userId,
    resource_name: staff?.full_name ?? null,
    new_value: { onboarding_complete: true, mailbox_connected: mailboxResult.ok },
  });

  // Seed a standard checklist of onboarding tasks so CPO doesn't have to
  // create them manually for every new hire.
  const twoWeeksOut = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await admin.from("onboarding_tasks").insert([
    { user_id: userId, task_name: "Complete staff profile and payroll details", category: "admin", due_date: twoWeeksOut },
    { user_id: userId, task_name: "Set up two-factor authentication (2FA)", category: "system_access", due_date: twoWeeksOut },
    { user_id: userId, task_name: "Confirm portal email access works", category: "system_access", due_date: twoWeeksOut },
    { user_id: userId, task_name: "Read the System Manual (Settings → Manual)", category: "training", due_date: twoWeeksOut },
    { user_id: userId, task_name: "Review Knowledge Base articles for your role", category: "training", due_date: twoWeeksOut },
    { user_id: userId, task_name: "Introduction meeting with the Director", category: "introductions", due_date: twoWeeksOut },
    { user_id: userId, task_name: "Meet the team — attend the next team standup", category: "introductions", due_date: twoWeeksOut },
  ]);

  return { success: true };
}
