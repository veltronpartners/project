"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { decrypt } from "@/lib/encryption";
import { logAudit } from "@/lib/audit";
import { setMessageFlag, moveMessage as imapMoveMessage, listFolders, type MailAccountCredentials } from "@/lib/mail/imap";
import { sendMail } from "@/lib/mail/smtp";
import { getCompanyBranding } from "@/lib/branding";
import { buildBrandedEmailHtml } from "@/lib/email/template";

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

export async function sendEmail(_prevState: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentStaffUser();
  const from = (formData.get("from") ?? "").toString();
  const to = (formData.get("to") ?? "").toString();
  const subject = (formData.get("subject") ?? "").toString();
  const body = (formData.get("body") ?? "").toString();
  const cc = (formData.get("cc") ?? "").toString();
  const bcc = (formData.get("bcc") ?? "").toString();

  if (!from || !to || !subject || !body) {
    return { error: "From, To, Subject, and Body are required." };
  }

  const creds = await getMailboxCredentials(from);
  if (!creds) return { error: "You don't have access to send from that mailbox." };

  const useBrandedTemplate = formData.get("use_branded_template") === "1";

  const files = formData.getAll("attachments").filter((f): f is File => f instanceof File && f.size > 0);
  const attachments = await Promise.all(
    files.map(async (file) => ({
      filename: file.name,
      content: Buffer.from(await file.arrayBuffer()),
    })),
  );

  let htmlBody: string;
  if (useBrandedTemplate) {
    const branding = await getCompanyBranding();
    htmlBody = buildBrandedEmailHtml(branding, { body });
  } else {
    const signature = `<p>${user.full_name}<br/>Veltron Partners Limited<br/>${from}</p>`;
    htmlBody = `<div>${body.replace(/\n/g, "<br/>")}</div><hr/>${signature}`;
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

/** Mail servers vary in how they nest special folders (e.g. "Archive" vs
 * "INBOX.Archive"). Resolve the real path by name instead of assuming. */
async function resolveFolderPath(creds: MailAccountCredentials, name: string): Promise<string | null> {
  const folders = await listFolders(creds);
  return folders.find((f) => f.name.toLowerCase() === name.toLowerCase())?.path ?? null;
}

export async function archiveMessage(mailboxEmail: string, folder: string, uid: number) {
  const creds = await getMailboxCredentials(mailboxEmail);
  if (!creds) return;
  const destination = await resolveFolderPath(creds, "Archive");
  if (!destination) return;
  await imapMoveMessage(creds, folder, uid, destination);
  revalidatePath("/email");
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
