create table if not exists sms_logs (
  id uuid primary key default gen_random_uuid(),
  phone_number text not null,
  message_preview text,
  status text,
  sent_by uuid references users(id),
  created_at timestamptz default now()
);

create table if not exists otp_verifications (
  id uuid primary key default gen_random_uuid(),
  phone_number text not null,
  otp_hash text not null,
  expires_at timestamptz not null,
  used boolean default false,
  created_at timestamptz default now()
);

-- Both tables are only ever written/read by the sms Edge Function using the
-- service role key (bypasses RLS) — otp_hash and full sms audit history
-- should not be directly queryable by ordinary authenticated clients.
alter table sms_logs enable row level security;
alter table otp_verifications enable row level security;

create policy "Staff can read sms logs they sent"
  on sms_logs for select to authenticated
  using (sent_by = auth.uid());

create policy "Directors can read all sms logs"
  on sms_logs for select to authenticated
  using (
    exists (select 1 from users where id = auth.uid() and role = 'director')
  );
