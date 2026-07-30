-- Ensure every real (auth-capable) staff account has a staff_profiles row
-- with sensible mobile-app defaults. staff_profiles has no full_name /
-- staff_id / role / email_address columns — those already live correctly
-- on users and must not be touched here.
insert into staff_profiles (user_id, xp_total, rank, streak_current, streak_best, font_size_pref, dark_mode, short_name)
select u.id, 0, 'Recruit', 0, 0, 'md', false, split_part(u.full_name, ' ', 1)
from users u
where exists (select 1 from auth.users au where au.id = u.id)
on conflict (user_id) do nothing;

-- Backfill short_name for rows that already existed before this migration
-- (the insert above only sets it for newly-created rows).
update staff_profiles sp
set short_name = split_part(u.full_name, ' ', 1)
from users u
where u.id = sp.user_id and sp.short_name is null;

-- Richer showcase defaults for Micheal's own testing account.
update staff_profiles
set xp_total = 1240,
    rank = 'Executive',
    streak_current = 12,
    streak_best = 12
where user_id = (select id from users where email = 'micheal.onaolapo@veltronpartners.com');
