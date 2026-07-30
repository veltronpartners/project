import { NAV_TILE_COLORS } from "@/lib/nav-colors";

const AVATAR_COLOR_KEYS = Object.keys(NAV_TILE_COLORS);

/** Splits a "Name <email>" (or bare "email") header value into its parts. */
export function parseFromHeader(value: string): { name: string; email: string } {
  const match = value.match(/^(.*?)\s*<([^>]+)>$/);
  if (match) {
    const name = match[1].replace(/^"|"$/g, "").trim();
    return { name: name || match[2], email: match[2] };
  }
  return { name: value, email: value };
}

export function avatarInitial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "?";
}

/** Deterministic color per sender so the same person always gets the same avatar color. */
export function avatarColorClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const key = AVATAR_COLOR_KEYS[hash % AVATAR_COLOR_KEYS.length];
  return NAV_TILE_COLORS[key];
}
