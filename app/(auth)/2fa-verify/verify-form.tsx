"use client";

import { useActionState, useState } from "react";
import { verifyTfa, requestSmsOtp } from "@/lib/auth/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export function VerifyForm() {
  const [state, formAction, pending] = useActionState(verifyTfa, undefined);
  const [smsState, setSmsState] = useState<{ error?: string; success?: boolean } | null>(null);
  const [smsSending, setSmsSending] = useState(false);

  async function handleRequestSms() {
    setSmsSending(true);
    setSmsState(null);
    const result = await requestSmsOtp();
    setSmsSending(false);
    setSmsState(result);
  }

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="token">Authentication code</Label>
        <Input
          id="token"
          name="token"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          required
          placeholder="6-digit code, backup code, or SMS code"
        />
      </div>
      {state?.error && (
        <p className="text-sm text-danger" role="alert">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Verifying…" : "Verify"}
      </Button>
      <div className="space-y-1 border-t border-border pt-3 text-center">
        <button
          type="button"
          onClick={handleRequestSms}
          disabled={smsSending}
          className="text-sm text-veltron-gold underline disabled:opacity-50"
        >
          {smsSending ? "Sending…" : "Lost access to your authenticator? Send a code via SMS instead"}
        </button>
        {smsState?.error && <p className="text-xs text-danger">{smsState.error}</p>}
        {smsState?.success && (
          <p className="text-xs text-success">Code sent — enter it above, it expires in 10 minutes.</p>
        )}
      </div>
    </form>
  );
}
