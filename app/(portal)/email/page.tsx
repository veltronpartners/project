import Link from "next/link";
import { ChevronLeft, FileText, Image as ImageIcon, File as FileIcon, Pencil, Search } from "lucide-react";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { listFolders, listMessages, searchMessages, fetchRawMessage, setMessageFlag } from "@/lib/mail/imap";
import { Input } from "@/components/ui/input";
import { parseMessage } from "@/lib/mail/parser";
import { sanitizeEmailHtml } from "@/lib/mail/sanitize";
import { parseFromHeader, avatarInitial, avatarColorClass } from "@/lib/mail/format";
import { getMailboxCredentials, getMyMailboxes } from "./actions";
import { MailboxSwitcher } from "@/components/email/MailboxSwitcher";
import { FolderList } from "@/components/email/FolderList";
import { MobileFolderChips } from "@/components/email/MobileFolderChips";
import { MobileComposeFab } from "@/components/email/MobileComposeFab";
import { MessageList } from "@/components/email/MessageList";
import { MessageActions } from "@/components/email/MessageActions";
import { ComposeDialog } from "@/components/email/ComposeDialog";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function extractEmailAddress(text: string): string {
  const match = text.match(/<([^>]+)>/);
  return match ? match[1] : text;
}

function iconForContentType(contentType: string) {
  if (contentType.startsWith("image/")) return ImageIcon;
  if (contentType === "application/pdf") return FileText;
  return FileIcon;
}

function quoteBody(message: { from: string; date: string; text: string | null }): string {
  const quoted = (message.text ?? "").split("\n").map((line) => `> ${line}`).join("\n");
  return `\n\nOn ${new Date(message.date).toLocaleString()}, ${message.from} wrote:\n${quoted}`;
}

