import Link from "next/link";
import { cn } from "@/lib/utils";
import type { FolderInfo } from "@/lib/mail/imap";

export function MobileFolderChips({
  folders,
  mailbox,
  activeFolder,
}: {
  folders: FolderInfo[];
  mailbox: string;
  activeFolder: string;
}) {
  if (folders.length === 0) return null;
  return (
    <div className="flex gap-2 overflow-x-auto px-3 py-2 lg:hidden">
      {folders.map((f) => (
        <Link
          key={f.path}
          href={`/email?mailbox=${encodeURIComponent(mailbox)}&folder=${encodeURIComponent(f.path)}`}
          className={cn(
            "shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
            f.path === activeFolder ? "bg-veltron-gold text-veltron-charcoal" : "bg-muted/50 text-text-muted",
          )}
        >
          {f.name}
          {f.unread > 0 && <span className="ml-1 opacity-70">({f.unread})</span>}
        </Link>
      ))}
    </div>
  );
}
