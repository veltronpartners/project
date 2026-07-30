"use client";

import { useActionState, useState } from "react";
import { generateFormLink, sendFormLinkEmail, type FormState } from "./actions";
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

export function GenerateLinkForm({
  formId,
  origin,
  isOnboarding = false,
  feeConfig,
}: {
  formId: string;
  origin: string;
  isOnboarding?: boolean;
  feeConfig?: { fee_small_kobo: number; fee_medium_kobo: number; fee_large_kobo: number } | null;
}) {
  const action = generateFormLink.bind(null, formId);
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, undefined);
  const [copied, setCopied] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [feeMandatory, setFeeMandatory] = useState(false);
  const [companySize, setCompanySize] = useState<string>("medium");

  const generatedUrl = state?.success ? `${origin}/respond/${state.success}` : null;

  function feeLabel(kobo: number) {
    return "₦" + (kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: 0 });
  }

  async function copyLink() {
    if (!generatedUrl) return;
    await navigator.clipboard.writeText(generatedUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function sendNow() {
    if (!state?.linkId) return;
    setSending(true);
    setSendError(null);
    const result = await sendFormLinkEmail(state.linkId, formId, origin);
    setSending(false);
    if (result?.error) setSendError(result.error);
    else setSent(true);
  }

  return (
    <form action={formAction} className="space-y-4 rounded-md border border-border p-4">
      <h3 className="font-heading text-sm font-semibold">Generate a shareable link</h3>
      <p className="text-xs text-text-muted">
        Send this to anyone reaching out about a partnership — no portal account needed. Their response shows up
        below for you to review and decide whether to bring them on board.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="recipient_name">Recipient name</Label>
          <Input id="recipient_name" name="recipient_name" placeholder="For your reference" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="recipient_email">Recipient email</Label>
          <Input
            id="recipient_email"
            name="recipient_email"
            type="email"
            placeholder="Fill in to send directly"
            value={recipientEmail}
            onChange={(e) => setRecipientEmail(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="expires_in_days">Expires in (days) *</Label>
          <Input id="expires_in_days" name="expires_in_days" type="number" min={1} max={90} defaultValue={7} required />
        </div>
      </div>

      {isOnboarding && (
        <div className="space-y-3 rounded-md border border-border p-3">
          <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              name="fee_mandatory"
              value="1"
              checked={feeMandatory}
              onChange={(e) => setFeeMandatory(e.target.checked)}
              className="h-4 w-4 rounded border-input"
            />
            Require onboarding fee
          </label>
          {feeMandatory && feeConfig && (
            <div className="space-y-3 pl-6">
              <div className="space-y-1">
                <Label htmlFor="company_size">Company size</Label>
                <Select name="company_size" value={companySize} onValueChange={setCompanySize}>
                  <SelectTrigger id="company_size" className="w-56">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="small">Small — {feeLabel(feeConfig.fee_small_kobo)}</SelectItem>
                    <SelectItem value="medium">Medium — {feeLabel(feeConfig.fee_medium_kobo)}</SelectItem>
                    <SelectItem value="large">Large — {feeLabel(feeConfig.fee_large_kobo)}</SelectItem>
                    <SelectItem value="custom">Custom amount</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {companySize === "custom" && (
                <div className="space-y-1">
                  <Label htmlFor="custom_amount_naira">Custom amount (₦) *</Label>
                  <Input
                    id="custom_amount_naira"
                    name="custom_amount_naira"
                    type="number"
                    min="1"
                    step="1"
                    required
                    className="w-56"
                    placeholder="e.g. 350000"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Generating…" : "Generate link"}
      </Button>

      {generatedUrl && (
        <div className="space-y-2 rounded-md bg-muted/40 p-3">
          <div className="flex items-center gap-2">
            <code className="flex-1 truncate text-xs">{generatedUrl}</code>
            <Button type="button" variant="outline" size="sm" onClick={copyLink}>
              {copied ? "Copied!" : "Copy"}
            </Button>
            {recipientEmail && (
              <Button type="button" size="sm" disabled={sending || sent} onClick={sendNow}>
                {sending ? "Sending…" : sent ? "Sent!" : "Send Email"}
              </Button>
            )}
          </div>
          {sendError && <p className="text-xs text-danger">{sendError}</p>}
        </div>
      )}
    </form>
  );
}
