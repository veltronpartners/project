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
  MessageCircle,
  ClipboardEdit,
  HelpCircle,
  UserPlus,
  Percent,
} from "lucide-react";
import type { Module } from "@/lib/permissions";

// `color` picks a tile background/icon tone for the mobile app-drawer grid
// (see MENU_TILE_COLORS in app/(portal)/menu/page.tsx) — purely cosmetic,
// unrelated to the desktop sidebar which renders these same items as a plain list.
export const NAV_ITEMS: { label: string; href: string; icon: typeof LayoutDashboard; module: Module; color: string }[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, module: "dashboard", color: "gold" },
  { label: "Portfolio", href: "/portfolio", icon: Briefcase, module: "portfolio", color: "violet" },
  { label: "Engagement Intake", href: "/intake", icon: ClipboardList, module: "intake", color: "sky" },
  { label: "Decision Log", href: "/decisions", icon: ScrollText, module: "decisions", color: "amber" },
  { label: "Projects", href: "/projects", icon: FolderKanban, module: "projects", color: "indigo" },
  { label: "Contacts", href: "/contacts", icon: Users, module: "contacts", color: "teal" },
  { label: "Calendar & Meetings", href: "/calendar", icon: CalendarDays, module: "calendar", color: "orange" },
  { label: "Chat", href: "/chat", icon: MessageCircle, module: "dashboard", color: "gold" },
  { label: "Signatures & Contracts", href: "/signatures", icon: PenSquare, module: "compliance", color: "rose" },
  { label: "Forms", href: "/forms", icon: ClipboardEdit, module: "forms", color: "cyan" },
  { label: "HR", href: "/hr", icon: UserCog, module: "hr", color: "blue" },
  { label: "Recruitment", href: "/recruitment", icon: UserPlus, module: "recruitment", color: "emerald" },
  { label: "Finance", href: "/finance", icon: Wallet, module: "finance", color: "green" },
  { label: "Compliance", href: "/compliance", icon: ShieldCheck, module: "compliance", color: "red" },
  { label: "Commissions", href: "/commissions", icon: Percent, module: "commissions", color: "amber" },
  { label: "Document Vault", href: "/documents", icon: FolderLock, module: "documents", color: "purple" },
  { label: "Knowledge Base", href: "/kb", icon: BookOpen, module: "kb", color: "yellow" },
  { label: "Announcements", href: "/announcements", icon: Megaphone, module: "announcements", color: "pink" },
  { label: "Email", href: "/email", icon: Mail, module: "dashboard", color: "gold" },
  { label: "Reports", href: "/reports", icon: BarChart3, module: "reports", color: "fuchsia" },
  { label: "Approvals", href: "/approvals", icon: CheckSquare, module: "admin", color: "lime" },
  { label: "Settings", href: "/settings", icon: Settings, module: "admin", color: "slate" },
  { label: "Manual", href: "/manual", icon: HelpCircle, module: "dashboard", color: "stone" },
];

// Everyday cross-role items stay visible outside any group. Everything else
// is grouped and collapsed by default — the sidebar was a 20-item wall of
// text before this; now you see a category, not every item in it, until you
// open it.
export const UNGROUPED_NAV_HREFS = ["/dashboard", "/chat", "/email"];

export const NAV_GROUPS: { label: string; hrefs: string[] }[] = [
  { label: "Deal Flow", hrefs: ["/portfolio", "/intake", "/decisions", "/projects"] },
  { label: "People", hrefs: ["/hr", "/recruitment"] },
  { label: "Money & Risk", hrefs: ["/finance", "/compliance", "/commissions"] },
  { label: "Comms & Contacts", hrefs: ["/contacts", "/calendar", "/signatures", "/forms", "/announcements"] },
  { label: "Knowledge", hrefs: ["/documents", "/kb", "/manual"] },
  { label: "Admin", hrefs: ["/reports", "/approvals", "/settings"] },
];
