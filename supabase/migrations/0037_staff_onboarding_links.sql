-- Staff onboarding links: gate portal access behind a self-service form.
-- New staff accounts get an emailed link instead of a director-typed
-- password; the account stays locked until they complete the form
-- themselves (and choose their own password as the last step).
create table staff_onboarding_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade not null,
  token text unique not null,
  status text not null default 'pending' check (status in ('pending', 'submitted', 'expired')),
  expires_at timestamptz not null,
  created_by uuid references users(id),
  submitted_at timestamptz,
  created_at timestamptz default now()
);

alter table staff_onboarding_links enable row level security;

create policy "staff onboarding links read" on staff_onboarding_links
  for select using (is_staff_member());

-- Backfill: every CURRENT user is grandfathered in as already-onboarded,
-- so this gate only ever applies to accounts created after this ships.
-- Without this, every existing staff member would be locked out of their
-- own portal the moment the gate in getCurrentStaffUser() goes live.
insert into staff_profiles (user_id, onboarding_complete)
select id, true from users
where id not in (select user_id from staff_profiles)
on conflict (user_id) do nothing;

update staff_profiles set onboarding_complete = true;
