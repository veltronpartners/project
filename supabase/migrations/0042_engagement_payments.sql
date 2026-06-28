-- Consultation-fee payment links for Engagement Intake: a staff member can
-- request a one-off fee from a prospective partner, generate a public
-- Flutterwave-backed pay link, and track payment history against the
-- engagement. Mirrors the form_link_tokens / lead_form_submissions public
-- token pattern -- all writes go through server actions on the admin
-- client, never direct anon RLS, so no permissive anon policy is needed.
create table engagement_payments (
  id uuid primary key default gen_random_uuid(),
  engagement_id uuid references engagements(id) on delete cascade not null,
  amount_kobo integer not null check (amount_kobo > 0),
  description text not null,
  token text unique not null,
  status text not null default 'pending' check (status in ('pending', 'paid', 'expired', 'cancelled')),
  flutterwave_tx_ref text unique,
  created_by uuid references users(id),
  paid_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz default now()
);

alter table engagement_payments enable row level security;

-- Mirrors "engagements read" exactly, scoped through the parent engagement.
create policy "engagement payments read" on engagement_payments
  for select using (
    exists (
      select 1 from engagements e where e.id = engagement_payments.engagement_id
      and (
        is_director()
        or current_staff_role() in ('partnerships_officer', 'compliance_officer', 'secretary')
        or (current_staff_role() = 'veltron_lead' and e.lead_id = auth.uid())
        or e.officer_id = auth.uid()
      )
    )
  );

-- Mirrors "engagements write" exactly.
create policy "engagement payments write" on engagement_payments
  for all using (
    exists (
      select 1 from engagements e where e.id = engagement_payments.engagement_id
      and (
        is_director()
        or current_staff_role() = 'partnerships_officer'
        or (current_staff_role() = 'veltron_lead' and e.lead_id = auth.uid())
      )
    )
  );
