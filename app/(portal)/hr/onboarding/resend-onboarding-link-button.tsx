"use client";

import { useState } from "react";
import { resendOnboardingLink } from "@/app/(portal)/settings/users/actions";
import { Button } from "@/components/ui/button";

export function ResendOnboardingLinkButton({ userId }: { userId: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleClick() {
    setPending(true);
    setError(null);
    const result = await resendOnboardingLink(userId);
    setPending(false);
    if (result?.error) setError(result.error);
    else setSent(true);
  }

  return (
    <div className="space-y-1">
      <Button type="button" variant="outline" size="sm" disabled={pending} onClick={handleClick}>
        {pending ? "Sending…" : sent ? "Sent" : "Resend link"}
      </Button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
