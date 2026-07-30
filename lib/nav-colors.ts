// Full literal class strings so Tailwind's static scanner can see them —
// dynamically built class names (e.g. `bg-${color}-500/15`) won't be
// detected and would silently produce unstyled tiles. Shared between the
// mobile app-drawer grid and the desktop sidebar so both use the same colors.
export const NAV_TILE_COLORS: Record<string, string> = {
  gold: "bg-veltron-gold-muted text-veltron-charcoal",
  violet: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
  sky: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  amber: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  indigo: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
  teal: "bg-teal-500/15 text-teal-600 dark:text-teal-400",
  orange: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
  rose: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  cyan: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
  blue: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  emerald: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  green: "bg-green-500/15 text-green-600 dark:text-green-400",
  red: "bg-red-500/15 text-red-600 dark:text-red-400",
  purple: "bg-purple-500/15 text-purple-600 dark:text-purple-400",
  yellow: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400",
  pink: "bg-pink-500/15 text-pink-600 dark:text-pink-400",
  fuchsia: "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400",
  lime: "bg-lime-500/15 text-lime-600 dark:text-lime-400",
  slate: "bg-slate-500/15 text-slate-600 dark:text-slate-400",
  stone: "bg-stone-500/15 text-stone-600 dark:text-stone-400",
};
