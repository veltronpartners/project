-- Extend company_branding with banner image and optional PDF link for email footer
alter table company_branding
  add column if not exists footer_banner_url text,
  add column if not exists footer_pdf_url    text,
  add column if not exists footer_pdf_label  text default 'Company Profile';
