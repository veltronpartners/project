import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt } from "@/lib/encryption";

type SendResult = { ok: true } | { ok: false; error: string };

async function getCredentials(): Promise<{ apiKey: string; baseUrl: string } | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("integration_settings")
    .select("encrypted_secret, config, is_connected")
    .eq("integration", "pathwave")
    .maybeSingle();
  if (!data?.is_connected || !data.encrypted_secret) return null;
  const baseUrl = (data.config as { base_url?: string } | null)?.base_url ?? "https://pathwavev1-production.up.railway.app/v1";
  return { apiKey: decrypt(data.encrypted_secret), baseUrl };
}

async function call(path: string, body: Record<string, unknown>): Promise<SendResult> {
  const creds = await getCredentials();
  if (!creds) return { ok: false, error: "PathWave isn't connected. Connect it from Settings → Integrations." };

  const response = await fetch(`${creds.baseUrl}${path}`, {
    method: "POST",
    headers: {
      "X-API-Key": creds.apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    return { ok: false, error: json.error ?? `PathWave returned HTTP ${response.status}` };
  }
  return { ok: true };
}

/** Phone numbers in this app are stored as entered (often Nigerian local
 * format with a leading 0, e.g. "09169512313") but PathWave expects
 * international format with the country code and no "+" (e.g.
 * "2349169512313", confirmed against the real API). Converts the common
 * Nigerian local format; leaves anything already international alone. */
function toInternational(phone: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.startsWith("0")) return "234" + digits.slice(1);
  return digits;
}

export async function sendSms(to: string, message: string): Promise<SendResult> {
  return call("/sms/send", { to: toInternational(to), message });
}

export async function sendWhatsapp(to: string, message: string): Promise<SendResult> {
  return call("/whatsapp/send", { to: toInternational(to), message });
}

export async function sendEmail(to: string, subject: string, message: string): Promise<SendResult> {
  return call("/email/send", { to, subject, message });
}
