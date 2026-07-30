"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Mail, MessageCircle, Grid2x2, UserRound } from "lucide-react";
import { useEmailUnread } from "@/components/email/EmailUnreadProvider";
import { cn } from "@/lib/utils";

export function MobileTabBar() {
  const pathname = usePathname();
  const { total: emailUnread } = useEmailUnread();

  return (
    <nav
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 flex items-stretch justify-around",
        "border-t border-border bg-card/90 backdrop-blur-lg",
        "pb-[env(safe-area-inset-bottom)] lg:hidden",
      )}
    >
      <TabLink href="/dashboard" label="Home" icon={Home} active={pathname === "/dashboard"} />
      <TabLink
        href="/email"
        label="Email"
        icon={Mail}
        active={pathname.startsWith("/email")}
        badgeCount={emailUnread}
      />

      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent("veltron:open-chat"))}
        className="flex flex-1 flex-col items-center justify-center gap-1 py-2.5 text-text-muted transition-colors active:scale-95 active:text-veltron-gold"
        aria-label="Chat"
      >
        <MessageCircle className="h-6 w-6" strokeWidth={2} />
        <span className="text-[11px] font-medium">Chat</span>
      </button>

      <TabLink href="/menu" label="Menu" icon={Grid2x2} active={pathname === "/menu"} />
      <TabLink
        href="/settings/profile"
        label="Profile"
        icon={UserRound}
        active={pathname.startsWith("/settings/profile")}
      />
    </nav>
  );
}

function TabLink({
  href,
  label,
  icon: Icon,
  active,
  badgeCount = 0,
}: {
  href: string;
  label: string;
  icon: typeof Home;
  active: boolean;
  badgeCount?: number;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "relative flex flex-1 flex-col items-center justify-center gap-1 py-2.5 transition-colors active:scale-95",
        active ? "text-veltron-gold" : "text-text-muted",
      )}
    >
      <span className="relative">
        <Icon className="h-6 w-6" strokeWidth={active ? 2.5 : 2} />
        {badgeCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white">
            {badgeCount > 9 ? "9+" : badgeCount}
          </span>
        )}
      </span>
      <span className={cn("text-[11px]", active ? "font-semibold" : "font-medium")}>{label}</span>
    </Link>
  );
}
