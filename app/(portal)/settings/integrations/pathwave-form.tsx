"use client";

import { useActionState } from "react";
import { savePathwaveSettings, type FormState } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export function PathwaveForm() {
  const [state, formAction, pending] = useActionState<FormState, FormData>(savePathwaveSettings, undefined);

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="api_key">PathWave API key *</Label>
        <Input id="api_key" name="api_key" type="password" required placeholder="pw_live_..." />
      </div>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      {state?.success && <p className="text-sm text-success">{state.success}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save PathWave settings"}
      </Button>
    </form>
  );
}
