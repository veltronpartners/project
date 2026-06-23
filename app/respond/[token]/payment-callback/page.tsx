import Link from "next/link";
import { confirmOnboardingPayment } from "@/lib/leads/link-flow";

export default async function PaymentCallbackPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ reference?: string; trxref?: string }>;
}) {
  const { token } = await params;
  const { reference, trxref } = await searchParams;
  const ref = reference || trxref;

  const result = ref ? await confirmOnboardingPayment(ref) : { status: "not_found" as const };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="max-w-md text-center">
        {result.status === "paid" ? (
          <>
            <h1 className="font-heading text-2xl font-semibold text-success">Payment received</h1>
            <p className="mt-3 text-sm text-text-muted">
              Thank you — your ₦100,000 onboarding payment was successful and your application has been submitted.
              Someone from Veltron Partners will review it and follow up.
            </p>
          </>
        ) : result.status === "failed" ? (
          <>
            <h1 className="font-heading text-2xl font-semibold text-danger">Payment failed</h1>
            <p className="mt-3 text-sm text-text-muted">
              Your payment didn&apos;t go through, so your application hasn&apos;t been submitted yet.
            </p>
            <Link href={`/respond/${token}`} className="mt-4 inline-block text-sm text-veltron-gold underline">
              Go back and try again
            </Link>
          </>
        ) : (
          <>
            <h1 className="font-heading text-2xl font-semibold text-veltron-charcoal">Couldn&apos;t verify payment</h1>
            <p className="mt-3 text-sm text-text-muted">
              We couldn&apos;t find a record of this payment. If you were charged, contact Veltron Partners with your
              reference and we&apos;ll sort it out.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
