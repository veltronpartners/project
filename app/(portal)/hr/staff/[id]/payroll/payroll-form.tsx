"use client";

import { useActionState } from "react";
import { upsertPayrollInfo, type FormState } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PayrollInfo } from "@/types";

export function PayrollForm({
  userId,
  payroll,
  readOnly,
}: {
  userId: string;
  payroll: PayrollInfo | null;
  readOnly: boolean;
}) {
  const action = upsertPayrollInfo.bind(null, userId);
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, undefined);

  if (readOnly) {
    return (
      <div className="space-y-2 rounded-md border border-border p-4 text-sm">
        <Row label="Salary" value={payroll ? `${payroll.salary_currency} ${payroll.salary_amount?.toLocaleString() ?? "—"}` : "—"} />
        <Row label="Pay frequency" value={payroll?.pay_frequency ?? "—"} />
        <Row label="Bank" value={payroll?.bank_name ?? "—"} />
        <Row label="Account number" value={payroll?.bank_account_number ?? "—"} />
        <Row label="Account name" value={payroll?.bank_account_name ?? "—"} />
        <Row label="Tax ID" value={payroll?.tax_id ?? "—"} />
        <Row label="Pension ID" value={payroll?.pension_id ?? "—"} />
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="salary_amount">Salary amount</Label>
          <Input id="salary_amount" name="salary_amount" type="number" step="any" defaultValue={payroll?.salary_amount ?? ""} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="salary_currency">Currency</Label>
          <Input id="salary_currency" name="salary_currency" defaultValue={payroll?.salary_currency ?? "NGN"} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="pay_frequency">Pay frequency</Label>
          <Select name="pay_frequency" defaultValue={payroll?.pay_frequency ?? undefined}>
            <SelectTrigger id="pay_frequency">
              <SelectValue placeholder="Select frequency" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="monthly">Monthly</SelectItem>
              <SelectItem value="biweekly">Biweekly</SelectItem>
              <SelectItem value="weekly">Weekly</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="bank_name">Bank name</Label>
          <Input id="bank_name" name="bank_name" defaultValue={payroll?.bank_name ?? ""} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="bank_account_number">Account number</Label>
          <Input id="bank_account_number" name="bank_account_number" defaultValue={payroll?.bank_account_number ?? ""} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="bank_account_name">Account name</Label>
          <Input id="bank_account_name" name="bank_account_name" defaultValue={payroll?.bank_account_name ?? ""} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="tax_id">Tax ID</Label>
          <Input id="tax_id" name="tax_id" defaultValue={payroll?.tax_id ?? ""} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="pension_id">Pension ID</Label>
          <Input id="pension_id" name="pension_id" defaultValue={payroll?.pension_id ?? ""} />
        </div>
      </div>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save payroll info"}
      </Button>
    </form>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-text-muted">{label}</span>
      <span>{value}</span>
    </div>
  );
}
