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
import { Eye, X, Paperclip, FileText, Image as ImageFileIcon, File as FileIcon, Maximize2, Minimize2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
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

// ─── Staff email autocomplete (multi-recipient) ───────────────────────────────

function parseEmails(value?: string): string[] {
  if (!value) return [];
  return value.split(",").map((s) => s.trim()).filter(Boolean);
}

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
  const [emails, setEmails] = useState<string[]>(() => parseEmails(defaultValue));
  const [inputValue, setInputValue] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = inputValue.length >= 1
    ? directory
        .filter(
          (s) =>
            !emails.includes(s.email) &&
            (s.full_name.toLowerCase().includes(inputValue.toLowerCase()) ||
              s.email.toLowerCase().includes(inputValue.toLowerCase())),
        )
        .slice(0, 8)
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

  function addEmail(raw: string) {
    const value = raw.trim().replace(/,+$/, "");
    if (!value) return;
    setEmails((prev) => (prev.includes(value) ? prev : [...prev, value]));
    setInputValue("");
  }

  function removeEmail(email: string) {
    setEmails((prev) => prev.filter((e) => e !== email));
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === "," || e.key === "Tab") {
      if (inputValue.trim()) {
        e.preventDefault();
        addEmail(inputValue);
      }
    } else if (e.key === "Backspace" && !inputValue && emails.length > 0) {
      setEmails((prev) => prev.slice(0, -1));
    }
  }

  return (
    <div ref={wrapRef} className="relative space-y-1">
      <Label htmlFor={id}>{label}{required && " *"}</Label>
      <input type="hidden" name={name} value={emails.join(",")} />
      <div
        className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-input bg-background px-2 py-1.5 focus-within:ring-2 focus-within:ring-ring/40"
        onClick={() => inputRef.current?.focus()}
      >
        {emails.map((email) => (
          <span key={email} className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs">
            <span className="max-w-[14rem] truncate">{email}</span>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); removeEmail(email); }}
              className="rounded-full p-0.5 hover:bg-muted-foreground/20"
              aria-label={`Remove ${email}`}
            >
              <X className="h-2.5 w-2.5" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={id}
          type="email"
          autoComplete="off"
          className="min-w-[120px] flex-1 border-0 bg-transparent text-sm outline-none placeholder:text-text-muted"
          placeholder={emails.length === 0 ? "name@example.com" : "Add another…"}
          value={inputValue}
          onChange={(e) => { setInputValue(e.target.value); setShowSuggestions(true); }}
          onKeyDown={handleKeyDown}
          onBlur={() => { if (inputValue.trim()) addEmail(inputValue); }}
          onFocus={() => setShowSuggestions(true)}
        />
      </div>
      {showSuggestions && filtered.length > 0 && (
        <div className="absolute z-50 mt-0.5 w-full rounded-md border border-border bg-card shadow-lg">
          {filtered.map((s) => (
            <button
              key={s.id}
              type="button"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted/60"
              onMouseDown={(e) => {
                e.preventDefault();
                addEmail(s.email);
                setShowSuggestions(false);
                inputRef.current?.focus();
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
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[90vh] max-h-[90vh] w-[90vw] max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
      >
        <DialogHeader className="flex-row items-center justify-between gap-2 border-b border-border px-4 py-3">
          <DialogTitle>Email preview</DialogTitle>
          <Button type="button" variant="outline" size="sm" onClick={onClose} className="gap-1.5">
            <X className="h-4 w-4" />
            Close
          </Button>
        </DialogHeader>
        <iframe
          srcDoc={html}
          className="w-full min-h-0 flex-1 border-0"
          style={{ WebkitOverflowScrolling: "touch" }}
          title="Email preview"
          sandbox="allow-same-origin"
        />
      </DialogContent>
    </Dialog>
  );
}

// ─── Main dialog ──────────────────────────────────────────────────────────────

// ─── Local draft autosave (survives accidental close / interruption) ─────────

const DRAFT_KEY = "veltron:compose-draft";

type Draft = { to?: string; cc?: string; bcc?: string; subject?: string; body?: string; template_style?: string };

function readDraft(): Draft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

function writeDraft(draft: Draft) {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // storage unavailable — draft autosave is a convenience, not critical
  }
}

function clearDraft() {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}

export function ComposeDialog({
  mailboxes,
  defaultFrom,
  prefill,
  trigger,
  title = "New message",
  listenGlobalOpen = false,
}: {
  mailboxes: string[];
  defaultFrom: string;
  prefill?: { to?: string; cc?: string; bcc?: string; subject?: string; body?: string };
  trigger?: React.ReactNode;
  title?: string;
  /** Also open this dialog when a "veltron:open-compose" event fires — used to
   * wire the mobile FAB (rendered outside the aside) to the main compose instance. */
  listenGlobalOpen?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [state, formAction, pending] = useActionState<FormState, FormData>(sendEmail, undefined);
  const [templateStyle, setTemplateStyle] = useState<TemplateStyle>("standard");
  const [directory, setDirectory] = useState<StaffEntry[]>([]);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [isPreviewing, startPreview] = useTransition();
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [effectivePrefill, setEffectivePrefill] = useState(prefill);
  const formRef = useRef<HTMLFormElement>(null);
  const lastHandledStateRef = useRef<FormState>(undefined);

  // Load staff directory on open
  useEffect(() => {
    if (!open || directory.length > 0) return;
    getStaffDirectory().then(setDirectory);
  }, [open, directory.length]);

  // Close and reset on successful send. `state` is compared by reference so
  // reopening the dialog after a past send (state unchanged, just stale)
  // doesn't re-trigger the close/toast — only a genuinely new send does.
  useEffect(() => {
    if (state === undefined || pending || state === lastHandledStateRef.current) return;
    lastHandledStateRef.current = state;
    if (!state.error && open) {
      setOpen(false);
      setExpanded(false);
      setAttachedFiles([]);
      formRef.current?.reset();
      clearDraft();
      toast.success("Email sent");
    }
  }, [state, pending, open]);

  // Autosave a draft every couple seconds while open, so an interrupted
  // compose (accidental tab close, crash, etc.) is never lost.
  useEffect(() => {
    if (!open) return;
    const interval = setInterval(() => {
      const form = formRef.current;
      if (!form || pending) return;
      const fd = new FormData(form);
      const to = (fd.get("to") ?? "").toString();
      const subject = (fd.get("subject") ?? "").toString();
      const body = (fd.get("body") ?? "").toString();
      const hasText = body.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim().length > 0;
      if (!to && !subject && !hasText) return;
      writeDraft({
        to,
        cc: (fd.get("cc") ?? "").toString(),
        bcc: (fd.get("bcc") ?? "").toString(),
        subject,
        body,
        template_style: (fd.get("template_style") ?? "standard").toString(),
      });
    }, 2000);
    return () => clearInterval(interval);
  }, [open, pending]);

  function handlePreview() {
    const bodyInput = formRef.current?.elements.namedItem("body") as HTMLInputElement | null;
    const body = bodyInput?.value ?? "";
    startPreview(async () => {
      const { html } = await previewEmail(body, templateStyle);
      setPreviewHtml(html);
    });
  }

  function openWithDraft() {
    if (!prefill) {
      const draft = readDraft();
      if (draft) {
        setEffectivePrefill(draft);
        if (draft.template_style) setTemplateStyle(draft.template_style as TemplateStyle);
      } else {
        setEffectivePrefill(prefill);
      }
    } else {
      setEffectivePrefill(prefill);
    }
    setOpen(true);
  }

  // Lets the mobile compose FAB (rendered outside the aside, so it can't hold
  // a DialogTrigger for this instance) open the same dialog.
  useEffect(() => {
    if (!listenGlobalOpen) return;
    function handler() {
      openWithDraft();
    }
    window.addEventListener("veltron:open-compose", handler);
    return () => window.removeEventListener("veltron:open-compose", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listenGlobalOpen]);

  return (
    <>
      {previewHtml && <PreviewModal html={previewHtml} onClose={() => setPreviewHtml(null)} />}
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (next) openWithDraft();
          else setOpen(false);
        }}
      >
        <DialogTrigger asChild>{trigger ?? <Button>Compose</Button>}</DialogTrigger>
        <DialogContent
          showCloseButton={false}
          onInteractOutside={(e) => e.preventDefault()}
          overlayClassName={expanded ? undefined : "bg-transparent pointer-events-none"}
          className={cn(
            "flex h-[100dvh] max-h-[100dvh] flex-col gap-0 p-0",
            "max-w-full rounded-none",
            // Desktop: a Gmail-style floating panel anchored bottom-right —
            // non-blocking (see overlayClassName above) so the inbox behind it
            // stays clickable, matching Gmail's non-modal compose behavior.
            "sm:fixed sm:inset-auto sm:top-auto sm:left-auto sm:right-6 sm:bottom-0 sm:h-auto sm:max-h-[calc(100vh-3rem)] sm:w-[440px] sm:max-w-[440px] sm:translate-x-0 sm:translate-y-0 sm:rounded-t-xl sm:rounded-b-none sm:shadow-2xl",
            // Expanded: a real centered modal, like Gmail's maximized compose.
            expanded &&
              "sm:inset-auto sm:top-1/2 sm:left-1/2 sm:right-auto sm:bottom-auto sm:h-[80vh] sm:max-h-[80vh] sm:w-[760px] sm:max-w-[760px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl",
          )}
        >
          <DialogHeader className="flex-row items-center justify-between gap-2 border-b border-border px-4 py-3">
            <DialogTitle>{title}</DialogTitle>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="hidden rounded p-1.5 text-text-muted hover:bg-muted/60 sm:block"
                aria-label={expanded ? "Collapse" : "Expand"}
                title={expanded ? "Collapse" : "Expand"}
              >
                {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded p-1.5 text-text-muted hover:bg-muted/60"
                aria-label="Close"
                title="Close — your draft is saved automatically"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </DialogHeader>
          <form ref={formRef} action={formAction} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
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

              <EmailAutocomplete id="to" name="to" label="To" required defaultValue={effectivePrefill?.to} directory={directory} />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <EmailAutocomplete id="cc" name="cc" label="Cc" defaultValue={effectivePrefill?.cc} directory={directory} />
                <EmailAutocomplete id="bcc" name="bcc" label="Bcc" defaultValue={effectivePrefill?.bcc} directory={directory} />
              </div>

              <div className="space-y-1">
                <Label htmlFor="subject">Subject *</Label>
                <Input id="subject" name="subject" required defaultValue={effectivePrefill?.subject ?? ""} />
              </div>

              <div className="space-y-1">
                <Label>Message *</Label>
                <RichTextEditor name="body" defaultValue={effectivePrefill?.body ?? ""} placeholder="Write your message…" expanded={expanded} />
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
            </div>

            <div className="flex shrink-0 gap-2 border-t border-border bg-muted/30 px-4 py-3">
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
