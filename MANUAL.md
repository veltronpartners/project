# Veltron Partners — System Manual

This describes how the Veltron Partners system is organized: the two portals, the
eight staff roles and what each can do, how reporting lines work, and how a new
staff member or partner contact gets onboarded.

## 1. The two portals

The system is one Next.js application split into two completely separate logged-in
experiences, gated by which table an authenticated user's ID appears in:

| | **Staff Operations Portal** | **Partner Portal** |
|---|---|---|
| Who | Internal Veltron staff (8 roles, below) | External contacts at a portfolio company |
| Login | `/login` | `/partner-login` |
| Identity table | `users` | `partner_contacts` |
| Scope | Everything: deal pipeline, portfolio, finance, HR, compliance | Only their own portfolio company's data |

A staff account can never end up in the partner portal and vice versa — `proxy.ts`
checks which table the logged-in user's ID belongs to on every request and redirects
accordingly. Both portals require two-factor authentication on every account (see
§5), with no exceptions unless a director explicitly flags an account
`two_factor_exempt`.

## 2. Staff roles & responsibilities

There are 8 staff roles. Each one's access is defined centrally in
[lib/permissions.ts](lib/permissions.ts) as a level per module — `none`, `read`,
`own` (scoped to records they're tied to), `edit` (broad read/write), or `full`
(unrestricted). The database (Supabase RLS) enforces the real boundary; the matrix
below only controls what the UI shows.

**Director** — Full access to every module, no exceptions. The only role that can
create staff accounts, change anyone's role, manage 2FA resets, approve budgets,
delegate Acting CEO authority, and read the full audit log.

**Veltron Lead** — Runs specific portfolio companies, projects, and deals.
"Own"-scoped almost everywhere: can manage the portfolio companies, projects, and
decisions they lead, create new engagements and forms, full access to the Knowledge
Base (alongside Director), and read-only visibility into finance and compliance.

**Partnerships Officer** — Owns the deal pipeline end to end. Full control of
Engagement Intake (the stage-by-stage pipeline) and Contacts; edit access on
Portfolio and Decisions; read-only elsewhere. This is the role that generates
shareable lead-capture form links, reviews responses, and decides whether a lead
converts into a tracked engagement.

**Finance Officer** — Full control of the Finance module (budgets, expense
approvals); edit access on Projects; read-only on Portfolio, Decisions, and
Compliance. No access to Intake, HR, or the deal pipeline.

**CPO** — Full control of the HR module: staff profiles, onboarding
checklists, leave requests. Read-only visibility into what Veltron Leads are doing.
No access to Portfolio, Intake, Decisions, Finance, or Compliance. Also holds
standing approval authority (not just requests routed to them) over Approvals
in the `chat_group`, `hr_action`, and `user_management` categories — see
"Approval authority by category" below for what's still Director-only.

**Compliance Officer** — Full control of Compliance (contracts, conflict-of-interest
register) and the only non-Director role with access to the Audit Log. Read-only on
Portfolio, Decisions, Intake, and Finance.

**Secretary** — Full control of Calendar/Meetings and the Document Vault. Read-only
on most other modules; no access to Finance, Compliance, or HR specifics.

**Staff** (general) — The default, lowest-privilege role. "Own"-scoped access to
their own dashboard, projects they're leading, their own HR record/leave requests,
their own document uploads, and meetings they organize. Also has "own" access to
**Forms specifically** — they can create forms, generate shareable lead-capture
links, and send them — without that unlocking the Engagement Intake pipeline itself
(deal staging, decisions, the wider Portfolio) which stays off-limits. Read-only on
Contacts, Announcements, and the Knowledge Base. No access to Portfolio, Decisions,
Finance, or Compliance.

### Full permission matrix

| Module | Director | Veltron Lead | Partnerships Officer | Finance Officer | CPO | Compliance Officer | Secretary | Staff |
|---|---|---|---|---|---|---|---|---|
| Dashboard | full | own | own | own | own | own | own | own |
| Portfolio | full | own | edit | read | none | read | read | none |
| Engagement Intake | full | own | full | none | none | read | read | none |
| Forms (Shareable Links, Leads) | full | own | full | none | none | read | read | own |
| Decisions | full | own | edit | read | none | read | none | none |
| Projects | full | own | read | edit | none | read | read | own |
| Contacts | full | full | full | read | read | read | read | read |
| HR | full | read | none | none | full | none | none | own |
| Finance | full | own | none | full | none | read | none | none |
| Compliance | full | own | read | none | none | full | none | none |
| Documents | full | own | own | own | own | own | full | own |
| Knowledge Base | full | full | read | read | read | read | read | read |
| Announcements | full | read | read | read | read | read | read | read |
| Calendar | full | full | full | read | none | read | full | own |
| Reports | full | own | read | read | none | read | none | none |
| Admin (Settings → Users, Integrations, Backups) | full | none | none | none | none | none | none | none |
| Audit Log | full | none | none | none | none | full | none | none |

### Approval authority by category

Approval Requests carry a `category` (e.g. `engagement_decision`,
`finance_budget`, `chat_group`). By default, every category routes to the
Director (or whoever's serving as Acting CEO). The only standing exception:
the **CPO** can decide pending requests in three HR-domain categories —
`chat_group`, `hr_action`, `user_management` — even when not personally
routed the request. Everything else (`engagement_decision`, `finance_budget`,
`finance_expense`, `announcement`, `external_communication`, `partner_form`,
`document_sharing`, `compliance_item`, and the rest) stays Director-only or
individually delegated per **Settings → Approval Policies** — the CPO's
authority does not extend to these regardless of any HR overlap.

## 3. Reporting structure

Reporting lines aren't hard-coded by role — they're set per person. Every staff
member has a `staff_profiles` row with a `reporting_to` field (a CPO or
Director sets this from **HR → Staff → [person] → Profile**). In practice, today
that looks like:

- **Director** sits at the top, no one above them.
- Everyone else's `reporting_to` is set to whichever Director or Veltron Lead
  actually manages them day to day — currently every non-Director profile reports
  to the Director directly, since the team is small.

This field is informational (shown on staff profiles, used for org-chart-style
context) — it does not itself grant any system access. Access is entirely
determined by the role + permission matrix in §2, independent of who someone
reports to.

## 4. Onboarding

### 4.1 New staff member

1. A **Director** goes to **Settings → Users → Add Staff** and enters the new
   hire's name, role, and a contact email to send the onboarding link to (their
   own personal email, since their company account doesn't exist yet from their
   point of view). No password is set here — the system creates the account with
   a throwaway placeholder nobody ever sees, and a real `@veltronpartners.com`
   mailbox is provisioned for them on the mail server at the same time.
2. The system emails an onboarding link to the contact email automatically. The
   new hire clicks it and fills out a one-time form: phone, emergency contact,
   bank/payroll details, an ID document upload, and — as the very last step —
   their own password. No password ever travels by email; they're the only one
   who ever sees it.
3. Submitting the form sets `staff_profiles.onboarding_complete = true`, which is
   what actually unlocks the account — **before this, the account cannot log in
   at all**, even if someone knew the placeholder password. The same password
   they chose also unlocks their real mailbox, and it's auto-connected into the
   portal's own Email tab. The Director and CPO are notified the moment this
   completes.
4. The new hire logs in at `/login` and is immediately forced into 2FA setup
   (`/2fa-setup`) before reaching anything else — this is mandatory for every
   account.
5. A **CPO** fills in their **HR → Staff → [person] → Profile**:
   employment type, start date, reporting line, performance notes, etc.
   (personal/banking/emergency-contact fields are already filled in from step 2).
6. The CPO adds onboarding tasks from that same profile page, each tagged
   `admin`, `system_access`, `training`, or `introductions`, with a due date and an
   owner. Progress, plus whether the account-setup form itself has been
   completed, shows up company-wide on **HR → Onboarding Tracker** — which also
   has a "Resend link" action if the original email is lost or the link expires
   (links are valid for 7 days).
7. If someone needs their password reset later (lost access, suspected
   compromise), a Director uses the "Reset password" button on **Settings →
   Users** — this sends the same kind of self-service link, never a password
   directly.

### 4.2 New partner contact

This is for giving an external contact at a portfolio company login access to the
Partner Portal — separate from the expirable lead-capture links used for
prospecting (§4.3).

1. From a portfolio company's page → **Partner Management → Add Contact**, staff
   (with Portfolio edit access or above) enter the contact's name, email, role
   title, and a temporary password.
2. This creates their Supabase Auth login and `partner_contacts` row together, so
   they can sign in immediately.
3. Staff share the temporary password with the contact directly.
4. The contact logs in at `/partner-login`, completes mandatory 2FA setup, and
   lands in their portfolio company's dashboard — scoped only to that company's
   data (KPIs, action items, forms, documents, meetings, messages).

### 4.3 Capturing a partnership lead (not yet a portal user)

For prospects who haven't been onboarded yet: staff generate an expirable,
tokenized link from **Forms → [a form] → Shareable Links**, optionally tagged with
the recipient's name/email and an expiry (1–90 days). The prospect fills it out
anonymously at `/respond/[token]` — no account needed. Staff review the response
under **Forms → [a form] → Leads** and either **Decline** or **Move to Intake**,
which creates a real Engagement Intake record pre-filled with their answers. Only
at that point — if the engagement progresses — would a partner contact account
(§4.2) actually get created for them.

## 5. Security notes

- **Two-factor authentication is mandatory** for every staff and partner account,
  enforced at the middleware level (`proxy.ts`), not just suggested in the UI.
- **Row-Level Security (Supabase) is the real access boundary**, not the
  permission matrix in §2 — that matrix only controls what buttons and pages the
  UI shows. Every table has its own RLS policies that independently enforce who
  can read/write what, and those are kept in sync with the matrix (see
  `supabase/migrations/0028`–`0030` for a recent fix where they'd drifted apart).
- **Every meaningful action is audit-logged** (`audit_log` table, viewable at
  **Settings → Audit Log** by Director and Compliance Officer only) — staff
  creation, role changes, portfolio/decision/document changes, and more.
- **Restricted UI is hidden, not just blocked.** Beyond the RLS/matrix sync above,
  pages are also checked for whether a role without real access to a feature could
  still *see* its controls (a create-form, a decision button, an entire stage page)
  even if submitting would ultimately be rejected. Found and fixed on Projects
  (Task/Budget/Risk forms), Decisions (Outcome Notes), and the Intake stage page
  (which had no top-level access guard at all, and showed the Final Decision form
  to any role reaching stage 5 regardless of authority).
