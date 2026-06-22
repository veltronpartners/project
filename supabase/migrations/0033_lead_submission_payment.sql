-- Onboarding-type forms require a Paystack payment before the submission
-- is considered complete: respondent fills the form, then must pay to
-- actually submit it.
alter table lead_form_submissions
  add column payment_status text check (payment_status in ('not_required', 'pending', 'paid', 'failed')) default 'not_required',
  add column payment_reference text unique,
  add column amount_kobo integer;

update forms set status = 'active' where form_type = 'onboarding' and status = 'archived';
