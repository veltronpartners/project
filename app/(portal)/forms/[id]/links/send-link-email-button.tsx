"use client";

import { useState } from "react";
import { sendFormLinkEmail } from "./actions";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function SendLinkEmailButton({
  linkId,
  formId,
  origin,
  mailboxes,
  resend,
}: {
  linkId: string;
  formId: string;
  origin: string;
  mailboxes: string[];
  resend: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(mailboxes[0]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSend() {
    setPending(true);
    setError(null);
    const result = await sendFormLinkEmail(linkId, formId, from, origin);
    setPending(false);
    if (result?.error) setError(result.error);
    else setOpen(false);
  }

  if (!open) {
    return (
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
        {resend ? "Resend" : "Send Email"}
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {mailboxes.length > 1 ? (
        <Select value={from} onValueChange={setFrom}>
          <SelectTrigger className="h-8 w-[180px] text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {mailboxes.map((m) => (
              <SelectItem key={m} value={m}>
                {m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <span className="text-xs text-text-muted">{from}</span>
      )}
      <Button type="button" size="sm" disabled={pending} onClick={handleSend}>
        {pending ? "Sending…" : "Confirm"}
      </Button>
      <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => setOpen(false)}>
        Cancel
      </Button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
