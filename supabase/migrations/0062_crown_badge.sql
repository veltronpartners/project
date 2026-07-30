-- 30-day streak milestone (Phase 4 §4.5) permanently marks a crown badge.
alter table staff_profiles
  add column if not exists crown_badge boolean not null default false;
