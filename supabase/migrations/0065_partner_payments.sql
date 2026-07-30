create table if not exists partner_payments (
  id uuid primary key default gen_random_uuid(),
  partner_name text not null,
  company_size text not null check (company_size in ('small','medium','large')),
  amount numeric(14,2) not null,
  flutterwave_reference text unique,
  status text default 'pending' check (status in ('pending','success','failed')),
  processed_by uuid references users(id),
  created_at timestamptz default now()
);

alter table partner_payments enable row level security;

create policy "Directors and partnerships officers can manage payments"
  on partner_payments for all to authenticated
  using (
    exists (
      select 1 from users
      where id = auth.uid()
      and role in ('director', 'partnerships_officer')
    )
  );
