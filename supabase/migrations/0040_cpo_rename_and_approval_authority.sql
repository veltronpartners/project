-- Rename hr_officer -> cpo. PG10+ enum value rename updates every existing
-- row's role column in place -- no data migration needed. Historical
-- migrations (0001/0008/0035/0036/0038) keep their literal 'hr_officer'
-- text unedited; they're an append-only log and still replay correctly
-- from scratch since this rename only happens at the end of the sequence.
alter type user_role rename value 'hr_officer' to 'cpo';

-- Generalize the chat_group + hr_officer carve-out (introduced in 0038)
-- from one category to three: chat_group, hr_action, user_management.
-- This is the CPO's new standing HR-domain approval authority -- they can
-- decide these categories company-wide, not just requests routed to them,
-- same shape as the existing chat_group exception just widened.
drop policy "approval requests read" on approval_requests;
create policy "approval requests read" on approval_requests
  for select using (
    is_director()
    or requested_by = auth.uid()
    or routed_to_user_id = auth.uid()
    or (category in ('chat_group', 'hr_action', 'user_management') and current_staff_role() = 'cpo')
  );

drop policy "approval requests decide" on approval_requests;
create policy "approval requests decide" on approval_requests
  for update using (
    routed_to_user_id = auth.uid()
    or is_director()
    or (category in ('chat_group', 'hr_action', 'user_management') and current_staff_role() = 'cpo')
  );

insert into kb_articles (title, category, body, is_published) values (
  'CPO: Scope, Authority, and What Still Needs Director Sign-Off',
  'policy',
  $md$# CPO — Scope and Authority

The Chief People Officer (CPO) role (formerly "HR Officer") has full operational
control of the HR module — staff profiles, onboarding, leave, contracts,
recruitment, performance reviews, payroll info, and HR compliance — unchanged
from before this rename.

## HR-domain approval authority

In addition to full HR module access, the CPO can now **decide** (approve or
decline) any pending Approval Request in these three categories, even when
not personally routed the request:

- **chat_group** — internal group-chat creation requests
- **hr_action** — HR-initiated personnel actions
- **user_management** — staff account/role-management actions

This mirrors how a Director can decide anything; the CPO's authority is
scoped to just these three categories. Outside of them, the CPO only decides
requests specifically routed to them, the same as any other role.

## What still requires Director sign-off

Everything outside the three categories above stays Director-only or
individually delegated, including:

- **engagement_decision** — bringing on or declining a new portfolio engagement
- **finance_budget** / **finance_expense** — budget approval and expense sign-off
- **announcement** — company-wide announcements
- **external_communication**, **partner_form**, **document_sharing**,
  **compliance_item**, **decision_log_entry**, **operations** — unchanged,
  per the existing tiering in Approval Policies.

Example: the CPO can approve a request to create a new internal group chat,
or decide a personnel action affecting another staff member's HR record —
but cannot approve a finance budget or a new engagement decision; those
route to a Director regardless of any HR overlap.
$md$,
  true
);
