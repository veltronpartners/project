-- V-CORE™ diligence scoring (Expansion Brief §4.2) — extends the existing
-- engagement intake rather than a parallel "prospects" system: Stage 3 of the
-- intake workflow is already literally called "Due Diligence"
-- (app/(portal)/intake/[id]/stage/[n]/page.tsx), and engagements already
-- convert into portfolio_companies on approval (lib/approvals/apply.ts).
-- This adds the one genuinely missing piece: scored, weighted diligence
-- findings across seven domains, computed into a Business Health Score™.

create table engagement_diligence_domains (
  id uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references engagements(id) on delete cascade,
  domain text not null check (domain in ('legal', 'financial', 'operations', 'hr', 'technology', 'governance', 'market')),
  score smallint check (score between 1 and 5),
  red_flag boolean not null default false,
  findings text,
  assessed_by uuid references users(id),
  assessed_at timestamptz,
  unique (engagement_id, domain)
);

alter table engagement_diligence_domains enable row level security;

-- Read: same staff who can already see the engagement's checklist.
create policy "diligence domains read" on engagement_diligence_domains
  for select using (
    exists (
      select 1 from engagements e where e.id = engagement_diligence_domains.engagement_id
      and (
        is_director()
        or current_staff_role() in ('partnerships_officer', 'compliance_officer', 'secretary')
        or (current_staff_role() = 'veltron_lead' and e.lead_id = auth.uid())
        or e.officer_id = auth.uid()
      )
    )
  );

-- Write: scoring integrity is Governance & Risk's job (brief §3), not
-- Partnerships' — deliberately narrower than the checklist write policy.
create policy "diligence domains write" on engagement_diligence_domains
  for all using (is_director() or current_staff_role() = 'compliance_officer')
  with check (is_director() or current_staff_role() = 'compliance_officer');

-- Health Score™ (0-100) and the Diligence Rating are computed by the app
-- (lib/vcore.ts) and written back here — never entered by hand.
alter table engagements
  add column if not exists health_score numeric(5, 2),
  add column if not exists diligence_rating text check (diligence_rating in ('accept', 'accept_with_conditions', 'defer', 'decline')),
  add column if not exists diligence_completed_at timestamptz;
