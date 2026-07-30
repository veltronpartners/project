-- staff_profiles holds sensitive HR fields (remuneration, performance_notes,
-- emergency contacts) alongside the mobile app's public profile fields
-- (rank, avatar colours, streaks). Its RLS rightly restricts full-row reads
-- to director/hr_officer/veltron_lead/self — but the Staff Directory and
-- Staff Profile screens need every staff member's public fields for every
-- other staff member. A SECURITY DEFINER function whitelists exactly the
-- non-sensitive columns, bypassing row restriction without widening it.
create or replace function public_staff_profiles(p_user_ids uuid[] default null)
returns table (
  user_id uuid,
  short_name text,
  avatar_bg text,
  avatar_fg text,
  xp_total integer,
  rank text,
  streak_current integer,
  streak_best integer,
  venture_id uuid
)
language sql
security definer
set search_path = public
stable
as $$
  select user_id, short_name, avatar_bg, avatar_fg, xp_total, rank, streak_current, streak_best, venture_id
  from staff_profiles
  where is_staff_member()
    and (p_user_ids is null or user_id = any(p_user_ids));
$$;

grant execute on function public_staff_profiles(uuid[]) to authenticated;
