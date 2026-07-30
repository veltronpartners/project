import "server-only";
import nodemailer from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import type { MailAccountCredentials } from "./imap";

type OutgoingMessage = {
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  html: string;
  fromName?: string;
  attachments?: { filename: string; content: Buffer }[];
};

/** Builds the same message as a raw RFC822 buffer, so it can be filed into
 * the mailbox's Sent folder via IMAP APPEND after SMTP delivery. */
function buildRawMessage(message: OutgoingMessage, fromAddress: string): Promise<Buffer> {
  const composer = new MailComposer({
    from: message.fromName ? `"${message.fromName}" <${fromAddress}>` : fromAddress,
    to: message.to,
    cc: message.cc || undefined,
    bcc: message.bcc || undefined,
    subject: message.subject,
    html: message.html,
    attachments: message.attachments,
    headers: { "X-Mailer": "Veltron Portal" },
  });
  return new Promise((resolve, reject) => {
    composer.compile().build((err: Error | null, buffer: Buffer) => {
      if (err) reject(err);
      else resolve(buffer);
    });
  });
}

export async function sendMail(
  creds: MailAccountCredentials & { smtpHost: string; smtpPort: number },
  message: OutgoingMessage,
): Promise<{ ok: boolean; error?: string; raw?: Buffer }> {
  try {
    const transport = nodemailer.createTransport({
      host: creds.smtpHost,
      port: creds.smtpPort,
      secure: true,
      auth: { user: creds.email, pass: creds.password },
    });

    await transport.sendMail({
      from: message.fromName ? `"${message.fromName}" <${creds.email}>` : creds.email,
      to: message.to,
      cc: message.cc || undefined,
      bcc: message.bcc || undefined,
      subject: message.subject,
      html: message.html,
      attachments: message.attachments,
      headers: { "X-Mailer": "Veltron Portal" },
    });

    const raw = await buildRawMessage(message, creds.email).catch(() => undefined);
    return { ok: true, raw };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Send failed" };
  }
}
