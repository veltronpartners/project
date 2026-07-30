import Image from "next/image";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { PrintManualButton } from "@/components/manual/PrintManualButton";

const MATRIX_ROWS: { module: string; levels: string[] }[] = [
  { module: "Dashboard", levels: ["full", "own", "own", "own", "own", "own", "own", "own"] },
  { module: "Portfolio", levels: ["full", "own", "edit", "read", "none", "read", "read", "none"] },
  { module: "Engagement Intake", levels: ["full", "own", "full", "none", "none", "read", "read", "none"] },
  { module: "Forms (Shareable Links, Leads)", levels: ["full", "own", "full", "none", "none", "read", "read", "own"] },
  { module: "Decisions", levels: ["full", "own", "edit", "read", "none", "read", "none", "none"] },
  { module: "Projects", levels: ["full", "own", "read", "edit", "none", "read", "read", "own"] },
  { module: "Contacts", levels: ["full", "full", "full", "read", "read", "read", "read", "read"] },
  { module: "HR", levels: ["full", "read", "none", "none", "full", "none", "none", "own"] },
  { module: "Finance", levels: ["full", "own", "none", "full", "none", "read", "none", "none"] },
  { module: "Compliance", levels: ["full", "own", "read", "none", "none", "full", "none", "none"] },
  { module: "Documents", levels: ["full", "own", "own", "own", "own", "own", "full", "own"] },
  { module: "Knowledge Base", levels: ["full", "full", "read", "read", "read", "read", "read", "read"] },
  { module: "Announcements", levels: ["full", "read", "read", "read", "read", "read", "read", "read"] },
  { module: "Calendar", levels: ["full", "full", "full", "read", "none", "read", "full", "own"] },
  { module: "Reports", levels: ["full", "own", "read", "read", "none", "read", "none", "none"] },
  { module: "Admin (Settings)", levels: ["full", "none", "none", "none", "none", "none", "none", "none"] },
  { module: "Audit Log", levels: ["full", "none", "none", "none", "none", "full", "none", "none"] },
];

const ROLE_COLUMNS = [
  "Director",
  "Veltron Lead",
  "Partnerships Officer",
  "Finance Officer",
  "CPO",
  "Compliance Officer",
  "Secretary",
  "Staff",
];

const TOUR_SHOTS: { file: string; title: string; caption: string }[] = [
  { file: "login.png", title: "Sign in", caption: "Every account — staff and partner — goes through 2FA on first login." },
  { file: "dashboard.png", title: "Dashboard", caption: "Director sees a company-wide Command Dashboard. Other roles see a scoped \"My Dashboard\"." },
  { file: "portfolio.png", title: "Portfolio", caption: "Tracked portfolio companies, health status, and KPIs." },
  { file: "intake.png", title: "Engagement Intake", caption: "The 6-stage deal pipeline, from first screening to onboarding." },
  { file: "forms.png", title: "Forms", caption: "Form Builder — create forms, assign them, or generate public shareable links for prospects." },
  { file: "projects.png", title: "Projects", caption: "Internal projects with milestones, tasks, budget, and risk tracking." },
  { file: "contacts.png", title: "Contacts", caption: "Shared contacts directory across the firm." },
  { file: "hr.png", title: "HR", caption: "Staff profiles, onboarding checklists, and leave requests." },
  { file: "finance.png", title: "Finance", caption: "Budgets and expense approvals." },
  { file: "compliance.png", title: "Compliance", caption: "Contracts and the conflict-of-interest register." },
  { file: "documents.png", title: "Document Vault", caption: "Shared document storage with access levels and versioning." },
  { file: "kb.png", title: "Knowledge Base", caption: "Policies, SOPs, guides, templates, and FAQs." },
  { file: "calendar.png", title: "Calendar", caption: "Meetings and scheduling." },
  { file: "email.png", title: "Email", caption: "Connected company mailboxes, read directly inside the portal." },
  { file: "settings-users.png", title: "Settings → Users", caption: "Director-only: create staff accounts, change roles, reset 2FA." },
  { file: "audit-log.png", title: "Audit Log", caption: "Director and Compliance Officer only — every meaningful action, logged." },
];

