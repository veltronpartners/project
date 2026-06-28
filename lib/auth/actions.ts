"use server";

import { z } from "zod";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { encrypt, decrypt } from "@/lib/encryption";
import {
  generateTotpSecret,
  generateQrCodeDataUrl,
  verifyTotpCode,
  generateBackupCodes,
  hashBackupCode,
  consumeBackupCode,
  generateSmsOtpCode,
} from "@/lib/auth/totp";
import { sendSms } from "@/lib/pathwave";

const STAFF_2FA_COOKIE = "veltron-2fa";
const PARTNER_2FA_COOKIE = "veltron-partner-2fa";
const STAFF_SESSION_MAX_AGE = 60 * 60 * 8; // 8 hours (Section "Session timeout")
const PARTNER_SESSION_MAX_AGE = 60 * 60 * 4; // 4 hours (Section 10.2)

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export type ActionState = { error?: string } | undefined;
export type TotpSetupState = { error?: string; backupCodes?: string[] } | undefined;

const ACTOR_COLUMNS =
  "id, full_name, phone, two_factor_enabled, two_factor_secret, two_factor_backup_codes, two_factor_exempt, sms_otp_code_hash, sms_otp_expires_at";

async function getActorContext(userId: string) {
  const supabase = await createClient();
  const { data: staffRow } = await supabase
    .from("users")
    .select(ACTOR_COLUMNS)
    .eq("id", userId)
    .maybeSingle();

  if (staffRow) {
    return { table: "users" as const, isStaff: true, row: staffRow };
  }

  const { data: partnerRow } = await supabase
    .from("partner_contacts")
    .select(ACTOR_COLUMNS)
    .eq("id", userId)
    .maybeSingle();

  return { table: "partner_contacts" as const, isStaff: false, row: partnerRow };
}

const SMS_OTP_TTL_MINUTES = 10;

export async function requestSmsOtp(): Promise<{ error?: string; success?: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { table, row } = await getActorContext(user.id);
  if (!row?.two_factor_secret) return { error: "Set up 2FA first." };
  if (!row.phone) return { error: "No phone number on file — ask a Director to add one to your profile." };

  const code = generateSmsOtpCode();
  const { error: updateError } = await supabase
    .from(table)
    .update({
      sms_otp_code_hash: hashBackupCode(code),
      sms_otp_expires_at: new Date(Date.now() + SMS_OTP_TTL_MINUTES * 60 * 1000).toISOString(),
    })
    .eq("id", user.id);
  if (updateError) return { error: "Couldn't generate a code. Try again." };

  const result = await sendSms(row.phone, `Your Veltron Partners verification code is ${code}. It expires in ${SMS_OTP_TTL_MINUTES} minutes.`);
  if (!result.ok) return { error: "Couldn't send the SMS: " + result.error };

  return { success: true };
}

export async function login(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "Enter a valid email and password." };
  }

  const supabase = await createClient();
  const { data: signInData, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return { error: "Incorrect email or password." };
  }

  const cookieStore = await cookies();
  cookieStore.delete(STAFF_2FA_COOKIE);
  cookieStore.delete(PARTNER_2FA_COOKIE);

  // Narrow, explicit exemption for test accounts only (see migration 0018) —
  // every real account still goes through mandatory 2FA (Section 14.1).
  if (signInData.user) {
    const { isStaff, row } = await getActorContext(signInData.user.id);
    if (row?.two_factor_exempt) {
      cookieStore.set(isStaff ? STAFF_2FA_COOKIE : PARTNER_2FA_COOKIE, "1", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: isStaff ? STAFF_SESSION_MAX_AGE : PARTNER_SESSION_MAX_AGE,
      });
      redirect(isStaff ? "/dashboard" : "/partner/dashboard");
    }
  }

  // Mandatory 2FA every session (Section 14.1) — a fresh password sign-in
  // never inherits a previous session's verified flag.
  redirect("/2fa-verify");
}

