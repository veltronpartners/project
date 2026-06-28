"use client";

import { useActionState } from "react";
import { startEngagementPayment, type PayState } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export function PayNowForm({ token }: { token: string }) {
  const action = startEngagementPayment.bind(null, token);
  const [state, formAction, pending] = useActionState<PayState, FormData>(action, undefined);

  return (
    <form action={formAction} className="space-y-4 rounded-md border border-border p-4 text-left">
      <div className="space-y-1">
        <Label htmlFor="payer_name">Your name *</Label>
        <Input id="payer_name" name="payer_name" required />
      </div>
      <div className="space-y-1">
        <Label htmlFor="payer_email">Your email *</Label>
        <Input id="payer_email" name="payer_email" type="email" required />
      </div>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Starting…" : "Pay Now"}
      </Button>
    </form>
  );
}