export default async function ManualPage() {
  await getCurrentStaffUser();

  return (
    <div className="mx-auto max-w-5xl space-y-10 pb-16 print:max-w-none">
      <div className="flex items-start justify-between gap-4 print:hidden">
        <div>
          <h1 className="font-heading text-2xl font-semibold">System Manual</h1>
          <p className="mt-1 text-sm text-text-muted">
            How the Veltron Partners portal is organized — roles, access, onboarding, and a visual tour.
          </p>
        </div>
        <PrintManualButton />
      </div>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold">1. The two portals</h2>
        <p className="text-sm leading-6 text-text-muted">
          The system is one application split into two completely separate logged-in experiences, gated by
          which table an authenticated user&apos;s ID appears in.
        </p>
        <div className="overflow-x-hidden lg:overflow-x-auto rounded-md border border-border">
          <table className="w-full table-fixed text-sm lg:table-auto">
            <thead className="bg-muted/40 text-left text-text-muted">
              <tr>
                <th className="px-4 py-2 font-medium"></th>
                <th className="px-4 py-2 font-medium">Staff Operations Portal</th>
                <th className="px-4 py-2 font-medium">Partner Portal</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-border">
                <td className="px-4 py-2 font-medium">Who</td>
                <td className="px-4 py-2">Internal Veltron staff (8 roles, below)</td>
                <td className="px-4 py-2">External contacts at a portfolio company</td>
              </tr>
              <tr className="border-t border-border">
                <td className="px-4 py-2 font-medium">Login</td>
                <td className="px-4 py-2">/login</td>
                <td className="px-4 py-2">/partner-login</td>
              </tr>
              <tr className="border-t border-border">
                <td className="px-4 py-2 font-medium">Scope</td>
                <td className="px-4 py-2">Everything: deal pipeline, portfolio, finance, HR, compliance</td>
                <td className="px-4 py-2">Only their own portfolio company&apos;s data</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-sm leading-6 text-text-muted">
          A staff account can never end up in the partner portal and vice versa. Both portals require
          two-factor authentication on every account, with no exceptions unless a director explicitly
          flags an account exempt.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold">2. Staff roles &amp; responsibilities</h2>
        <p className="text-sm leading-6 text-text-muted">
          Each role&apos;s access is defined centrally as a level per module — <code>none</code>,{" "}
          <code>read</code>, <code>own</code> (scoped to records they&apos;re tied to), <code>edit</code>{" "}
          (broad read/write), or <code>full</code> (unrestricted). The database enforces the real boundary;
          the matrix below controls what the interface shows.
        </p>

        <div className="space-y-3 text-sm leading-6">
          <p>
            <strong>Director</strong> — Full access to every module, no exceptions. The only role that can
            create staff accounts, change anyone&apos;s role, manage 2FA resets, approve budgets, delegate
            Acting CEO authority, and read the full audit log.
          </p>
          <p>
            <strong>Veltron Lead</strong> — Runs specific portfolio companies, projects, and deals.
            &quot;Own&quot;-scoped almost everywhere: manages the portfolio companies, projects, and decisions
            they lead, creates new engagements and forms, full access to the Knowledge Base, and read-only
            visibility into finance and compliance.
          </p>
          <p>
            <strong>Partnerships Officer</strong> — Owns the deal pipeline end to end. Full control of
            Engagement Intake and Contacts; edit access on Portfolio and Decisions; read-only elsewhere. Generates
            shareable lead-capture form links, reviews responses, and decides whether a lead converts into a
            tracked engagement.
          </p>
          <p>
            <strong>Finance Officer</strong> — Full control of Finance (budgets, expense approvals); edit
            access on Projects; read-only on Portfolio, Decisions, and Compliance. No access to Intake or HR.
          </p>
          <p>
            <strong>CPO</strong> — Full control of HR: staff profiles, onboarding checklists, leave
            requests. Read-only visibility into what Veltron Leads are doing. No access to Portfolio, Intake,
            Decisions, Finance, or Compliance. Also holds standing approval authority (not just requests
            routed to them) over Approvals in the <code>chat_group</code>, <code>hr_action</code>, and{" "}
            <code>user_management</code> categories — see &quot;Approval authority by category&quot; below
            for what&apos;s still Director-only.
          </p>
          <p>
            <strong>Compliance Officer</strong> — Full control of Compliance and the only non-Director role
            with access to the Audit Log. Read-only on Portfolio, Decisions, Intake, and Finance.
          </p>
          <p>
            <strong>Secretary</strong> — Full control of Calendar/Meetings and the Document Vault. Read-only
            on most other modules; no access to Finance, Compliance, or HR specifics.
          </p>
          <p>
            <strong>Staff</strong> (general) — The default, lowest-privilege role. &quot;Own&quot;-scoped
            access to their own dashboard, projects they&apos;re leading, their own HR record/leave requests,
            their own document uploads, and meetings they organize. Also has &quot;own&quot; access to{" "}
            <strong>Forms specifically</strong> — they can create forms and generate/send shareable
            lead-capture links — without that unlocking the Engagement Intake pipeline itself, the deal
            staging, decisions, or the wider Portfolio, which stay off-limits. Read-only on Contacts,
            Announcements, and the Knowledge Base.
          </p>
        </div>

        <h3 className="font-heading text-base font-semibold">Full permission matrix</h3>
        <div className="overflow-x-hidden lg:overflow-x-auto rounded-md border border-border">
          <table className="w-full table-fixed text-sm lg:table-auto lg:whitespace-nowrap">
            <thead className="bg-muted/40 text-left text-text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Module</th>
                {ROLE_COLUMNS.map((r) => (
                  <th key={r} className="px-3 py-2 font-medium">
                    {r}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MATRIX_ROWS.map((row) => (
                <tr key={row.module} className="border-t border-border">
                  <td className="px-3 py-2 font-medium">{row.module}</td>
                  {row.levels.map((level, i) => (
                    <td key={i} className="px-3 py-2 capitalize text-text-muted">
                      {level}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 className="font-heading text-base font-semibold">Approval authority by category</h3>
        <p className="text-sm leading-6 text-text-muted">
          Approval Requests carry a <code>category</code> (e.g. <code>engagement_decision</code>,{" "}
          <code>finance_budget</code>, <code>chat_group</code>). By default every category routes to the
          Director (or whoever is serving as Acting CEO). The only standing exception: the <strong>CPO</strong>{" "}
          can decide pending requests in three HR-domain categories — <code>chat_group</code>,{" "}
          <code>hr_action</code>, <code>user_management</code> — even when not personally routed the
          request. Everything else (<code>engagement_decision</code>, <code>finance_budget</code>,{" "}
          <code>finance_expense</code>, <code>announcement</code>, and the rest) stays Director-only or
          individually delegated per Settings → Approval Policies, regardless of any HR overlap.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold">3. Reporting structure</h2>
        <p className="text-sm leading-6 text-text-muted">
          Reporting lines aren&apos;t hard-coded by role — they&apos;re set per person on each staff
          member&apos;s profile (<strong>HR → Staff → [person] → Profile</strong>), managed by a CPO
          or Director. This is informational (used for org-chart-style context); it does not itself grant any
          system access. Access is entirely determined by the role + permission matrix above.
        </p>
      </section>

      <section className="space-y-4 break-before-page">
        <h2 className="font-heading text-xl font-semibold">4. Onboarding</h2>
        <div className="space-y-2">
          <h3 className="font-heading text-base font-semibold">4.1 New staff member</h3>
          <ol className="list-decimal space-y-1 pl-5 text-sm leading-6 text-text-muted">
            <li>A Director creates the account at Settings → Users → Add Staff (name, role, and a contact email to send the link to). No password is set here — a real company mailbox is provisioned automatically.</li>
            <li>The system emails an onboarding link to the contact email. The new hire fills out a one-time form (phone, emergency contact, bank/payroll, ID upload) and chooses their own password as the last step — no password ever travels by email.</li>
            <li>Submitting the form is what actually unlocks the account — it cannot log in at all before this, even with the placeholder password. The same password also unlocks their real mailbox, auto-connected into the portal&apos;s Email tab. Director and CPO are notified.</li>
            <li>The new hire logs in and is immediately forced into 2FA setup before reaching anything else.</li>
            <li>A CPO fills in their HR profile: employment type, start date, reporting line, etc.</li>
            <li>The CPO adds onboarding tasks, tracked alongside account-setup status on HR → Onboarding Tracker (which also has a &quot;Resend link&quot; action).</li>
          </ol>
        </div>
        <div className="space-y-2">
          <h3 className="font-heading text-base font-semibold">4.2 New partner contact</h3>
          <p className="text-sm leading-6 text-text-muted">
            From a portfolio company&apos;s page → Partner Management → Add Contact, staff enter the
            contact&apos;s name, email, and a temporary password. They sign in at /partner-login, complete
            mandatory 2FA, and land in a dashboard scoped only to their own company&apos;s data.
          </p>
        </div>
        <div className="space-y-2">
          <h3 className="font-heading text-base font-semibold">4.3 Capturing a partnership lead</h3>
          <p className="text-sm leading-6 text-text-muted">
            For prospects who aren&apos;t portal users yet: staff generate an expirable, tokenized link from
            Forms → [a form] → Shareable Links. The prospect fills it out anonymously — no account needed.
            Staff review the response under Forms → Leads and either Decline or Move to Intake, which creates
            a real Engagement Intake record pre-filled with their answers.
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold">5. Security notes</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm leading-6 text-text-muted">
          <li>Two-factor authentication is mandatory for every staff and partner account, enforced at the middleware level, not just suggested in the UI.</li>
          <li>Row-Level Security in the database is the real access boundary — the permission matrix above only controls what the interface shows.</li>
          <li>Every meaningful action is audit-logged, viewable at Settings → Audit Log by Director and Compliance Officer only.</li>
          <li>Restricted UI is hidden, not just blocked — roles without real access to a feature don&apos;t see its controls, not even a button that would reject them after clicking.</li>
        </ul>
      </section>

      <section className="space-y-4 break-before-page">
        <h2 className="font-heading text-xl font-semibold">6. Portal tour</h2>
        <p className="text-sm leading-6 text-text-muted">
          A visual walkthrough of the main areas, captured from a full-access account.
        </p>
        <div className="grid gap-6 sm:grid-cols-2">
          {TOUR_SHOTS.map((shot) => (
            <figure key={shot.file} className="space-y-2 break-inside-avoid">
              <div className="overflow-hidden rounded-md border border-border">
                <Image
                  src={`/manual-screenshots/${shot.file}`}
                  alt={shot.title}
                  width={1440}
                  height={900}
                  className="h-auto w-full"
                />
              </div>
              <figcaption className="text-sm">
                <span className="font-medium">{shot.title}</span>
                <span className="block text-text-muted">{shot.caption}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}
