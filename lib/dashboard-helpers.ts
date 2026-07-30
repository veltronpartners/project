import type { createClient } from "@/lib/supabase/server";

export async function safe<T>(promise: PromiseLike<{ data: T | null }>, fallback: T): Promise<T> {
  try {
    const { data } = await promise;
    return data ?? fallback;
  } catch {
    return fallback;
  }
}

export async function resolveActorNames(
  supabase: Awaited<ReturnType<typeof createClient>>,
  actorIds: string[],
): Promise<Map<string, string>> {
  if (actorIds.length === 0) return new Map();
  const [{ data: staff }, { data: partners }] = await Promise.all([
    supabase.from("users").select("id, full_name").in("id", actorIds),
    supabase.from("partner_contacts").select("id, full_name").in("id", actorIds),
  ]);
  return new Map(
    [...(staff ?? []), ...(partners ?? [])].map((a) => [a.id as string, a.full_name as string]),
  );
}

export type DashboardAnnouncement = {
  id: string;
  title: string;
  body: string;
  priority: "urgent" | "normal" | "info";
};