export async function generateTotpSetupData() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { isStaff, row } = await getActorContext(user.id);
  if (row?.two_factor_exempt) redirect(isStaff ? "/dashboard" : "/partner/dashboard");
  if (row?.two_factor_enabled) {
    // Completing setup below sets the 2FA cookie directly (confirmTotpSetup)
    // without an explicit redirect, so the client can show the backup-codes
    // screen before navigating away itself. Server Actions trigger an
    // automatic re-render of the current route on completion though, which
    // re-runs this exact check -- without this cookie carve-out, that
    // re-render would see two_factor_enabled now true and redirect to
    // /2fa-verify, bouncing the user into a second, redundant verification
    // and skipping the one-time backup-codes display entirely.
    const cookieStore = await cookies();
    const alreadyVerifiedThisSession = cookieStore.get(isStaff ? STAFF_2FA_COOKIE : PARTNER_2FA_COOKIE);
    if (!alreadyVerifiedThisSession) redirect("/2fa-verify");
  }

  const label = `${row?.full_name ?? user.email} (${user.email})`;
  const { secretBase32, uri } = generateTotpSecret(label);
  const qrDataUrl = await generateQrCodeDataUrl(uri);

  return { secretBase32, qrDataUrl, isStaff };
}

export async function confirmTotpSetup(
  _prevState: TotpSetupState,
  formData: FormData,
): Promise<TotpSetupState> {
  const secretBase32 = String(formData.get("secretBase32") ?? "");
  const token = String(formData.get("token") ?? "").trim();

  if (!secretBase32 || !token) {
    return { error: "Enter the 6-digit code from your authenticator app." };
  }
  if (!verifyTotpCode(secretBase32, token)) {
    return { error: "That code didn't match. Check the time on your device and try again." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { table } = await getActorContext(user.id);
  const backupCodes = generateBackupCodes();
  const hashedCodes = backupCodes.map(hashBackupCode);

  const { error } = await supabase
    .from(table)
    .update({
      two_factor_secret: encrypt(secretBase32),
      two_factor_enabled: true,
      two_factor_backup_codes: hashedCodes,
      two_factor_setup_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) {
    return { error: "Couldn't save your 2FA setup. Try again." };
  }

  const cookieStore = await cookies();
  const isStaff = table === "users";
  cookieStore.set(isStaff ? STAFF_2FA_COOKIE : PARTNER_2FA_COOKIE, "1", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: isStaff ? STAFF_SESSION_MAX_AGE : PARTNER_SESSION_MAX_AGE,
  });

  return { backupCodes };
}

export async function verifyTfa(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const token = String(formData.get("token") ?? "").trim();
  if (!token) return { error: "Enter your 6-digit code or a backup code." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { table, row } = await getActorContext(user.id);
  if (!row?.two_factor_secret) redirect("/2fa-setup");

  const secretBase32 = decrypt(row.two_factor_secret);
  let verified = verifyTotpCode(secretBase32, token);

  if (!verified && row.two_factor_backup_codes?.length) {
    const remaining = consumeBackupCode(token, row.two_factor_backup_codes);
    if (remaining) {
      verified = true;
      await supabase
        .from(table)
        .update({ two_factor_backup_codes: remaining })
        .eq("id", user.id);
    }
  }

  if (
    !verified &&
    row.sms_otp_code_hash &&
    row.sms_otp_expires_at &&
    new Date(row.sms_otp_expires_at) > new Date() &&
    hashBackupCode(token) === row.sms_otp_code_hash
  ) {
    verified = true;
    await supabase
      .from(table)
      .update({ sms_otp_code_hash: null, sms_otp_expires_at: null })
      .eq("id", user.id);
  }

  if (!verified) {
    return { error: "Invalid code. Check your authenticator app, try a backup code, or request an SMS code." };
  }

  const isStaff = table === "users";
  const cookieStore = await cookies();
  cookieStore.set(isStaff ? STAFF_2FA_COOKIE : PARTNER_2FA_COOKIE, "1", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: isStaff ? STAFF_SESSION_MAX_AGE : PARTNER_SESSION_MAX_AGE,
  });

  redirect(isStaff ? "/dashboard" : "/partner/dashboard");
}

// No redirect() here deliberately -- this used to redirect server-side, but
// that's a soft/client-mediated navigation in the App Router, which can
// leave a previous session's in-memory JS state (Supabase realtime
// subscriptions, component state, etc.) alive across an account switch on
// the same device. Callers do a hard `window.location` navigation instead,
// which guarantees a fully fresh JS context for whoever logs in next.
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(STAFF_2FA_COOKIE);
  cookieStore.delete(PARTNER_2FA_COOKIE);
}
