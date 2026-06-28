"use server";

import { z } from "zod";
import { randomBytes } from "crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { logAudit } from "@/lib/audit";
import { isDirector } from "@/lib/permissions";
import { sendOnboardingLink, getLatestContactEmail } from "@/lib/staff-onboarding";
import { sendPasswordResetLink } from "@/lib/password-reset";
import { generateStaffEmail } from "@/lib/staff-email";
import { createMailbox } from "@/lib/cpanel";
import { deleteStaffAccount as deleteStaffAccountFully } from "@/lib/staff-deletion";
import type { Role } from "@/types";

export type FormState = { error?: string } | undefined;

const ROLES: Role[] = [
  "director",
  "veltron_lead",
  "partnerships_officer",
  "finance_officer",
  "cpo",
  "compliance_officer",
  "secretary",
  "staff",
];

const createUserSchema = z.object({
  full_name: z.string().min(1, "Name is required"),
  contact_email: z.string().email("Enter a valid email to send the onboarding link to"),
  role: z.enum(ROLES as [Role, ...Role[]]),
});

async function requestOrigin() {
  const headersList = await headers();
  const host = headersList.get("host") ?? "localhost:3000";
  const protocol = host.includes("localhost") ? "http" : "https";
  return `${protocol}://${host}`;
}

export async function createStaffAccount(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentStaffUser();
  if (!isDirector(user.role)) {
    return { error: "Only a Director can create staff accounts." };
  }

  const parsed = createUserSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };
  }

  const admin = createAdminClient();
  const companyEmail = await generateStaffEmail(parsed.data.full_name);

  // Throwaway password: nobody ever sees or uses this. The account stays
  // unusable until the new hire sets their own password at the end of the
  // onboarding form.
  const placeholderPassword = randomBytes(32).toString("hex");
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: companyEmail,
    password: placeholderPassword,
    email_confirm: true,
  });
  if (createError || !created.user) {
    return { error: "Couldn't create the account: " + (createError?.message ?? "unknown error") };
  }

  const { error: insertError } = await admin.from("users").insert({
    id: created.user.id,
    email: companyEmail,
    full_name: parsed.data.full_name,
    role: parsed.data.role,
    is_active: true,
  });
  if (insertError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { error: "Couldn't save the staff record: " + insertError.message };
  }

  await admin.from("staff_profiles").insert({ user_id: created.user.id, onboarding_complete: false });

  // Real mailbox on the mail server, same throwaway password as the portal
  // account for now -- both get replaced with whatever the new hire chooses
  // once they complete onboarding, so they end up with one password for both.
  const mailboxResult = await createMailbox(companyEmail, placeholderPassword);

  const linkResult = await sendOnboardingLink({
    userId: created.user.id,
    contactEmail: parsed.data.contact_email,
    userName: parsed.data.full_name,
    createdBy: user.id,
    origin: await requestOrigin(),
  });

  await logAudit({
    actorId: user.id,
    action: "invited",
    resourceType: "user",
    resourceId: created.user.id,
    resourceName: parsed.data.full_name,
    newValue: { email: companyEmail, contact_email: parsed.data.contact_email, role: parsed.data.role },
  });

  revalidatePath("/settings/users");
  revalidatePath("/hr/onboarding");

  const problems: string[] = [];
  if (!mailboxResult.ok) problems.push(`Couldn't create their mailbox: ${mailboxResult.error}`);
  if (!linkResult.ok) problems.push(`Onboarding email failed to send: ${linkResult.error}`);
  if (problems.length > 0) {
    return { error: `Account created, but: ${problems.join(" ")} Use "Resend onboarding link" from the staff list once fixed.` };
  }
  return undefined;
}

export async function resendOnboardingLink(userId: string) {
  const user = await getCurrentStaffUser();
  if (!isDirector(user.role) && user.role !== "cpo") return { error: "Not authorized." };

  const admin = createAdminClient();
  const { data: staff } = await admin.from("users").select("id, email, full_name").eq("id", userId).maybeSingle();
  if (!staff) return { error: "Staff member not found." };

  const contactEmail = await getLatestContactEmail(staff.id);
  if (!contactEmail) {
    return { error: "No contact email on file for this person — couldn't determine where to resend the link." };
  }

  const result = await sendOnboardingLink({
    userId: staff.id,
    contactEmail,
    userName: staff.full_name,
    createdBy: user.id,
    origin: await requestOrigin(),
  });

  revalidatePath("/settings/users");
  revalidatePath("/hr/onboarding");
  return result.ok ? undefined : { error: result.error };
}

export async function resetUserPassword(userId: string) {
  const user = await getCurrentStaffUser();
  if (!isDirector(user.role)) return { error: "Only a Director can reset passwords." };

  const admin = createAdminClient();
  const { data: staff } = await admin.from("users").select("id, email, full_name").eq("id", userId).maybeSingle();
  if (!staff) return { error: "Staff member not found." };

  const result = await sendPasswordResetLink({
    userId: staff.id,
    userEmail: staff.email,
    userName: staff.full_name,
    createdBy: user.id,
    origin: await requestOrigin(),
  });

  return result.ok ? undefined : { error: result.error };
}

export async function changeUserRole(userId: string, role: Role) {
  const user = await getCurrentStaffUser();
  if (!isDirector(user.role)) return;

  const supabase = await createClient();
  await supabase.from("users").update({ role }).eq("id", userId);

  await logAudit({
    actorId: user.id,
    action: "role_changed",
    resourceType: "user",
    resourceId: userId,
    newValue: { role },
  });

  revalidatePath("/settings/users");
}

export async function deleteStaffAccount(userId: string): Promise<{ error?: string } | undefined> {
  const user = await getCurrentStaffUser();
  if (!isDirector(user.role)) return { error: "Only a Director can delete staff accounts." };
  if (userId === user.id) return { error: "You can't delete your own account." };

  const admin = createAdminClient();
  const { data: target } = await admin.from("users").select("email, full_name").eq("id", userId).maybeSingle();
  if (!target) return { error: "Account not found." };

  await logAudit({
    actorId: user.id,
    action: "deleted",
    resourceType: "user",
    resourceId: userId,
    resourceName: target.full_name,
    oldValue: { email: target.email },
  });

  const result = await deleteStaffAccountFully(userId);

  revalidatePath("/settings/users");
  revalidatePath("/hr/onboarding");
  return result.ok ? undefined : { error: result.error };
}

export async function setUserActive(userId: string, isActive: boolean) {
  const user = await getCurrentStaffUser();
  if (!isDirector(user.role)) return;
  if (userId === user.id) return;

  const supabase = await createClient();
  await supabase.from("users").update({ is_active: isActive }).eq("id", userId);

  await logAudit({
    actorId: user.id,
    action: "updated",
    resourceType: "user",
    resourceId: userId,
    newValue: { is_active: isActive },
  });

  revalidatePath("/settings/users");
}

export async function resetUser2fa(userId: string) {
  const user = await getCurrentStaffUser();
  if (!isDirector(user.role)) return;

  const supabase = await createClient();
  await supabase
    .from("users")
    .update({
      two_factor_enabled: false,
      two_factor_secret: null,
      two_factor_backup_codes: null,
      two_factor_setup_at: null,
    })
    .eq("id", userId);

  await logAudit({
    actorId: user.id,
    action: "updated",
    resourceType: "user",
    resourceId: userId,
    newValue: { two_factor_reset: true },
  });

  revalidatePath("/settings/users");
}
