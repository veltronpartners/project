import type { LucideIcon } from "lucide-react";
import { NAV_TILE_COLORS } from "@/lib/nav-colors";

export function StatCard({
  label,
  value,
  icon: Icon,
  color = "gold",
}: {
  label: string;
  value: string | number;
  icon?: LucideIcon;
  color?: string;
}) {
  return (
    <div className="group rounded-2xl bg-card p-4 shadow-sm ring-1 ring-foreground/5 transition-all duration-200 lg:rounded-2xl lg:p-5 lg:ring-foreground/10 lg:hover:-translate-y-0.5 lg:hover:shadow-lg lg:hover:ring-veltron-gold/30">
      {Icon && (
        <div
          className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl transition-transform group-hover:scale-110 ${NAV_TILE_COLORS[color] ?? NAV_TILE_COLORS.gold}`}
        >
          <Icon className="h-5 w-5" strokeWidth={2.25} />
        </div>
      )}
      <div className="text-3xl font-bold tracking-tight text-foreground transition-colors lg:text-[2rem] lg:group-hover:text-veltron-gold">
        {value}
      </div>
      <div className="mt-1 text-xs font-medium text-text-muted lg:text-sm">{label}</div>
    </div>
  );
}
