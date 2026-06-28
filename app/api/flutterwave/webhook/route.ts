import { NextResponse } from "next/server";
import { verifyWebhookSignature } from "@/lib/payments/flutterwave";
import { confirmOnboardingPayment } from "@/lib/leads/link-flow";

export async function POST(request: Request) {
  const signature = request.headers.get("verif-hash");
  if (!verifyWebhookSignature(signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = await request.json();
  if (event.event === "charge.completed" && event.data?.status === "successful") {
    await confirmOnboardingPayment(String(event.data.id));
  }

  return NextResponse.json({ ok: true });
}
