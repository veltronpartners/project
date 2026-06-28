import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteMailbox, mailboxExists } from "@/lib/cpanel";

// Every column with a NO ACTION (not CASCADE) foreign key into users(id).
// These don't auto-clean-up on user deletion -- attribution columns get
// nulled out (the underlying record stays), staff_profiles gets deleted
// outright since it has nothing meaningful without the user it profiles.
const ATTRIBUTION_REFS: [string, string][] = [
  ["acting_ceo_periods", "appointed_by"], ["acting_ceo_periods", "ended_by"], ["acting_ceo_periods", "delegated_to_user_id"],
  ["announcements", "posted_by"],
  ["approval_policies", "updated_by"], ["approval_policies", "delegated_to_user_id"],
  ["approval_requests", "requested_by"], ["approval_requests", "routed_to_user_id"], ["approval_requests", "decision_by"],
  ["candidate_notes", "author_id"], ["candidates", "created_by"],
  ["chat_channels", "created_by"], ["chat_channels", "approved_by"], ["chat_messages", "sender_id"],
  ["conflict_register", "reviewed_by"], ["conflict_register", "reported_by"],
  ["contacts", "added_by"], ["contracts", "signed_by_veltron"],
  ["decisions", "decision_maker_id"], ["decisions", "owner_id"],
  ["documents", "uploaded_by"], ["email_portfolio_links", "linked_by"],
  ["employee_goals", "created_by"],
  ["engagement_checklist_items", "officer_id"], ["engagement_notes", "author_id"], ["engagement_signoffs", "officer_id"],
  ["engagements", "lead_id"], ["engagements", "officer_id"],
  ["expenses", "submitted_by"], ["expenses", "approved_by"],
  ["finance_budgets", "approved_by"],
  ["form_assignments", "assigned_by"], ["form_assignments", "reviewed_by"],
  ["form_link_tokens", "created_by"],
  ["forms", "last_edited_by"], ["forms", "created_by"],
  ["integration_settings", "updated_by"],
  ["internal_projects", "lead_id"],
  ["job_openings", "hiring_manager_id"], ["job_openings", "created_by"],
  ["kb_articles", "author_id"], ["kb_articles", "last_edited_by"],
  ["lead_form_submissions", "reviewed_by"],
  ["leave_requests", "approved_by"],
  ["meetings", "organiser_id"],
  ["onboarding_tasks", "assigned_to"],
  ["partner_actions", "assigned_by"],
  ["partner_documents", "reviewed_by"],
  ["partner_messages", "sender_staff_id"],
  ["performance_review_cycles", "created_by"],
  ["performance_reviews", "reviewer_id"],
  ["portfolio_actions", "owner_id"],
  ["portfolio_companies", "veltron_lead_id"],
  ["project_risks", "owner_id"],
  ["project_tasks", "assignee_id"],
  ["shared_mailbox_access", "granted_by"],
  ["signature_requests", "created_by"],
  ["signature_signers", "internal_user_id"],
  ["staff_onboarding_links", "created_by"],
  ["staff_profiles", "reporting_to"],
  ["password_reset_links", "created_by"],
  ["engagement_payments", "created_by"],
];

/** Fully removes a staff account: nulls out attribution references
 * everywhere (the underlying records stay -- a deleted account shouldn't
 * take a real document or decision down with it), deletes their real
 * cPanel mailbox if one was provisioned for them, then the portal account
 * and its Supabase Auth identity. */
export async function deleteStaffAccount(userId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = createAdminClient();

  const { data: staff } = await admin.from("users").select("email").eq("id", userId).maybeSingle();
  if (!staff) return { ok: false, error: "Account not found." };

  for (const [table, column] of ATTRIBUTION_REFS) {
    await admin.from(table).update({ [column]: null }).eq(column, userId);
  }

  await admin.from("staff_profiles").delete().eq("user_id", userId);

  if (await mailboxExists(staff.email)) {
    const mailboxResult = await deleteMailbox(staff.email);
    if (!mailboxResult.ok) {
      return { ok: false, error: `Couldn't delete their mailbox: ${mailboxResult.error}` };
    }
  }

  const { error: dbError } = await admin.from("users").delete().eq("id", userId);
  if (dbError) return { ok: false, error: dbError.message };

  await admin.auth.admin.deleteUser(userId);

  return { ok: true };
}
