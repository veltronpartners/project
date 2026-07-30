import Link from "next/link";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { hasAccess } from "@/lib/permissions";
import { NAV_ITEMS } from "@/lib/nav-items";
import { NAV_TILE_COLORS as TILE_COLORS } from "@/lib/nav-colors";

// Already reachable from the bottom tab bar — showing them again here is
// just repetition, not a shortcut.
const HIDDEN_FROM_GRID = new Set(["/dashboard", "/chat", "/email"]);

export default async function MenuPage() {
  const user = await getCurrentStaffUser();
  const items = NAV_ITEMS.filter(
    (item) => hasAccess(user.role, item.module) && !HIDDEN_FROM_GRID.has(item.href),
  );

  return (
    <div className="pb-4">
      <h1 className="mb-5 font-display text-3xl font-bold tracking-tight text-foreground">Menu</h1>
      <div className="grid grid-cols-3 gap-3">
        {items.map(({ label, href, icon: Icon, color }, index) => (
          <Link
            key={href}
            href={href}
            style={{ animationDelay: `${index * 30}ms` }}
            className="animate-tile-in flex flex-col items-center justify-center gap-2 rounded-2xl bg-card p-4 text-center shadow-sm ring-1 ring-foreground/5 transition-transform active:scale-90"
          >
            <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${TILE_COLORS[color] ?? TILE_COLORS.gold}`}>
              <Icon className="h-6 w-6" strokeWidth={2.25} />
            </div>
            <span className="text-xs font-semibold leading-tight text-foreground">{label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
