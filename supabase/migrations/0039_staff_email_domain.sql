-- A brand-new hire has no working @veltronpartners.com inbox yet (it's
-- generated, not provisioned), so the onboarding link has to go to a
-- personal/contact address instead. Stored on the link row so a later
-- "resend" knows where to send it without depending on the (still locked)
-- portal account having a real inbox.
alter table staff_onboarding_links add column contact_email text;

-- Portal login identity is always a generated @veltronpartners.com address
-- going forward -- enforced at the DB level as the real boundary, not just
-- in the create-account form. Applied only after migrating the handful of
-- pre-existing personal-email accounts, so it can be a normal (validated)
-- constraint rather than NOT VALID.
alter table users add constraint users_email_company_domain
  check (email like '%@veltronpartners.com');