export default async function EmailPage({
  searchParams,
}: {
  searchParams: Promise<{ mailbox?: string; folder?: string; uid?: string; q?: string }>;
}) {
  await getCurrentStaffUser();
  const mailboxes = await getMyMailboxes();

  if (mailboxes.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="font-heading text-2xl font-semibold">Email</h1>
        <EmptyState message="No mailbox connected yet." />
        <Button asChild>
          <Link href="/settings/email-accounts">Connect your mailbox</Link>
        </Button>
      </div>
    );
  }

  const params = await searchParams;
  const activeMailbox = params.mailbox && mailboxes.includes(params.mailbox) ? params.mailbox : mailboxes[0];
  const creds = await getMailboxCredentials(activeMailbox);

  if (!creds) {
    return (
      <div className="space-y-4">
        <h1 className="font-heading text-2xl font-semibold">Email</h1>
        <EmptyState message="Couldn't access this mailbox. Reconnect it from Settings → Email Accounts." />
      </div>
    );
  }

  let folders: Awaited<ReturnType<typeof listFolders>> = [];
  let folderError: string | null = null;
  try {
    folders = await listFolders(creds);
  } catch (error) {
    folderError = error instanceof Error ? error.message : "Couldn't load folders.";
  }

  const activeFolder = params.folder ?? "INBOX";

  const query = params.q?.trim();
  let messages: Awaited<ReturnType<typeof listMessages>> = [];
  if (!folderError) {
    try {
      messages = query ? await searchMessages(creds, activeFolder, query) : await listMessages(creds, activeFolder);
    } catch (error) {
      folderError = error instanceof Error ? error.message : "Couldn't load messages.";
    }
  }

  const activeUid = params.uid ? Number(params.uid) : null;
  let activeMessage: Awaited<ReturnType<typeof parseMessage>> | null = null;
  if (activeUid) {
    const raw = await fetchRawMessage(creds, activeFolder, activeUid);
    if (raw) activeMessage = await parseMessage(raw);

    const summary = messages.find((m) => m.uid === activeUid);
    if (summary && !summary.seen) {
      await setMessageFlag(creds, activeFolder, activeUid, "\\Seen", true);
      summary.seen = true;
    }
  }

  const listHref = `/email?mailbox=${encodeURIComponent(activeMailbox)}&folder=${encodeURIComponent(activeFolder)}`;
  const senderInfo = activeMessage ? parseFromHeader(activeMessage.from) : null;

  return (
    <div className="flex h-[calc(100vh-7rem)] gap-4 lg:h-[calc(100vh-7rem)]">
      <aside className="hidden w-56 shrink-0 space-y-3 overflow-y-auto lg:block">
        <ComposeDialog
          mailboxes={mailboxes}
          defaultFrom={activeMailbox}
          listenGlobalOpen
          trigger={
            <Button className="w-full justify-start gap-3 rounded-2xl py-6 shadow-md hover:shadow-lg" size="lg">
              <Pencil className="h-5 w-5" />
              Compose
            </Button>
          }
        />
        <MailboxSwitcher mailboxes={mailboxes} active={activeMailbox} />
        <FolderList folders={folders} mailbox={activeMailbox} activeFolder={activeFolder} />
      </aside>

      <section
        className={cn(
          "w-full shrink-0 overflow-y-auto rounded-md border border-border lg:w-80",
          activeMessage && "hidden lg:block",
        )}
      >
        <form method="get" className="relative border-b border-border p-2">
          <input type="hidden" name="mailbox" value={activeMailbox} />
          <input type="hidden" name="folder" value={activeFolder} />
          <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <Input
            name="q"
            placeholder="Search mail…"
            defaultValue={query ?? ""}
            className="h-9 rounded-full border-none bg-muted/50 pl-9 text-sm"
          />
        </form>
        <MobileFolderChips folders={folders} mailbox={activeMailbox} activeFolder={activeFolder} />
        {folderError ? (
          <p className="p-4 text-sm text-danger">{folderError}</p>
        ) : (
          <MessageList messages={messages} mailbox={activeMailbox} folder={activeFolder} activeUid={activeUid} />
        )}
      </section>

      <section
        className={cn(
          "flex-1 overflow-y-auto rounded-md border border-border p-4",
          !activeMessage && "hidden lg:block",
        )}
      >
        {!activeMessage ? (
          <EmptyState message="Select a message to read it." />
        ) : (
          <div className="space-y-4">
            <Link href={listHref} className="inline-flex items-center gap-1 text-xs text-text-muted lg:hidden">
              <ChevronLeft className="h-4 w-4" />
              Back
            </Link>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-semibold">{activeMessage.subject}</h2>
              {activeUid && (
                <MessageActions
                  mailbox={activeMailbox}
                  folder={activeFolder}
                  uid={activeUid}
                  flagged={messages.find((m) => m.uid === activeUid)?.flagged ?? false}
                />
              )}
            </div>
            <div className="flex items-start gap-3">
              {senderInfo && (
                <div
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                    avatarColorClass(senderInfo.name),
                  )}
                >
                  {avatarInitial(senderInfo.name)}
                </div>
              )}
              <div className="min-w-0 text-sm text-text-muted">
                <p className="truncate text-foreground">{activeMessage.from}</p>
                <p className="truncate">To: {activeMessage.to}</p>
                <p>{new Date(activeMessage.date).toLocaleString()}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <ComposeDialog
                mailboxes={mailboxes}
                defaultFrom={activeMailbox}
                title="Reply"
                trigger={<Button variant="outline" size="sm">Reply</Button>}
                prefill={{
                  to: extractEmailAddress(activeMessage.from),
                  subject: activeMessage.subject.toLowerCase().startsWith("re:") ? activeMessage.subject : `Re: ${activeMessage.subject}`,
                  body: quoteBody(activeMessage),
                }}
              />
              <ComposeDialog
                mailboxes={mailboxes}
                defaultFrom={activeMailbox}
                title="Forward"
                trigger={<Button variant="outline" size="sm">Forward</Button>}
                prefill={{
                  subject: activeMessage.subject.toLowerCase().startsWith("fwd:") ? activeMessage.subject : `Fwd: ${activeMessage.subject}`,
                  body: quoteBody(activeMessage),
                }}
              />
            </div>
            {activeMessage.html ? (
              <div
                className="prose prose-sm max-w-none"
                dangerouslySetInnerHTML={{ __html: sanitizeEmailHtml(activeMessage.html) }}
              />
            ) : (
              <p className="whitespace-pre-wrap text-sm">{activeMessage.text}</p>
            )}
            {activeMessage.attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                {activeMessage.attachments.map((a, i) => {
                  const Icon = iconForContentType(a.contentType);
                  return (
                    <a
                      key={i}
                      href={`/api/email/attachment?mailbox=${encodeURIComponent(activeMailbox)}&folder=${encodeURIComponent(activeFolder)}&uid=${activeUid}&index=${i}`}
                      className="flex items-center gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2 text-xs transition-colors hover:bg-muted/40"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-text-muted" />
                      <span className="max-w-[10rem] truncate font-medium">{a.filename}</span>
                      <span className="shrink-0 text-text-muted">{Math.round(a.size / 1024)} KB</span>
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {!activeMessage && <MobileComposeFab />}
    </div>
  );
}
