-- Self-service password reset links, parallel to staff_onboarding_links but
-- smaller (no banking/ID fields -- just a password). Director-triggered:
-- generates a link, the person clicks it and chooses their own new
-- password, so nothing sensitive ever travels by email.
create table password_reset_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade not null,
  token text unique not null,
  status text not null default 'pending' check (status in ('pending', 'used', 'expired')),
  expires_at timestamptz not null,
  created_by uuid references users(id),
  used_at timestamptz,
  created_at timestamptz default now()
);

alter table password_reset_links enable row level security;

create policy "password reset links read" on password_reset_links
  for select using (is_staff_member());
