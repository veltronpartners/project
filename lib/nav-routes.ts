// Sidebar nav hrefs a notification badge is allowed to land on.
// Mirrors components/layout/Sidebar.tsx's NAV_ITEMS hrefs.
export const NAV_HREFS = [
  "/dashboard",
  "/portfolio",
  "/intake",
  "/decisions",
  "/projects",
  "/contacts",
  "/calendar",
  "/chat",
  "/signatures",
  "/forms",
  "/hr",
  "/recruitment",
  "/finance",
  "/compliance",
  "/documents",
  "/kb",
  "/announcements",
  "/email",
  "/reports",
  "/approvals",
  "/settings",
  "/manual",
];

// First-path-segment cases where a notification's link doesn't literally
// start with its owning nav item's href.
const NAV_HREF_ALIASES: Record<string, string> = {
  "/meetings": "/calendar",
};

/** Derives the sidebar nav href a notification should badge, from its own link target. */
export function hrefForNotificationLink(link: string | null | undefined): string | null {
  if (!link) return null;
  const firstSegment = "/" + link.split("/").filter(Boolean)[0];
  const resolved = NAV_HREF_ALIASES[firstSegment] ?? firstSegment;
  return NAV_HREFS.includes(resolved) ? resolved : null;
}
