"use client";

import { useState } from "react";
import { sendFormLinkEmail } from "./actions";
import { Button } from "@/components/ui/button";

export function SendLinkEmailButton({
  linkId,
  formId,
  origin,
  resend,
}: {
  linkId: string;
  formId: string;
  origin: string;
  resend: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleSend() {
    setPending(true);
    setError(null);
    const result = await sendFormLinkEmail(linkId, formId, origin);
    setPending(false);
    if (result?.error) setError(result.error);
    else setSent(true);
  }

  return (
    <div className="flex items-center gap-2">
      <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={handleSend}>
        {pending ? "Sending…" : sent ? "Sent!" : resend ? "Resend" : "Send Email"}
      </Button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
