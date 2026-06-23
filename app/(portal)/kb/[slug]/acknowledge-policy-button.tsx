"use client";

import { useState } from "react";
import { acknowledgePolicy } from "@/app/(portal)/hr/compliance/actions";
import { Button } from "@/components/ui/button";
import { CheckCircle2 } from "lucide-react";

export function AcknowledgePolicyButton({
  articleId,
  acknowledgedAt,
}: {
  articleId: string;
  acknowledgedAt: string | null;
}) {
  const [ackedAt, setAckedAt] = useState(acknowledgedAt);
  const [pending, setPending] = useState(false);

  if (ackedAt) {
    return (
      <p className="flex items-center gap-2 rounded-md border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">
        <CheckCircle2 className="h-4 w-4" />
        You acknowledged this policy on {new Date(ackedAt).toLocaleDateString()}.
      </p>
    );
  }

  async function handleClick() {
    setPending(true);
    await acknowledgePolicy(articleId);
    setPending(false);
    setAckedAt(new Date().toISOString());
  }

  return (
    <Button type="button" onClick={handleClick} disabled={pending}>
      {pending ? "Saving…" : "I acknowledge this policy"}
    </Button>
  );
}
