"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { initiateEngagementPayment } from "@/lib/engagements/payment-flow";

export type PayState = { error?: string } | undefined;

const payerSchema = z.object({
  payer_name: z.string().min(1, "Your name is required"),
  payer_email: z.string().email("Enter a valid email address"),
});

export async function startEngagementPayment(
  token: string,
  _prevState: PayState,
  formData: FormData,
): Promise<PayState> {
  const parsed = payerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };

  const headersList = await headers();
  const host = headersList.get("host") ?? "localhost:3000";
  const protocol = host.includes("localhost") ? "http" : "https";

  const result = await initiateEngagementPayment({
    token,
    payerEmail: parsed.data.payer_email,
    payerName: parsed.data.payer_name,
    origin: `${protocol}://${host}`,
  });
  if (!result.ok) return { error: result.error };

  redirect(result.redirectUrl);
}
