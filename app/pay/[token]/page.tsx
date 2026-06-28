import { getEngagementPaymentByToken } from "@/lib/engagements/payment-flow";
import { PayNowForm } from "./pay-now-form";

const REASON_MESSAGES: Record<string, string> = {
  not_found: "This payment link doesn't exist. Double-check the URL you were sent.",
  expired: "This payment link has expired. Please reach out to request a new one.",
  paid: "This payment has already been completed — thank you.",
  cancelled: "This payment request has been cancelled.",
};

export default async function PayPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const result = await getEngagementPaymentByToken(token);

  if (!result.usable) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="max-w-md text-center">
          <h1 className="font-heading text-2xl font-semibold text-veltron-charcoal">Link unavailable</h1>
          <p className="mt-3 text-sm text-text-muted">{REASON_MESSAGES[result.reason]}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="max-w-md w-full space-y-6 text-center">
        <h1 className="font-heading text-2xl font-semibold text-veltron-charcoal">{result.engagement.company_name}</h1>
        <p className="text-sm text-text-muted">{result.payment.description}</p>
        <p className="font-heading text-3xl font-semibold">₦{(result.payment.amount_kobo / 100).toLocaleString()}</p>
        <PayNowForm token={token} />
      </div>
    </div>
  );
}
