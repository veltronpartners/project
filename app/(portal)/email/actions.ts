"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { decrypt } from "@/lib/encryption";
import { logAudit } from "@/lib/audit";
import {
  setMessageFlag,
  moveMessage as imapMoveMessage,
  appendMessage,
  listFolders,
  type MailAccountCredentials,
} from "@/lib/mail/imap";
import { sendMail } from "@/lib/mail/smtp";
import { getCompanyBranding } from "@/lib/branding";
import {
  buildExternalEmailHtml,
  buildInternalEmailHtml,
  isInternalEmail,
  type TemplateStyle,
} from "@/lib/email/template";

export type FormState = { error?: string } | undefined;

export async function getMailboxCredentials(mailboxEmail: string): Promise<MailAccountCredentials & { smtpHost: string; smtpPort: number } | null> {
  const user = await getCurrentStaffUser();
  const supabase = await createClient();

  const { data: connection } = await supabase
    .from("mailbox_connections")
    .select("*")
    .eq("email_address", mailboxEmail)
    .eq("is_connected", true)
    .maybeSingle();
  if (!connection) return null;

  if (connection.user_id !== user.id) {
    const { data: access } = await supabase
      .from("shared_mailbox_access")
      .select("id")
      .eq("mailbox_email", mailboxEmail)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!access) return null;
  }

  return {
    host: connection.imap_host,
    port: connection.imap_port,
    smtpHost: connection.smtp_host,
    smtpPort: connection.smtp_port,
    email: connection.email_address,
    password: decrypt(connection.encrypted_password),
  };
}

/** All mailboxes the current user can see — their own connections plus any shared access grants. */
export async function getMyMailboxes(): Promise<string[]> {
  const user = await getCurrentStaffUser();
  const supabase = await createClient();

  const { data: ownMailboxes } = await supabase
    .from("mailbox_connections")
    .select("email_address")
    .eq("user_id", user.id)
    .eq("is_connected", true);

  const { data: sharedAccess } = await supabase
    .from("shared_mailbox_access")
    .select("mailbox_email")
    .eq("user_id", user.id);

  return [
    ...new Set([
      ...(ownMailboxes ?? []).map((m) => m.email_address),
      ...(sharedAccess ?? []).map((s) => s.mailbox_email),
    ]),
  ];
}

/** INBOX unread count per mailbox, for the Email nav badge and mailbox switcher. */
export async function getUnreadCounts(): Promise<Record<string, number>> {
  const mailboxes = await getMyMailboxes();
  const entries = await Promise.all(
    mailboxes.map(async (mailbox) => {
      const creds = await getMailboxCredentials(mailbox);
      if (!creds) return [mailbox, 0] as const;
      try {
        const folders = await listFolders(creds);
        const inbox = folders.find((f) => f.path.toUpperCase() === "INBOX");
        return [mailbox, inbox?.unread ?? 0] as const;
      } catch {
        return [mailbox, 0] as const;
      }
    }),
  );
  return Object.fromEntries(entries);
}

export async function sendEmail(_prevState: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentStaffUser();
  const from = (formData.get("from") ?? "").toString();
  const to = (formData.get("to") ?? "").toString();
  const subject = (formData.get("subject") ?? "").toString();
  const body = (formData.get("body") ?? "").toString();
  const cc = (formData.get("cc") ?? "").toString();
  const bcc = (formData.get("bcc") ?? "").toString();

  const bodyHasContent = body.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim().length > 0 || /<img\b/i.test(body);
  if (!from || !to || !subject || !bodyHasContent) {
    return { error: "From, To, Subject, and Body are required." };
  }

  const creds = await getMailboxCredentials(from);
  if (!creds) return { error: "You don't have access to send from that mailbox." };

  const templateStyle = ((formData.get("template_style") ?? "standard").toString()) as TemplateStyle;

  const files = formData.getAll("attachments").filter((f): f is File => f instanceof File && f.size > 0);
  const oversized = files.find((f) => f.size > 25 * 1024 * 1024);
  if (oversized) return { error: `"${oversized.name}" is larger than 25MB.` };

  const attachments = await Promise.all(
    files.map(async (file) => ({
      filename: file.name,
      content: Buffer.from(await file.arrayBuffer()),
    })),
  );

  let htmlBody: string;
  // Internal emails (same company domain) skip the branded footer
  // `body` is always rich-text HTML from the compose editor at this point.
  if (isInternalEmail(to)) {
    htmlBody = buildInternalEmailHtml(body, user.full_name, from, true);
  } else {
    const branding = await getCompanyBranding();
    htmlBody = buildExternalEmailHtml(branding, { body, isHtml: true, senderName: user.full_name, senderEmail: from }, templateStyle);
  }

  const result = await sendMail(creds, {
    to,
    cc: cc || undefined,
    bcc: bcc || undefined,
    subject,
    html: htmlBody,
    fromName: user.full_name,
    attachments: attachments.length > 0 ? attachments : undefined,
  });
  if (!result.ok) return { error: "Send failed: " + result.error };

  if (result.raw) {
    const sentFolder = await resolveFolderPath(creds, ["Sent", "Sent Items", "Sent Messages"]);
    if (sentFolder) await appendMessage(creds, sentFolder, result.raw).catch(() => undefined);
  }

  await logAudit({
    actorId: user.id,
    action: "created",
    resourceType: "email",
    resourceName: subject,
    newValue: { from, to, subject },
  });

  revalidatePath("/email");
  return undefined;
}

