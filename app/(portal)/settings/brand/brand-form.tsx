"use client";

import { useActionState, useRef, useState } from "react";
import { saveBrandSettings, uploadBrandAsset, type BrandFormState, type BrandAssetKind } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Upload } from "lucide-react";
import type { CompanyBranding } from "@/lib/branding";

// ─── Upload-or-paste-URL field, shared by logo / banner / PDF ────────────────

function AssetUploadField({
  id,
  name,
  label,
  value,
  onChange,
  kind,
  accept,
  hint,
}: {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  kind: BrandAssetKind;
  accept: string;
  hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setUploading(true);
    setError(null);
    const fd = new FormData();
    fd.set("file", file);
    fd.set("kind", kind);
    const result = await uploadBrandAsset(fd);
    setUploading(false);
    if ("url" in result) onChange(result.url);
    else setError(result.error);
  }

  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          name={name}
          type="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://…"
          className="flex-1"
        />
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = "";
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="shrink-0 gap-1.5"
        >
          <Upload className="h-3.5 w-3.5" />
          {uploading ? "Uploading…" : "Upload"}
        </Button>
      </div>
      {hint && <p className="text-xs text-text-muted">{hint}</p>}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export function BrandForm({ branding }: { branding: CompanyBranding }) {
  const [state, formAction, pending] = useActionState<BrandFormState, FormData>(saveBrandSettings, undefined);
  const [logoUrl, setLogoUrl] = useState(branding.logo_url ?? "");
  const [bannerUrl, setBannerUrl] = useState(branding.footer_banner_url ?? "");
  const [pdfUrl, setPdfUrl] = useState(branding.footer_pdf_url ?? "");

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

      <AssetUploadField
        id="logo_url"
        name="logo_url"
        label="Logo"
        value={logoUrl}
        onChange={setLogoUrl}
        kind="logo"
        accept="image/*"
        hint="Upload a file or paste a URL. Recommended: 400 × 120 px, transparent PNG."
      />
      {logoUrl && (
        <div className="rounded-md border border-border bg-muted/40 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoUrl} alt="Logo preview" className="h-12 object-contain" />
        </div>
      )}

      <div className="space-y-1">
        <Label htmlFor="footer_address">Footer address</Label>
        <Textarea id="footer_address" name="footer_address" rows={2} defaultValue={branding.footer_address ?? ""} placeholder="3 Marina Road, Lagos Island, Lagos, Nigeria" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="footer_phone">Footer phone</Label>
          <Input id="footer_phone" name="footer_phone" defaultValue={branding.footer_phone ?? ""} placeholder="+234 800 000 0000" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="footer_email">Footer email</Label>
          <Input id="footer_email" name="footer_email" type="email" defaultValue={branding.footer_email ?? ""} placeholder="connect@veltronpartners.com" />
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

      <div className="border-t border-border pt-4">
        <p className="mb-3 text-sm font-medium">Email footer banner &amp; PDF</p>
        <p className="mb-3 text-xs text-text-muted">
          These appear at the bottom of every outbound (external) email and cannot be removed by staff.
        </p>
        <div className="space-y-3">
          <AssetUploadField
            id="footer_banner_url"
            name="footer_banner_url"
            label="Banner image"
            value={bannerUrl}
            onChange={setBannerUrl}
            kind="banner"
            accept="image/*"
            hint="Upload a file or paste a URL. Recommended: 600 × 120 px. Shows above the footer text."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <AssetUploadField
              id="footer_pdf_url"
              name="footer_pdf_url"
              label="Company profile PDF"
              value={pdfUrl}
              onChange={setPdfUrl}
              kind="pdf"
              accept="application/pdf"
              hint="Upload a PDF or paste a URL."
            />
            <div className="space-y-1">
              <Label htmlFor="footer_pdf_label">PDF button label</Label>
              <Input id="footer_pdf_label" name="footer_pdf_label" defaultValue={branding.footer_pdf_label ?? "Company Profile"} placeholder="Company Profile" />
            </div>
          </div>
          {bannerUrl && (
            <div className="rounded-md border border-border bg-muted/40 p-3">
              <p className="mb-1.5 text-xs text-text-muted">Banner preview</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={bannerUrl} alt="Footer banner" className="max-h-20 w-full rounded object-cover" />
            </div>
          )}
        </div>
      </div>

      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      {state?.success && <p className="text-sm text-success">{state.success}</p>}

      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save brand settings"}
      </Button>
    </form>
  );
}
