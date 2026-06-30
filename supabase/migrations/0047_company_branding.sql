-- Single-row company branding config: logo, brand color, email/SMS footer.
-- Directors set this once from Settings → Brand; it applies to all outbound
-- email campaigns (PathWave) and to personal emails when the branded-template
-- toggle is on. SMS/WhatsApp get a plain-text sms_signature line appended.

create table company_branding (
  id uuid primary key default gen_random_uuid(),
  logo_url text,
  primary_color text not null default '#8B6914',
  footer_company_name text default 'Veltron Partners Limited',
  footer_address text,
  footer_phone text,
  footer_website text,
  footer_social_links jsonb not null default '[]',
  sms_signature text,
  updated_by uuid references users(id),
  updated_at timestamptz default now()
);

alter table company_branding enable row level security;

create policy "branding read" on company_branding
  for select using (is_staff_member());

create policy "branding write" on company_branding
  for all using (is_director());

create trigger trg_company_branding_updated_at
  before update on company_branding
  for each row execute function set_updated_at();

-- Seed a single row with defaults so the settings form always has something to update.
insert into company_branding (footer_company_name) values ('Veltron Partners Limited');