export async function toggleStar(mailboxEmail: string, folder: string, uid: number, value: boolean) {
  const creds = await getMailboxCredentials(mailboxEmail);
  if (!creds) return;
  await setMessageFlag(creds, folder, uid, "\\Flagged", value);
  revalidatePath("/email");
}

export async function markAsRead(mailboxEmail: string, folder: string, uid: number) {
  const creds = await getMailboxCredentials(mailboxEmail);
  if (!creds) return;
  await setMessageFlag(creds, folder, uid, "\\Seen", true);
  revalidatePath("/email");
}

/** Mail servers vary in how they nest/name special folders (e.g. "Archive" vs
 * "INBOX.Archive", or "Sent" vs "Sent Items"). Resolve the real path by
 * trying each candidate name instead of assuming. */
async function resolveFolderPath(creds: MailAccountCredentials, name: string | string[]): Promise<string | null> {
  const candidates = (Array.isArray(name) ? name : [name]).map((n) => n.toLowerCase());
  const folders = await listFolders(creds);
  return folders.find((f) => candidates.includes(f.name.toLowerCase()))?.path ?? null;
}

export async function archiveMessage(mailboxEmail: string, folder: string, uid: number) {
  const creds = await getMailboxCredentials(mailboxEmail);
  if (!creds) return;
  const destination = await resolveFolderPath(creds, "Archive");
  if (!destination) return;
  await imapMoveMessage(creds, folder, uid, destination);
  revalidatePath("/email");
}

/** Returns staff email addresses + names for the compose autocomplete. */
export async function getStaffDirectory(): Promise<Array<{ id: string; full_name: string; email: string; avatar_url: string | null; staff_id: string | null }>> {
  await getCurrentStaffUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("users")
    .select("id, full_name, email, avatar_url, staff_id")
    .order("full_name", { ascending: true });
  return (data ?? []) as Array<{ id: string; full_name: string; email: string; avatar_url: string | null; staff_id: string | null }>;
}

/** Render a preview of the branded email without sending it. Returns the HTML string. */
export async function previewEmail(
  body: string,
  templateStyle: TemplateStyle,
): Promise<{ html: string }> {
  await getCurrentStaffUser();
  const branding = await getCompanyBranding();
  const html = buildExternalEmailHtml(branding, { body, isHtml: true }, templateStyle);
  return { html };
}

/** Upload an image inserted into the rich-text email/campaign editor.
 *  Stored in the public "email-assets" bucket so it renders for any recipient. */
export async function uploadEmailImage(formData: FormData): Promise<{ url: string } | { error: string }> {
  const user = await getCurrentStaffUser();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "No file provided." };
  if (file.size > 5 * 1024 * 1024) return { error: "Image must be 5 MB or smaller." };
  if (!file.type.startsWith("image/")) return { error: "Only image files are allowed." };

  const admin = createAdminClient();
  const ext = file.name.split(".").pop() ?? "png";
  const path = `${user.id}/${Date.now()}.${ext}`;
  const { data, error } = await admin.storage
    .from("email-assets")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error || !data) return { error: "Upload failed: " + (error?.message ?? "") };

  const { data: { publicUrl } } = admin.storage.from("email-assets").getPublicUrl(data.path);
  return { url: publicUrl };
}

export async function deleteMessage(mailboxEmail: string, folder: string, uid: number) {
  const user = await getCurrentStaffUser();
  const creds = await getMailboxCredentials(mailboxEmail);
  if (!creds) return;
  const destination = await resolveFolderPath(creds, "Trash");
  if (!destination) return;
  await imapMoveMessage(creds, folder, uid, destination);

  await logAudit({
    actorId: user.id,
    action: "deleted",
    resourceType: "email_message",
    resourceName: `${mailboxEmail} / ${folder} #${uid}`,
  });

  revalidatePath("/email");
}
