"use client";

import { useActionState } from "react";
import { generatePaymentRequest, type FormState } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export function GeneratePaymentLinkForm({ engagementId, origin }: { engagementId: string; origin: string }) {
  const action = generatePaymentRequest.bind(null, engagementId);
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, undefined);

  return (
    <form action={formAction} className="space-y-3 rounded-md border border-border p-4">
      <h3 className="font-heading text-sm font-semibold">Request a consultation fee</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="amount_naira">Amount (₦) *</Label>
          <Input id="amount_naira" name="amount_naira" type="number" min="1" step="1" required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="description">Description *</Label>
          <Input id="description" name="description" required placeholder="e.g. Initial consultation fee" />
        </div>
      </div>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      {state?.success && (
        <p className="text-sm text-success">
          Link created:{" "}
          <code className="text-xs">
            {origin}/pay/{state.success}
          </code>
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Generate payment link"}
      </Button>
    </form>
  );
}
