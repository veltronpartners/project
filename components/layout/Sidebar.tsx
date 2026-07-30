"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { Role } from "@/types";
import { hasAccess } from "@/lib/permissions";
import { NAV_ITEMS, NAV_GROUPS, UNGROUPED_NAV_HREFS } from "@/lib/nav-items";
import { NAV_TILE_COLORS } from "@/lib/nav-colors";
import { VeltronMark } from "@/components/shared/VeltronLogo";
import { useNotifications } from "@/components/shared/NotificationsProvider";
import { useEmailUnread } from "@/components/email/EmailUnreadProvider";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "veltron-sidebar-collapsed";

type NavItem = (typeof NAV_ITEMS)[number];

export function Sidebar({ role }: { role: Role }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { navBadges } = useNotifications();
  const { total: emailUnread } = useEmailUnread();
  const badges = emailUnread > 0 ? { ...navBadges, "/email": emailUnread } : navBadges;
  const pathname = usePathname();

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
  const itemByHref = new Map(items.map((item) => [item.href, item]));

  const ungrouped = UNGROUPED_NAV_HREFS.map((href) => itemByHref.get(href)).filter((i): i is NavItem => Boolean(i));
  const groups = NAV_GROUPS.map((g) => ({
    label: g.label,
    items: g.hrefs.map((href) => itemByHref.get(href)).filter((i): i is NavItem => Boolean(i)),
  })).filter((g) => g.items.length > 0);

  // The group containing the current page starts open; the rest stay
  // collapsed until clicked — that's the whole point of grouping them.
  const activeGroupLabel = useMemo(
    () => groups.find((g) => g.items.some((i) => pathname === i.href || pathname.startsWith(i.href + "/")))?.label,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pathname],
  );
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (activeGroupLabel) setOpenGroups((prev) => new Set(prev).add(activeGroupLabel));
  }, [activeGroupLabel]);

  function toggleGroup(label: string) {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-screen flex-col bg-sidebar text-sidebar-foreground transition-all duration-200 lg:flex",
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
        {ungrouped.map((item) => (
          <NavItemLink key={item.href} item={item} badgeCount={badges[item.href] ?? 0} collapsed={collapsed} active={pathname === item.href} />
        ))}

        {groups.length > 0 && (
          <div className={cn("my-2 border-t border-sidebar-border", collapsed && "mx-1")} />
        )}

        {collapsed
          ? groups.flatMap((g) => g.items).map((item) => (
              <NavItemLink key={item.href} item={item} badgeCount={badges[item.href] ?? 0} collapsed active={pathname === item.href} />
            ))
          : groups.map((group) => {
              const open = openGroups.has(group.label);
              const groupBadgeTotal = group.items.reduce((sum, i) => sum + (badges[i.href] ?? 0), 0);
              return (
                <div key={group.label}>
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.label)}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  >
                    <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 transition-transform duration-200", !open && "-rotate-90")} />
                    <span className="flex-1">{group.label}</span>
                    {!open && groupBadgeTotal > 0 && (
                      <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white">
                        {groupBadgeTotal > 9 ? "9+" : groupBadgeTotal}
                      </span>
                    )}
                  </button>
                  <div
                    className={cn(
                      "grid overflow-hidden transition-all duration-200 ease-out",
                      open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                    )}
                  >
                    <div className="min-h-0 space-y-1 pl-1 pt-0.5">
                      {group.items.map((item) => (
                        <NavItemLink key={item.href} item={item} badgeCount={badges[item.href] ?? 0} collapsed={false} active={pathname === item.href} />
                      ))}
                    </div>
                  </div>
                </div>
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

function NavItemLink({
  item,
  badgeCount,
  collapsed,
  active,
}: {
  item: NavItem;
  badgeCount: number;
  collapsed: boolean;
  active: boolean;
}) {
  const { label, href, icon: Icon, color } = item;
  const isChat = href === "/chat";
  const iconBadge = (
    <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-105", NAV_TILE_COLORS[color] ?? NAV_TILE_COLORS.gold)}>
      <Icon className="h-4 w-4" />
    </span>
  );

  const content = collapsed ? (
    <div className="relative">
      {iconBadge}
      {badgeCount > 0 && (
        <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-danger text-[9px] font-bold text-white">
          {badgeCount > 9 ? "9+" : badgeCount}
        </span>
      )}
    </div>
  ) : (
    <>
      {iconBadge}
      <span className="flex-1 truncate">{label}</span>
      {badgeCount > 0 && (
        <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
          {badgeCount > 99 ? "99+" : badgeCount}
        </span>
      )}
    </>
  );

  const className = cn(
    "group relative flex items-center rounded-md text-sm font-medium text-sidebar-foreground/90 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
    collapsed ? "justify-center px-3 py-2" : "gap-3 px-3 py-2",
    active && !collapsed && "bg-sidebar-accent text-sidebar-accent-foreground",
  );

  const inner = isChat ? (
    <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("veltron:open-chat"))} className={cn("w-full text-left", className)}>
      {content}
    </button>
  ) : (
    <Link href={href} className={className}>
      {content}
    </Link>
  );

  if (!collapsed) return inner;

  return (
    <Tooltip delayDuration={200}>
      <TooltipTrigger asChild>{inner}</TooltipTrigger>
      <TooltipContent side="right">
        {label}
        {badgeCount > 0 ? ` (${badgeCount})` : ""}
      </TooltipContent>
    </Tooltip>
  );
}
