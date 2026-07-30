import { NextRequest, NextResponse } from "next/server";
import { simpleParser } from "mailparser";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { getMailboxCredentials } from "@/app/(portal)/email/actions";
import { fetchRawMessage } from "@/lib/mail/imap";

export async function GET(request: NextRequest) {
  await getCurrentStaffUser();

  const { searchParams } = new URL(request.url);
  const mailbox = searchParams.get("mailbox");
  const folder = searchParams.get("folder");
  const uid = Number(searchParams.get("uid"));
  const index = Number(searchParams.get("index"));

  if (!mailbox || !folder || !uid || Number.isNaN(index)) {
    return NextResponse.json({ error: "Missing parameters." }, { status: 400 });
  }

  const creds = await getMailboxCredentials(mailbox);
  if (!creds) return NextResponse.json({ error: "Not authorized for this mailbox." }, { status: 403 });

  const raw = await fetchRawMessage(creds, folder, uid);
  if (!raw) return NextResponse.json({ error: "Message not found." }, { status: 404 });

  const parsed = await simpleParser(raw);
  const attachment = parsed.attachments[index];
  if (!attachment) return NextResponse.json({ error: "Attachment not found." }, { status: 404 });

  const filename = attachment.filename ?? "attachment";
  const asciiFallback = filename.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");

  return new NextResponse(new Uint8Array(attachment.content), {
    headers: {
      "Content-Type": attachment.contentType || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Content-Length": String(attachment.size),
    },
  });
}
