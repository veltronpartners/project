"use client";

import { useActionState } from "react";
import { submitPasswordReset, type SubmitState } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export function ResetPasswordForm({ token }: { token: string }) {
  const action = submitPasswordReset.bind(null, token);
  const [state, formAction, pending] = useActionState<SubmitState, FormData>(action, undefined);

  if (state?.success) {
    return (
      <div className="rounded-md border border-success/30 bg-success/10 p-8 text-center">
        <p className="font-heading text-lg font-semibold text-success">Password updated.</p>
        <p className="mt-2 text-sm text-text-muted">You can log in now with your new password.</p>
        <a href="/login" className="mt-4 inline-block text-sm text-veltron-gold underline">
          Go to login
        </a>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4 rounded-md border border-border p-4">
      <div className="space-y-1">
        <Label htmlFor="password">New password *</Label>
        <Input id="password" name="password" type="password" required minLength={8} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="confirm_password">Confirm new password *</Label>
        <Input id="confirm_password" name="confirm_password" type="password" required minLength={8} />
      </div>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Saving…" : "Set password"}
      </Button>
    </form>
  );
}
