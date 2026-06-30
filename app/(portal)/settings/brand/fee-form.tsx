"use client";

import { useActionState } from "react";
import { saveOnboardingFees, type FeeFormState } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

type FeeConfig = { fee_small_kobo: number; fee_medium_kobo: number; fee_large_kobo: number } | null;

function koboToNaira(kobo: number) {
  return Math.round(kobo / 100);
}

export function FeeForm({ feeConfig }: { feeConfig: FeeConfig }) {
  const [state, formAction, pending] = useActionState<FeeFormState, FormData>(saveOnboardingFees, undefined);

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="fee_small">Small company (₦)</Label>
          <Input
            id="fee_small"
            name="fee_small"
            type="number"
            min={1000}
            step={1000}
            defaultValue={feeConfig ? koboToNaira(feeConfig.fee_small_kobo) : 100000}
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="fee_medium">Medium company (₦)</Label>
          <Input
            id="fee_medium"
            name="fee_medium"
            type="number"
            min={1000}
            step={1000}
            defaultValue={feeConfig ? koboToNaira(feeConfig.fee_medium_kobo) : 250000}
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="fee_large">Large company (₦)</Label>
          <Input
            id="fee_large"
            name="fee_large"
            type="number"
            min={1000}
            step={1000}
            defaultValue={feeConfig ? koboToNaira(feeConfig.fee_large_kobo) : 500000}
            required
          />
        </div>
      </div>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      {state?.success && <p className="text-sm text-success">{state.success}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save fee tiers"}
      </Button>
    </form>
  );
}
