"use client";

import { useActionState } from "react";
import { completeProfile, type CompleteProfileState } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export function ProfileCompleteForm({ currentPhone }: { currentPhone: string }) {
  const [state, formAction, pending] = useActionState<CompleteProfileState, FormData>(completeProfile, undefined);

  return (
    <form action={formAction} className="space-y-5">
      <div className="space-y-4 rounded-md border border-border p-4">
        <h3 className="text-sm font-semibold">Profile photo *</h3>
        <div className="space-y-1">
          <Label htmlFor="avatar">Upload photo</Label>
          <Input id="avatar" name="avatar" type="file" accept="image/*" required />
          <p className="text-xs text-text-muted">Square image, at least 200 × 200 px. Max 10 MB.</p>
        </div>
      </div>

      <div className="space-y-4 rounded-md border border-border p-4">
        <h3 className="text-sm font-semibold">Identity</h3>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="username">Username *</Label>
            <Input
              id="username"
              name="username"
              required
              placeholder="e.g. michael.o"
              pattern="[a-zA-Z0-9._\\-]+"
              title="Letters, numbers, dots, hyphens, underscores only"
            />
            <p className="text-xs text-text-muted">Visible to other staff. No spaces, no special characters.</p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="phone">Phone number *</Label>
            <Input id="phone" name="phone" required defaultValue={currentPhone} placeholder="+234 800 000 0000" />
          </div>
        </div>
      </div>

      {state?.error && <p className="text-sm text-danger">{state.error}</p>}

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Saving…" : "Save and continue"}
      </Button>
    </form>
  );
}
