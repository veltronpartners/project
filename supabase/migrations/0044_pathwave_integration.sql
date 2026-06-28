alter table integration_settings drop constraint integration_settings_integration_check;
alter table integration_settings add constraint integration_settings_integration_check
  check (integration in ('slack', 'notion', 'pathwave'));

-- Per-recipient send history for the Contacts-page bulk campaign feature
-- (SMS/email/WhatsApp via PathWave). Separate from PathWave's own
-- /v1/campaigns history -- this ties sends back to OUR contact records.
create table contact_campaign_sends (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid references contacts(id) on delete cascade,
  channel text not null check (channel in ('sms', 'email', 'whatsapp')),
  subject text,
  message text not null,
  status text not null check (status in ('sent', 'failed')),
  error text,
  sent_by uuid references users(id),
  created_at timestamptz default now()
);

alter table contact_campaign_sends enable row level security;

create policy "contact campaign sends read" on contact_campaign_sends
  for select using (current_staff_role() in ('director', 'secretary'));
create policy "contact campaign sends insert" on contact_campaign_sends
  for insert with check (current_staff_role() in ('director', 'secretary') and sent_by = auth.uid());
