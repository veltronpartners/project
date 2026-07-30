-- Lets staff type a one-off fee amount per link instead of picking a
-- small/medium/large tier, for companies that don't fit the standard bands.
alter table form_link_tokens
  drop constraint if exists form_link_tokens_company_size_check;

alter table form_link_tokens
  add constraint form_link_tokens_company_size_check
  check (company_size in ('small', 'medium', 'large', 'custom'));

alter table form_link_tokens
  add column if not exists custom_fee_kobo bigint;
