"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Briefcase,
  ClipboardList,
  ScrollText,
  FolderKanban,
  Users,
  CalendarDays,
  PenSquare,
  UserCog,
  Wallet,
  ShieldCheck,
  FolderLock,
  BookOpen,
  Megaphone,
  Mail,
  BarChart3,
  CheckSquare,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  MessageCircle,
  ClipboardEdit,
  Menu,
  HelpCircle,
  UserPlus,
} from "lucide-react";
import type { Role } from "@/types";
import { hasAccess, type Module } from "@/lib/permissions";
import { VeltronMark } from "@/components/shared/VeltronLogo";
import { useNotifications } from "@/components/shared/NotificationsProvider";
import { useEmailUnread } from "@/components/email/EmailUnreadProvider";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const NAV_ITEMS: { label: string; href: string; icon: typeof LayoutDashboard; module: Module }[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, module: "dashboard" },
  { label: "Portfolio", href: "/portfolio", icon: Briefcase, module: "portfolio" },
  { label: "Engagement Intake", href: "/intake", icon: ClipboardList, module: "intake" },
  { label: "Decision Log", href: "/decisions", icon: ScrollText, module: "decisions" },
  { label: "Projects", href: "/projects", icon: FolderKanban, module: "projects" },
  { label: "Contacts", href: "/contacts", icon: Users, module: "contacts" },
  { label: "Calendar & Meetings", href: "/calendar", icon: CalendarDays, module: "calendar" },
  { label: "Chat", href: "/chat", icon: MessageCircle, module: "dashboard" },
  { label: "Signatures & Contracts", href: "/signatures", icon: PenSquare, module: "compliance" },
  { label: "Forms", href: "/forms", icon: ClipboardEdit, module: "forms" },
  { label: "HR", href: "/hr", icon: UserCog, module: "hr" },
  { label: "Recruitment", href: "/recruitment", icon: UserPlus, module: "recruitment" },
  { label: "Finance", href: "/finance", icon: Wallet, module: "finance" },
  { label: "Compliance", href: "/compliance", icon: ShieldCheck, module: "compliance" },
  { label: "Document Vault", href: "/documents", icon: FolderLock, module: "documents" },
  { label: "Knowledge Base", href: "/kb", icon: BookOpen, module: "kb" },
  { label: "Announcements", href: "/announcements", icon: Megaphone, module: "announcements" },
  { label: "Email", href: "/email", icon: Mail, module: "dashboard" },
  { label: "Reports", href: "/reports", icon: BarChart3, module: "reports" },
  { label: "Approvals", href: "/approvals", icon: CheckSquare, module: "admin" },
  { label: "Settings", href: "/settings", icon: Settings, module: "admin" },
  { label: "Manual", href: "/manual", icon: HelpCircle, module: "dashboard" },
];

const STORAGE_KEY = "veltron-sidebar-collapsed";

export function Sidebar({ role }: { role: Role }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { navBadges } = useNotifications();
  const { total: emailUnread } = useEmailUnread();
  const badges = emailUnread > 0 ? { ...navBadges, "/email": emailUnread } : navBadges;

  useEffect(() => {
    setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
    setMounted(true);
  }, []);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
  }

  const items = NAV_ITEMS.filter((item) => hasAccess(role, item.module));

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-screen flex-col bg-sidebar text-sidebar-foreground transition-all duration-200 md:flex",
        collapsed ? "w-16" : "w-[260px]",
        !mounted && "duration-0",
      )}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-5">
        <div className="flex items-center gap-2 overflow-hidden">
          <VeltronMark className="h-7 w-8 shrink-0" />
          {!collapsed && <span className="font-display text-lg font-bold">Veltron</span>}
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {items.map(({ label, href, icon: Icon }) => {
          const badgeCount = badges[href] ?? 0;
          const isChat = href === "/chat";
          return collapsed ? (
            <Tooltip key={href} delayDuration={200}>
              <TooltipTrigger asChild>
                {isChat ? (
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new CustomEvent("veltron:open-chat"))}
                    className="relative flex w-full items-center justify-center rounded-md px-3 py-2 text-sidebar-foreground/90 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  >
                    <Icon className="h-4 w-4" />
                    {badgeCount > 0 && (
                      <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-danger text-[9px] font-bold text-white">
                        {badgeCount > 9 ? "9+" : badgeCount}
                      </span>
                    )}
                  </button>
                ) : (
                  <Link
                    href={href}
                    className="relative flex items-center justify-center rounded-md px-3 py-2 text-sidebar-foreground/90 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  >
                    <Icon className="h-4 w-4" />
                    {badgeCount > 0 && (
                      <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-danger text-[9px] font-bold text-white">
                        {badgeCount > 9 ? "9+" : badgeCount}
                      </span>
                    )}
                  </Link>
                )}
              </TooltipTrigger>
              <TooltipContent side="right">{label}{badgeCount > 0 ? ` (${badgeCount})` : ""}</TooltipContent>
            </Tooltip>
          ) : isChat ? (
            <button
              key={href}
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("veltron:open-chat"))}
              className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-sidebar-foreground/90 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex-1">{label}</span>
              {badgeCount > 0 && (
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                  {badgeCount > 99 ? "99+" : badgeCount}
                </span>
              )}
            </button>
          ) : (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/90 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex-1">{label}</span>
              {badgeCount > 0 && (
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                  {badgeCount > 99 ? "99+" : badgeCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="w-full text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </Button>
      </div>
    </aside>
  );
}

export function MobileNav({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  const { navBadges } = useNotifications();
  const { total: emailUnread } = useEmailUnread();
  const badges = emailUnread > 0 ? { ...navBadges, "/email": emailUnread } : navBadges;
  const items = NAV_ITEMS.filter((item) => hasAccess(role, item.module));

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open navigation">
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-[260px] bg-sidebar p-0 text-sidebar-foreground">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2 text-left">
            <VeltronMark className="h-7 w-8 shrink-0" />
            <span className="font-display text-lg font-bold">Veltron</span>
          </SheetTitle>
        </SheetHeader>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
          {items.map(({ label, href, icon: Icon }) => {
            const badgeCount = badges[href] ?? 0;
            if (href === "/chat") {
              return (
                <button
                  key={href}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    window.dispatchEvent(new CustomEvent("veltron:open-chat"));
                  }}
                  className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-sidebar-foreground/90 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1">{label}</span>
                  {badgeCount > 0 && (
                    <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                      {badgeCount > 99 ? "99+" : badgeCount}
                    </span>
                  )}
                </button>
              );
            }
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/90 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{label}</span>
                {badgeCount > 0 && (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                    {badgeCount > 99 ? "99+" : badgeCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
