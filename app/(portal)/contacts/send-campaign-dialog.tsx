"use client";

import { useActionState, useState } from "react";
import { sendCampaign, type CampaignState } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RichTextEditor } from "@/components/email/RichTextEditor";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Contact } from "@/types";

export function SendCampaignDialog({ contacts }: { contacts: Contact[] }) {
  const [open, setOpen] = useState(false);
  const [channel, setChannel] = useState<"sms" | "email" | "whatsapp">("email");
  const [state, formAction, pending] = useActionState<CampaignState, FormData>(sendCampaign, undefined);

  const missing = contacts.filter((c) => (channel === "email" ? !c.email : !c.phone)).length;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm">
          Send campaign
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Send campaign to {contacts.length} contact(s)</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          {contacts.map((c) => (
            <input key={c.id} type="hidden" name="contact_ids" value={c.id} />
          ))}
          <div className="space-y-1">
            <Label htmlFor="channel">Channel</Label>
            <Select name="channel" value={channel} onValueChange={(v) => setChannel(v as typeof channel)}>
              <SelectTrigger id="channel">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="email">Email</SelectItem>
                <SelectItem value="sms">SMS</SelectItem>
                <SelectItem value="whatsapp">WhatsApp</SelectItem>
              </SelectContent>
            </Select>
            {missing > 0 && (
              <p className="text-xs text-text-muted">
                {missing} of {contacts.length} selected have no {channel === "email" ? "email" : "phone"} on file
                and will be skipped.
              </p>
            )}
          </div>
          {channel === "email" && (
            <div className="space-y-1">
              <Label htmlFor="subject">Subject *</Label>
              <Input id="subject" name="subject" required />
            </div>
          )}
          <div className="space-y-1">
            <Label>Message *</Label>
            {channel === "email" ? (
              <RichTextEditor key="email" name="message" placeholder="Write your campaign message…" />
            ) : (
              <Textarea key="plain" id="message" name="message" rows={6} required />
            )}
          </div>
          {state?.error && <p className="text-sm text-danger">{state.error}</p>}
          {state?.sent !== undefined && (
            <p className="text-sm text-success">
              Sent {state.sent}, failed {state.failed}.
            </p>
          )}
          <Button type="submit" disabled={pending} className="w-full">
            {pending ? "Sending…" : `Send to ${contacts.length} contact(s)`}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
