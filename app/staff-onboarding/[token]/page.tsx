import { getOnboardingLinkByToken } from "@/lib/staff-onboarding";
import { OnboardingForm } from "./onboarding-form";

const REASON_MESSAGES: Record<string, string> = {
  not_found: "This link doesn't exist. Double-check the URL you were sent.",
  expired: "This link has expired. Contact HR or your Director for a new one.",
  submitted: "This link has already been used — you can log in now.",
};

export default async function StaffOnboardingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const result = await getOnboardingLinkByToken(token);

  if (!result.usable) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="max-w-md text-center">
          <h1 className="font-heading text-2xl font-semibold text-veltron-charcoal">Link unavailable</h1>
          <p className="mt-3 text-sm text-text-muted">{REASON_MESSAGES[result.reason]}</p>
          {result.reason === "submitted" && (
            <a href="/login" className="mt-4 inline-block text-sm text-veltron-gold underline">
              Go to login
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="font-heading text-2xl font-semibold text-veltron-charcoal">Welcome to Veltron Partners</h1>
        <p className="mt-2 text-sm text-text-muted">
          Complete this form to set up your portal account. You'll choose your own password as the last step.
        </p>
        <div className="mt-4 rounded-md border border-veltron-gold/30 bg-veltron-gold-muted/40 p-4 text-sm">
          Your portal login email is <span className="font-semibold">{result.link.companyEmail}</span>. Use this
          (with the password you set below) to log in once you're done — not the email this link was sent to.
        </div>
        <div className="mt-8">
          <OnboardingForm token={token} companyEmail={result.link.companyEmail} />
        </div>
      </div>
    </div>
  );
}
