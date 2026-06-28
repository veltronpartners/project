import { getResetLinkByToken } from "@/lib/password-reset";
import { ResetPasswordForm } from "./reset-password-form";

const REASON_MESSAGES: Record<string, string> = {
  not_found: "This link doesn't exist. Double-check the URL you were sent.",
  expired: "This link has expired. Ask your Director for a new one.",
  used: "This link has already been used — you can log in with your new password.",
};

export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const result = await getResetLinkByToken(token);

  if (!result.usable) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="max-w-md text-center">
          <h1 className="font-heading text-2xl font-semibold text-veltron-charcoal">Link unavailable</h1>
          <p className="mt-3 text-sm text-text-muted">{REASON_MESSAGES[result.reason]}</p>
          {result.reason === "used" && (
            <a href="/login" className="mt-4 inline-block text-sm text-veltron-gold underline">
              Go to login
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="max-w-md w-full space-y-6">
        <div className="text-center">
          <h1 className="font-heading text-2xl font-semibold text-veltron-charcoal">Set a new password</h1>
          <p className="mt-2 text-sm text-text-muted">
            Choose a new password for <span className="font-semibold">{result.link.companyEmail}</span>.
          </p>
        </div>
        <ResetPasswordForm token={token} />
      </div>
    </div>
  );
}
