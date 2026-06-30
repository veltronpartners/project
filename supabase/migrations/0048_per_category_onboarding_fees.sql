-- Per-category onboarding fees (small/medium/large) with per-link mandatory
-- flag. Staff set the fee category when generating a form link; the fee
-- config table holds the amounts directors can change any time from Settings.

-- 1. Extend form_link_tokens with fee control columns
alter table form_link_tokens
  add column if not exists fee_mandatory boolean not null default false,
  add column if not exists company_size text check (company_size in ('small', 'medium', 'large'));

-- 2. Global fee tier config — single row, director-managed from Settings
create table onboarding_fee_config (
  id uuid primary key default gen_random_uuid(),
  fee_small_kobo bigint not null default 10000000,   -- ₦100,000
  fee_medium_kobo bigint not null default 25000000,  -- ₦250,000
  fee_large_kobo bigint not null default 50000000,   -- ₦500,000
  updated_by uuid references users(id),
  updated_at timestamptz default now()
);

alter table onboarding_fee_config enable row level security;

create policy "fee config read" on onboarding_fee_config
  for select using (is_staff_member());

create policy "fee config write" on onboarding_fee_config
  for all using (is_director());

create trigger trg_onboarding_fee_config_updated_at
  before update on onboarding_fee_config
  for each row execute function set_updated_at();

-- Seed a single row with defaults
insert into onboarding_fee_config (fee_small_kobo, fee_medium_kobo, fee_large_kobo)
values (10000000, 25000000, 50000000);
