// RETIRED: the onboarding-fee flow now uses Flutterwave (see
// app/api/flutterwave/webhook/route.ts). Left in place but inert -- if this
// is ever hit it just fails the confirmOnboardingPayment lookup harmlessly,
// since that function now expects a Flutterwave transaction id, not a
// Paystack reference.
import { NextResponse } from "next/server";
import { verifyWebhookSignature } from "@/lib/payments/paystack";
import { confirmOnboardingPayment } from "@/lib/leads/link-flow";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");

  if (!verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(rawBody);
  if (event.event === "charge.success") {
    await confirmOnboardingPayment(event.data.reference);
  }

  return NextResponse.json({ ok: true });
}
