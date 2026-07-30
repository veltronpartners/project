import { supabase } from './supabase';

export interface StaffMember {
  id: string;
  fullName: string;
  role: string;
  staffId: string | null;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  shortName: string | null;
  avatarBg: string;
  avatarFg: string;
  xpTotal: number;
  rank: string;
  streakCurrent: number;
  streakBest: number;
  ventureId: string | null;
}

// users is fully readable by any staff member (RLS: is_staff_member()).
// staff_profiles is not — it holds sensitive HR fields, so cross-user reads
// go through the public_staff_profiles() security-definer function, which
// only exposes the mobile app's public profile columns.
export async function fetchStaffMembers(ids?: string[]): Promise<StaffMember[]> {
  let usersQuery = supabase.from('users').select('id, full_name, email, phone, avatar_url, role, staff_id');
  if (ids) usersQuery = usersQuery.in('id', ids);

  const [{ data: userRows, error: userError }, { data: profileRows }] = await Promise.all([
    usersQuery,
    supabase.rpc('public_staff_profiles', { p_user_ids: ids ?? null }),
  ]);

  if (userError || !userRows) return [];

  const profileByUserId = new Map<string, any>((profileRows ?? []).map((p: any) => [p.user_id, p]));

  return userRows.map((u) => {
    const p = profileByUserId.get(u.id);
    return {
      id: u.id,
      fullName: u.full_name,
      role: u.role,
      staffId: u.staff_id,
      email: u.email,
      phone: u.phone,
      avatarUrl: u.avatar_url,
      shortName: p?.short_name ?? null,
      avatarBg: p?.avatar_bg ?? '#34331F',
      avatarFg: p?.avatar_fg ?? '#E3A31D',
      xpTotal: p?.xp_total ?? 0,
      rank: p?.rank ?? 'Recruit',
      streakCurrent: p?.streak_current ?? 0,
      streakBest: p?.streak_best ?? 0,
      ventureId: p?.venture_id ?? null,
    };
  });
}

export async function fetchStaffMember(id: string): Promise<StaffMember | null> {
  const rows = await fetchStaffMembers([id]);
  return rows[0] ?? null;
}
