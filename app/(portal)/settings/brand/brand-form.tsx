"use client";

import { useActionState } from "react";
import { saveBrandSettings, type BrandFormState } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { CompanyBranding } from "@/lib/branding";

export function BrandForm({ branding }: { branding: CompanyBranding }) {
  const [state, formAction, pending] = useActionState<BrandFormState, FormData>(saveBrandSettings, undefined);

  const socialLinksText = branding.footer_social_links
    .map(({ label, url }) => `${label}|${url}`)
    .join("\n");

  return (
    <form action={formAction} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="footer_company_name">Company name</Label>
          <Input id="footer_company_name" name="footer_company_name" defaultValue={branding.footer_company_name ?? ""} placeholder="Veltron Partners Limited" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="primary_color">Brand colour (hex)</Label>
          <div className="flex gap-2">
            <input
              type="color"
              id="primary_color_picker"
              defaultValue={branding.primary_color}
              className="h-9 w-12 cursor-pointer rounded border border-input bg-background p-0.5"
              onChange={(e) => {
                const input = document.getElementById("primary_color") as HTMLInputElement | null;
                if (input) input.value = e.target.value;
              }}
            />
            <Input id="primary_color" name="primary_color" defaultValue={branding.primary_color} placeholder="#8B6914" className="flex-1" />
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="logo_url">Logo URL</Label>
        <Input id="logo_url" name="logo_url" type="url" defaultValue={branding.logo_url ?? ""} placeholder="https://example.com/logo.png" />
        <p className="text-xs text-text-muted">Paste a publicly accessible image URL. Recommended: 400 × 120 px, transparent PNG.</p>
      </div>

      <div className="space-y-1">
        <Label htmlFor="footer_address">Footer address</Label>
        <Textarea id="footer_address" name="footer_address" rows={2} defaultValue={branding.footer_address ?? ""} placeholder="3 Marina Road, Lagos Island, Lagos, Nigeria" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="footer_phone">Footer phone</Label>
          <Input id="footer_phone" name="footer_phone" defaultValue={branding.footer_phone ?? ""} placeholder="+234 800 000 0000" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="footer_website">Footer website</Label>
          <Input id="footer_website" name="footer_website" type="url" defaultValue={branding.footer_website ?? ""} placeholder="https://veltronpartners.com" />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="footer_social_links">Social links</Label>
        <Textarea
          id="footer_social_links"
          name="footer_social_links"
          rows={3}
          defaultValue={socialLinksText}
          placeholder={"LinkedIn|https://linkedin.com/company/veltron\nTwitter|https://twitter.com/veltron"}
        />
        <p className="text-xs text-text-muted">One per line, format: <code>Label|URL</code> (e.g. <code>LinkedIn|https://linkedin.com/…</code>)</p>
      </div>

      <div className="space-y-1">
        <Label htmlFor="sms_signature">SMS / WhatsApp signature</Label>
        <Input id="sms_signature" name="sms_signature" defaultValue={branding.sms_signature ?? ""} placeholder="Veltron Partners Limited" />
        <p className="text-xs text-text-muted">Appended to all SMS and WhatsApp campaign messages as "— {"{signature}"}". Leave blank to skip.</p>
      </div>

      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      {state?.success && <p className="text-sm text-success">{state.success}</p>}

      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save brand settings"}
      </Button>
    </form>
  );
}
