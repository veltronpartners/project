import { confirmEngagementPayment } from "@/lib/engagements/payment-flow";

export default async function PayCallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ transaction_id?: string; status?: string }>;
}) {
  const { transaction_id, status } = await searchParams;

  const result =
    status === "cancelled"
      ? { status: "failed" as const }
      : transaction_id
        ? await confirmEngagementPayment(transaction_id)
        : { status: "not_found" as const };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="max-w-md text-center">
        {result.status === "paid" ? (
          <>
            <h1 className="font-heading text-2xl font-semibold text-success">Payment received</h1>
            <p className="mt-3 text-sm text-text-muted">Thank you — your payment was successful.</p>
          </>
        ) : result.status === "failed" ? (
          <>
            <h1 className="font-heading text-2xl font-semibold text-danger">Payment failed</h1>
            <p className="mt-3 text-sm text-text-muted">
              Your payment didn&apos;t go through. Please try again from the link you were sent.
            </p>
          </>
        ) : (
          <>
            <h1 className="font-heading text-2xl font-semibold text-veltron-charcoal">Couldn&apos;t verify payment</h1>
            <p className="mt-3 text-sm text-text-muted">
              We couldn&apos;t find a record of this payment. If you were charged, contact Veltron Partners.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
