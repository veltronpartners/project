"use client";

import { useActionState } from "react";
import { createStaffAccount, type FormState } from "./actions";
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
import { ROLE_LABELS, type Role } from "@/types";

const ROLES = Object.keys(ROLE_LABELS) as Role[];

export function CreateUserForm() {
  const [state, formAction, pending] = useActionState<FormState, FormData>(createStaffAccount, undefined);

  return (
    <form action={formAction} className="space-y-4 rounded-md border border-border p-4">
      <h3 className="font-heading text-sm font-semibold">Create staff account</h3>
      <p className="text-xs text-text-muted">
        Generates their @veltronpartners.com portal email automatically and sends the onboarding link to a
        contact email you provide (their personal email — they don't have a company inbox yet). They'll choose
        their own password and complete the onboarding form before they can log in.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="full_name">Full name *</Label>
          <Input id="full_name" name="full_name" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="contact_email">Contact email (for the onboarding link) *</Label>
          <Input id="contact_email" name="contact_email" type="email" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="role">Role *</Label>
          <Select name="role" required>
            <SelectTrigger id="role">
              <SelectValue placeholder="Select role" />
            </SelectTrigger>
            <SelectContent>
              {ROLES.map((r) => (
                <SelectItem key={r} value={r}>
                  {ROLE_LABELS[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create account & send onboarding link"}
      </Button>
    </form>
  );
}
