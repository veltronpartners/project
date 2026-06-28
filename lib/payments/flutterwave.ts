import "server-only";
import { timingSafeEqual } from "crypto";

const FLUTTERWAVE_BASE = "https://api.flutterwave.com/v3";

function secretKey() {
  const key = process.env.FLUTTERWAVE_SECRET_KEY;
  if (!key) throw new Error("FLUTTERWAVE_SECRET_KEY is not set");
  return key;
}

export async function initializeTransaction(params: {
  email: string;
  name?: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}): Promise<{ ok: true; authorizationUrl: string } | { ok: false; error: string }> {
  const amountNaira = params.amountKobo / 100;
  const response = await fetch(`${FLUTTERWAVE_BASE}/payments`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      tx_ref: params.reference,
      amount: amountNaira,
      currency: "NGN",
      redirect_url: params.callbackUrl,
      customer: { email: params.email, name: params.name ?? params.email },
      meta: params.metadata,
    }),
  });
  const json = await response.json();
  if (!response.ok || json.status !== "success") {
    return { ok: false, error: json.message ?? "Couldn't start the payment." };
  }
  return { ok: true, authorizationUrl: json.data.link };
}

/** Flutterwave verifies by ITS OWN numeric transaction id (returned as
 * transaction_id on the redirect callback), not by the reference you
 * generated -- the returned txRef is what callers should use to cross-check
 * against their own records. */
export async function verifyTransaction(
  transactionId: string,
): Promise<
  | { ok: true; success: boolean; amountKobo: number; txRef: string }
  | { ok: false; error: string }
> {
  const response = await fetch(`${FLUTTERWAVE_BASE}/transactions/${encodeURIComponent(transactionId)}/verify`, {
    headers: { Authorization: `Bearer ${secretKey()}` },
  });
  const json = await response.json();
  if (!response.ok || json.status !== "success") {
    return { ok: false, error: json.message ?? "Couldn't verify the payment." };
  }
  return {
    ok: true,
    success: json.data.status === "successful" && json.data.currency === "NGN",
    amountKobo: Math.round(json.data.amount * 100),
    txRef: json.data.tx_ref,
  };
}

/** Flutterwave webhooks carry a static shared-secret in the verif-hash
 * header (set identically in the Flutterwave dashboard) -- not an HMAC of
 * the body like Paystack. timingSafeEqual throws on length mismatch rather
 * than returning false, so that case is guarded explicitly. */
export function verifyWebhookSignature(receivedHash: string | null): boolean {
  const expected = process.env.FLUTTERWAVE_WEBHOOK_SECRET_HASH;
  if (!expected || !receivedHash) return false;
  const a = Buffer.from(receivedHash);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
