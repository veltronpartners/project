"use client";

import { useActionState } from "react";
import { requestWithdrawal, type CommissionFormState } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export function WithdrawalRequestForm({ balance, currency }: { balance: number; currency: string }) {
  const [state, formAction, pending] = useActionState<CommissionFormState, FormData>(requestWithdrawal, undefined);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <div className="space-y-1">
        <Label htmlFor="amount">Withdraw amount ({currency})</Label>
        <Input id="amount" name="amount" type="number" min="1" max={balance} step="0.01" required className="w-40" />
      </div>
      <Button type="submit" disabled={pending || balance <= 0}>
        {pending ? "Requesting…" : "Request withdrawal"}
      </Button>
      {state?.error && <p className="w-full text-sm text-danger">{state.error}</p>}
    </form>
  );
}
