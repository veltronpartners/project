-- Phase 5 §5.5 — unlockable accent theme, rank-gated.
alter table staff_profiles
  add column if not exists theme text not null default 'gold'
  check (theme in ('gold', 'teal', 'purple', 'red'));
