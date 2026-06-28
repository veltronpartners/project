// RETIRED: superseded by lib/payments/flutterwave.ts — kept for reference / quick rollback only.
import "server-only";
import { createHmac } from "crypto";

const PAYSTACK_BASE = "https://api.paystack.co";

function secretKey() {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new Error("PAYSTACK_SECRET_KEY is not set");
  return key;
}

export async function initializeTransaction(params: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}): Promise<{ ok: true; authorizationUrl: string } | { ok: false; error: string }> {
  const res = await fetch(`${PAYSTACK_BASE}/transaction/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: params.email,
      amount: params.amountKobo,
      reference: params.reference,
      callback_url: params.callbackUrl,
      metadata: params.metadata,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json.status) return { ok: false, error: json.message ?? "Couldn't start the payment." };
  return { ok: true, authorizationUrl: json.data.authorization_url };
}

export async function verifyTransaction(
  reference: string,
): Promise<{ ok: true; success: boolean; amountKobo: number } | { ok: false; error: string }> {
  const res = await fetch(`${PAYSTACK_BASE}/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secretKey()}` },
  });
  const json = await res.json();
  if (!res.ok || !json.status) return { ok: false, error: json.message ?? "Couldn't verify the payment." };
  return { ok: true, success: json.data.status === "success", amountKobo: json.data.amount };
}

export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  if (!signature) return false;
  const hash = createHmac("sha512", secretKey()).update(rawBody).digest("hex");
  return hash === signature;
}
