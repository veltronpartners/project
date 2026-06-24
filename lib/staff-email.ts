import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export const STAFF_EMAIL_DOMAIN = "veltronpartners.com";

function slugifyNamePart(part: string): string {
  return part
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/** Generates a unique @veltronpartners.com address from a full name --
 * first + last token (middle names dropped, matching standard corporate
 * convention), falling back to a numeric suffix on collision. */
export async function generateStaffEmail(fullName: string): Promise<string> {
  const tokens = fullName
    .trim()
    .split(/\s+/)
    .map(slugifyNamePart)
    .filter(Boolean);

  const base = tokens.length <= 1 ? tokens[0] || "staff" : `${tokens[0]}.${tokens[tokens.length - 1]}`;

  const admin = createAdminClient();
  let candidate = `${base}@${STAFF_EMAIL_DOMAIN}`;
  let suffix = 2;
  while (true) {
    const { data: existing } = await admin.from("users").select("id").eq("email", candidate).maybeSingle();
    if (!existing) return candidate;
    candidate = `${base}${suffix}@${STAFF_EMAIL_DOMAIN}`;
    suffix += 1;
  }
}
