"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { sendEmail, getStaffDirectory, previewEmail, type FormState } from "@/app/(portal)/email/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Eye, X, Paperclip, FileText, Image as ImageFileIcon, File as FileIcon } from "lucide-react";
import type { TemplateStyle } from "@/lib/email/template";

type StaffEntry = { id: string; full_name: string; email: string; avatar_url: string | null; staff_id: string | null };

const MAX_ATTACHMENT_SIZE = 25 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function iconForFile(file: File) {
  if (file.type.startsWith("image/")) return ImageFileIcon;
  if (file.type === "application/pdf") return FileText;
  return FileIcon;
}

// ─── Attachments picker ───────────────────────────────────────────────────────

function AttachmentsField({
  files,
  onChange,
}: {
  files: File[];
  onChange: (files: File[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  function syncInput(next: File[]) {
    const dt = new DataTransfer();
    next.forEach((f) => dt.items.add(f));
    if (inputRef.current) inputRef.current.files = dt.files;
  }

  function handleSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (picked.length === 0) return;

    const oversized = picked.find((f) => f.size > MAX_ATTACHMENT_SIZE);
    if (oversized) {
      setError(`"${oversized.name}" is larger than 25MB.`);
      return;
    }
    setError(null);

    const existingKeys = new Set(files.map((f) => `${f.name}-${f.size}-${f.lastModified}`));
    const additions = picked.filter((f) => !existingKeys.has(`${f.name}-${f.size}-${f.lastModified}`));
    const next = [...files, ...additions];
    onChange(next);
    syncInput(next);
  }

  function removeFile(index: number) {
    const next = files.filter((_, i) => i !== index);
    onChange(next);
    syncInput(next);
  }

  return (
    <div className="space-y-1.5">
      <Label>Attachments</Label>
      <input ref={inputRef} type="file" name="attachments" multiple className="hidden" onChange={handleSelect} />
      <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} className="gap-1.5">
        <Paperclip className="h-3.5 w-3.5" />
        Attach files
      </Button>
      <p className="text-xs text-text-muted">PDFs, images, documents, or any other file type — up to 25MB each.</p>
      {error && <p className="text-xs text-danger">{error}</p>}
      {files.length > 0 && (
        <ul className="space-y-1">
          {files.map((file, i) => {
            const Icon = iconForFile(file);
            return (
              <li
                key={`${file.name}-${file.size}-${file.lastModified}`}
                className="flex items-center gap-2 rounded-md border border-border bg-muted/20 px-2 py-1.5 text-xs"
              >
                <Icon className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                <span className="flex-1 truncate">{file.name}</span>
                <span className="shrink-0 text-text-muted">{formatFileSize(file.size)}</span>
                <button
                  type="button"
                  onClick={() => removeFile(i)}
                  className="shrink-0 rounded p-0.5 hover:bg-muted/60"
                  aria-label={`Remove ${file.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const TEMPLATE_OPTIONS: { value: TemplateStyle; label: string; description: string }[] = [
  { value: "standard",     label: "Standard",     description: "Clean professional layout with logo header" },
  { value: "formal",       label: "Formal",       description: "Two-column header, serif body — official correspondence" },
  { value: "announcement", label: "Announcement", description: "Bold accent header for important notices" },
  { value: "minimal",      label: "Minimal",      description: "Plain text feel, brand accent divider only" },
];

// ─── Staff email autocomplete ─────────────────────────────────────────────────

function EmailAutocomplete({
  id,
  name,
  label,
  required,
  defaultValue,
  directory,
}: {
  id: string;
  name: string;
  label: string;
  required?: boolean;
  defaultValue?: string;
  directory: StaffEntry[];
}) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const filtered = value.length >= 1
    ? directory.filter(
        (s) =>
          s.full_name.toLowerCase().includes(value.toLowerCase()) ||
          s.email.toLowerCase().includes(value.toLowerCase()),
      ).slice(0, 8)
    : [];

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={wrapRef} className="relative space-y-1">
      <Label htmlFor={id}>{label}{required && " *"}</Label>
      <Input
        id={id}
        name={name}
        type="email"
        required={required}
        value={value}
        autoComplete="off"
        onChange={(e) => { setValue(e.target.value); setShowSuggestions(true); }}
        onFocus={() => setShowSuggestions(true)}
      />
      {showSuggestions && filtered.length > 0 && (
        <div className="absolute z-50 mt-0.5 w-full rounded-md border border-border bg-card shadow-lg">
          {filtered.map((s) => (
            <button
              key={s.id}
              type="button"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted/60"
              onMouseDown={(e) => {
                e.preventDefault();
                setValue(s.email);
                setShowSuggestions(false);
              }}
            >
              {s.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.avatar_url} alt="" className="h-6 w-6 rounded-full object-cover" />
              ) : (
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-veltron-gold/20 text-[10px] font-bold text-veltron-charcoal">
                  {s.full_name.charAt(0)}
                </div>
              )}
              <span className="truncate font-medium">{s.full_name}</span>
              <span className="ml-auto shrink-0 text-xs text-text-muted">{s.email}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Preview modal ────────────────────────────────────────────────────────────

function PreviewModal({
  html,
  onClose,
}: {
  html: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60">
      <div className="relative flex h-[90vh] w-[90vw] max-w-3xl flex-col overflow-hidden rounded-xl bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <span className="text-sm font-semibold">Email preview</span>
          <button onClick={onClose} className="rounded p-1 hover:bg-muted/60">
            <X className="h-4 w-4" />
          </button>
        </div>
        <iframe
          srcDoc={html}
          className="flex-1 w-full border-0"
          title="Email preview"
          sandbox="allow-same-origin"
        />
      </div>
    </div>
  );
}

// ─── Main dialog ──────────────────────────────────────────────────────────────

export function ComposeDialog({
  mailboxes,
  defaultFrom,
  prefill,
  trigger,
  title = "New message",
}: {
  mailboxes: string[];
  defaultFrom: string;
  prefill?: { to?: string; subject?: string; body?: string };
  trigger?: React.ReactNode;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<FormState, FormData>(sendEmail, undefined);
  const [templateStyle, setTemplateStyle] = useState<TemplateStyle>("standard");
  const [directory, setDirectory] = useState<StaffEntry[]>([]);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [isPreviewing, startPreview] = useTransition();
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const formRef = useRef<HTMLFormElement>(null);

  // Load staff directory on open
  useEffect(() => {
    if (!open || directory.length > 0) return;
    getStaffDirectory().then(setDirectory);
  }, [open, directory.length]);

  // Close and reset on successful send
  useEffect(() => {
    if (state === undefined && !pending) return;
    if (!state?.error && !pending && open) {
      setOpen(false);
      setAttachedFiles([]);
      formRef.current?.reset();
    }
  }, [state, pending, open]);

  function handlePreview() {
    const bodyInput = formRef.current?.elements.namedItem("body") as HTMLInputElement | null;
    const body = bodyInput?.value ?? "";
    startPreview(async () => {
      const { html } = await previewEmail(body, templateStyle);
      setPreviewHtml(html);
    });
  }

  return (
    <>
      {previewHtml && <PreviewModal html={previewHtml} onClose={() => setPreviewHtml(null)} />}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>{trigger ?? <Button>Compose</Button>}</DialogTrigger>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <form ref={formRef} action={formAction} className="space-y-3">
            {mailboxes.length > 1 ? (
              <div className="space-y-1">
                <Label htmlFor="from">From</Label>
                <Select name="from" defaultValue={defaultFrom}>
                  <SelectTrigger id="from"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {mailboxes.map((m) => (
                      <SelectItem key={m} value={m}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <input type="hidden" name="from" value={defaultFrom} />
            )}

            <EmailAutocomplete id="to" name="to" label="To" required defaultValue={prefill?.to} directory={directory} />

            <div className="grid grid-cols-2 gap-3">
              <EmailAutocomplete id="cc" name="cc" label="Cc" directory={directory} />
              <EmailAutocomplete id="bcc" name="bcc" label="Bcc" directory={directory} />
            </div>

            <div className="space-y-1">
              <Label htmlFor="subject">Subject *</Label>
              <Input id="subject" name="subject" required defaultValue={prefill?.subject ?? ""} />
            </div>

            <div className="space-y-1">
              <Label>Message *</Label>
              <RichTextEditor name="body" defaultValue={prefill?.body ?? ""} placeholder="Write your message…" />
            </div>

            <AttachmentsField files={attachedFiles} onChange={setAttachedFiles} />

            {/* Template selector */}
            <div className="space-y-1">
              <Label htmlFor="template_style">Email template</Label>
              <Select
                name="template_style"
                value={templateStyle}
                onValueChange={(v) => setTemplateStyle(v as TemplateStyle)}
              >
                <SelectTrigger id="template_style"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TEMPLATE_OPTIONS.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      <span className="font-medium">{t.label}</span>
                      <span className="ml-2 text-xs text-text-muted">{t.description}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-text-muted">
                External emails always include the branded company footer. Internal staff emails use a simple signature.
              </p>
            </div>

            {state?.error && <p className="text-sm text-danger">{state.error}</p>}

            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={handlePreview} disabled={isPreviewing} className="gap-1.5">
                <Eye className="h-4 w-4" />
                {isPreviewing ? "Loading…" : "Preview"}
              </Button>
              <Button type="submit" disabled={pending} className="flex-1">
                {pending ? "Sending…" : "Send"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
