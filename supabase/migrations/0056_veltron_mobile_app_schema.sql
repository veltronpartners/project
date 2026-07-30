-- Veltron Staff Mobile App (Phase 1 foundation) — extends the existing shared
-- schema rather than duplicating it. See veltron-app/ and Veltron_App_Spec.docx §4/§15.
--
-- users + staff_profiles already model staff identity (staff_profiles.user_id
-- references users(id), which is itself the Supabase Auth uid — see
-- lib/auth/actions.ts). announcements and chat_messages already exist for
-- CEO broadcasts and chat, so this migration does not recreate them; the
-- mobile app reads/writes those directly. Only genuinely new concepts —
-- ventures, XP, attendance, royalties — get new tables.

-- Mobile-only fields on the existing staff profile
alter table staff_profiles
  add column if not exists xp_total integer default 0,
  add column if not exists rank text default 'Recruit',
  add column if not exists streak_current integer default 0,
  add column if not exists streak_best integer default 0,
  add column if not exists last_clock_in timestamptz,
  add column if not exists font_size_pref text default 'md' check (font_size_pref in ('sm','md','lg','xl')),
  add column if not exists dark_mode boolean default false,
  add column if not exists push_token text,
  add column if not exists avatar_bg text default '#34331F',
  add column if not exists avatar_fg text default '#E3A31D',
  add column if not exists short_name text;

-- Note: the mobile app uses the existing users.staff_id column (VEL-001
-- format) wherever the spec refers to "vlt_id" — no separate column needed.

-- ventures (Veltron's own internal ventures, e.g. PathWave — distinct from
-- portfolio_companies, which are external client companies)
create table ventures (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique,
  lead_id uuid references users(id),
  status text default 'active' check (status in ('active','pre-launch','paused')),
  created_at timestamptz default now()
);

alter table staff_profiles
  add column if not exists venture_id uuid references ventures(id);

-- xp_events
create table xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id),
  event_type text not null,
  points integer not null,
  meta jsonb,
  created_at timestamptz default now()
);

-- attendance
create table attendance (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id),
  clock_in_at timestamptz not null,
  clock_out_at timestamptz,
  streak_day integer
);

-- royalty_records
create table royalty_records (
  id uuid primary key default gen_random_uuid(),
  venture_id uuid references ventures(id),
  period_month date not null,
  gross_revenue numeric(14,2) not null,
  tier_applied text,
  royalty_pct numeric(5,2) not null,
  royalty_amount numeric(14,2) not null,
  submitted_by uuid references users(id),
  remitted_at timestamptz,
  created_at timestamptz default now()
);

-- RLS (staff_profiles / users / announcements / chat_messages already covered
-- by existing policies — only the new tables need policies here)
alter table ventures enable row level security;
alter table xp_events enable row level security;
alter table attendance enable row level security;
alter table royalty_records enable row level security;

create policy "All staff can read ventures"
  on ventures for select to authenticated using (true);

create policy "Users can read their own XP"
  on xp_events for select to authenticated
  using (user_id = auth.uid());

create policy "Users can read their own attendance"
  on attendance for select to authenticated
  using (user_id = auth.uid());

create policy "Users can insert their own attendance"
  on attendance for insert to authenticated
  with check (user_id = auth.uid());

create policy "CEO and finance can read all royalty records"
  on royalty_records for select to authenticated
  using (
    exists (
      select 1 from users
      where id = auth.uid()
      and role in ('director', 'finance_officer')
    )
  );
