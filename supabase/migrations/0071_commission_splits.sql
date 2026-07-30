-- Commission splits for successful deals, shared among founding staff only
-- (director, cpo, compliance_officer, finance_officer, secretary). Two
-- independent two-stage approval chains:
--   1. Split creation: finance_officer submits -> director gives final
--      approval (director-created splits are auto-approved, since the
--      director IS the final approver).
--   2. Withdrawal: a recipient requests -> finance reviews -> director gives
--      final approval, which is the only step that actually debits the
--      balance. Balances are always derived (approved shares minus approved
--      withdrawals), never stored, to avoid drift.

create table commission_splits (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  total_amount numeric not null check (total_amount > 0),
  currency text not null default 'NGN',
  created_by uuid not null references users(id),
  status text not null default 'pending_approval' check (status in ('pending_approval', 'approved', 'rejected')),
  approved_by uuid references users(id),
  approved_at timestamptz,
  rejected_by uuid references users(id),
  rejected_at timestamptz,
  rejected_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table commission_split_shares (
  id uuid primary key default gen_random_uuid(),
  split_id uuid not null references commission_splits(id) on delete cascade,
  user_id uuid not null references users(id),
  role_label text not null,
  percentage numeric not null check (percentage >= 0 and percentage <= 100),
  amount numeric not null check (amount >= 0),
  created_at timestamptz not null default now(),
  unique (split_id, user_id)
);

create table commission_withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id),
  amount numeric not null check (amount > 0),
  status text not null default 'pending_finance' check (status in ('pending_finance', 'pending_director', 'approved', 'rejected')),
  finance_reviewed_by uuid references users(id),
  finance_reviewed_at timestamptz,
  director_approved_by uuid references users(id),
  director_approved_at timestamptz,
  rejected_by uuid references users(id),
  rejected_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index commission_split_shares_user_id_idx on commission_split_shares(user_id);
create index commission_split_shares_split_id_idx on commission_split_shares(split_id);
create index commission_withdrawals_user_id_idx on commission_withdrawals(user_id);

alter table commission_splits enable row level security;
alter table commission_split_shares enable row level security;
alter table commission_withdrawals enable row level security;

-- commission_splits: director and finance see everything (they administer
-- this); everyone else only sees splits they have a share in. Mutations all
-- go through server actions on the service-role client with explicit role
-- checks, so there are no insert/update policies here.
create policy "commission splits read" on commission_splits
  for select using (
    is_director()
    or current_staff_role() = 'finance_officer'
    or exists (
      select 1 from commission_split_shares s
      where s.split_id = commission_splits.id and s.user_id = auth.uid()
    )
  );

-- commission_split_shares: a recipient can see their own share; director and
-- finance see all (no insert/update/delete policies -- shares are computed
-- and written by the service-role client only).
create policy "commission split shares read" on commission_split_shares
  for select using (
    is_director()
    or current_staff_role() = 'finance_officer'
    or user_id = auth.uid()
  );

-- commission_withdrawals: a founding-staff member can see and request their
-- own; director and finance see all for review. Status transitions
-- (approve/reject at either stage) go through the service-role client only.
create policy "commission withdrawals read" on commission_withdrawals
  for select using (
    is_director()
    or current_staff_role() = 'finance_officer'
    or user_id = auth.uid()
  );

create policy "commission withdrawals request own" on commission_withdrawals
  for insert with check (
    user_id = auth.uid()
    and current_staff_role() in ('director', 'cpo', 'compliance_officer', 'finance_officer', 'secretary')
  );

-- New notification type for commission split / withdrawal activity.
alter table notifications drop constraint notifications_type_check;
alter table notifications add constraint notifications_type_check
  check (type in ('task_due', 'stage_signoff', 'decision_logged', 'announcement', 'leave_request', 'flagged_item', 'approval_pending', 'meeting_reminder', 'commission_activity'));
