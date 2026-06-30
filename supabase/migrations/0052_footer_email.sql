-- Add a contact email to the branded footer (phone/address/website already exist, email was missing)
alter table company_branding
  add column if not exists footer_email text default 'connect@veltronpartners.com';
