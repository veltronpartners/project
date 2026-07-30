"use client";

import { useActionState } from "react";
import { submitStaffOnboarding, type SubmitState } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export function OnboardingForm({ token, companyEmail }: { token: string; companyEmail: string }) {
  const action = submitStaffOnboarding.bind(null, token);
  const [state, formAction, pending] = useActionState<SubmitState, FormData>(action, undefined);

  if (state?.success) {
    return (
      <div className="rounded-md border border-success/30 bg-success/10 p-8 text-center">
        <p className="font-heading text-lg font-semibold text-success">You're all set.</p>
        <p className="mt-2 text-sm text-text-muted">
          Your account is ready — log in with <span className="font-semibold">{companyEmail}</span> and the
          password you just chose.
        </p>
        <a href="/login" className="mt-4 inline-block text-sm text-veltron-gold underline">
          Go to login
        </a>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-8">

      {/* ── Profile photo ──────────────────────────────────────────────────── */}
      <div className="space-y-4 rounded-md border border-border p-4">
        <div>
          <h3 className="font-heading text-sm font-semibold">Profile photo *</h3>
          <p className="mt-0.5 text-xs text-text-muted">This becomes your portal display picture. Square image, at least 200 × 200 px.</p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="avatar">Upload photo *</Label>
          <Input id="avatar" name="avatar" type="file" accept="image/*" required />
        </div>
      </div>

      {/* ── About you ─────────────────────────────────────────────────────── */}
      <div className="space-y-4 rounded-md border border-border p-4">
        <h3 className="font-heading text-sm font-semibold">About you</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="username">Username *</Label>
            <Input id="username" name="username" required placeholder="e.g. michael.o" pattern="[a-zA-Z0-9._\\-]+" title="Letters, numbers, dots, hyphens, underscores only" />
            <p className="text-xs text-text-muted">Lowercase letters, numbers, dots, hyphens only. No spaces.</p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="phone">Phone *</Label>
            <Input id="phone" name="phone" required placeholder="+234 800 000 0000" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="location_country">Country *</Label>
            <Input id="location_country" name="location_country" required placeholder="Nigeria" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="timezone">Timezone *</Label>
            <Input id="timezone" name="timezone" required placeholder="Africa/Lagos" />
          </div>
        </div>
      </div>

      {/* ── Emergency contact ─────────────────────────────────────────────── */}
      <div className="space-y-4 rounded-md border border-border p-4">
        <h3 className="font-heading text-sm font-semibold">Emergency contact</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="emergency_contact_name">Name *</Label>
            <Input id="emergency_contact_name" name="emergency_contact_name" required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="emergency_contact_phone">Phone *</Label>
            <Input id="emergency_contact_phone" name="emergency_contact_phone" required />
          </div>
        </div>
      </div>

      {/* ── Bank & payroll ────────────────────────────────────────────────── */}
      <div className="space-y-4 rounded-md border border-border p-4">
        <h3 className="font-heading text-sm font-semibold">Bank &amp; payroll details</h3>
        <p className="text-xs text-text-muted">Used to pay your salary.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="bank_name">Bank name *</Label>
            <Input id="bank_name" name="bank_name" required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="bank_account_name">Account name *</Label>
            <Input id="bank_account_name" name="bank_account_name" required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="bank_account_number">Account number *</Label>
            <Input id="bank_account_number" name="bank_account_number" required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="tax_id">Tax ID *</Label>
            <Input id="tax_id" name="tax_id" required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="pension_id">Pension ID *</Label>
            <Input id="pension_id" name="pension_id" required />
          </div>
        </div>
      </div>

      {/* ── Identification ────────────────────────────────────────────────── */}
      <div className="space-y-4 rounded-md border border-border p-4">
        <h3 className="font-heading text-sm font-semibold">Identification</h3>
        <div className="space-y-1">
          <Label htmlFor="id_document">Upload a valid ID document *</Label>
          <Input id="id_document" name="id_document" type="file" required />
          <p className="text-xs text-text-muted">National ID, passport, or driver's licence. Max 25 MB.</p>
        </div>
      </div>

      {/* ── Password ─────────────────────────────────────────────────────── */}
      <div className="space-y-4 rounded-md border border-border p-4">
        <h3 className="font-heading text-sm font-semibold">Set your password</h3>
        <p className="text-xs text-text-muted">This is the only place your password is ever set — nobody else will see it.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="password">Password *</Label>
            <Input id="password" name="password" type="password" required minLength={8} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="confirm_password">Confirm password *</Label>
            <Input id="confirm_password" name="confirm_password" type="password" required minLength={8} />
          </div>
        </div>
      </div>

      {state?.error && <p className="text-sm text-danger">{state.error}</p>}

      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Submitting…" : "Complete onboarding"}
      </Button>
    </form>
  );
}
