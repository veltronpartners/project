-- Meeting/calendar overhaul: contact attendees, per-meeting chat channel,
-- reminder dedup log, Google Calendar integration, and a synthetic system
-- user for automated reminder chat messages.

-- Business-contact attendees (staff attendees keep using meetings.attendees uuid[]).
create table meeting_contact_attendees (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid references meetings(id) on delete cascade,
  contact_id uuid references contacts(id) on delete cascade,
  unique (meeting_id, contact_id)
);

alter table meeting_contact_attendees enable row level security;

create policy "meeting contact attendees read" on meeting_contact_attendees
  for select using (is_staff_member());
create policy "meeting contact attendees write" on meeting_contact_attendees
  for all using (
    exists (
      select 1 from meetings m
      where m.id = meeting_contact_attendees.meeting_id
        and (
          is_director()
          or current_staff_role() in ('veltron_lead', 'partnerships_officer', 'secretary')
          or m.organiser_id = auth.uid()
        )
    )
  );

-- Links a meeting to its auto-created group chat channel.
alter table meetings add column chat_channel_id uuid references chat_channels(id);

-- Dedup guard for the reminder cron: the unique constraint, not a
-- pre-check SELECT, is what prevents a double-send across overlapping ticks.
create table meeting_reminder_log (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid references meetings(id) on delete cascade,
  interval_minutes integer not null,
  sent_at timestamptz default now(),
  unique (meeting_id, interval_minutes)
);

alter table meeting_reminder_log enable row level security;
create policy "meeting reminder log service only" on meeting_reminder_log
  for all using (false) with check (false);

-- Extend integration_settings for Google Calendar (mirrors how 0044 added 'pathwave').
alter table integration_settings drop constraint integration_settings_integration_check;
alter table integration_settings add constraint integration_settings_integration_check
  check (integration in ('slack', 'notion', 'pathwave', 'google_calendar'));

-- Extend notifications for meeting create/update notices and all 4 reminder intervals
-- (differentiated by message text, not by a separate type per interval).
alter table notifications drop constraint notifications_type_check;
alter table notifications add constraint notifications_type_check
  check (type in ('task_due', 'stage_signoff', 'decision_logged', 'announcement', 'leave_request', 'flagged_item', 'approval_pending', 'meeting_reminder'));

-- Synthetic system user used as sender_id for automated reminder chat
-- messages (RLS on chat_messages requires sender_id = auth.uid() AND
-- channel membership even via service role inserts mirroring real usage,
-- so reminders are sent "as" this real, channel-member user row).
-- NOT a real staff member -- never gets an auth identity, never logs in.
insert into users (email, full_name, role, is_active)
values ('system@veltronpartners.com', 'Veltron Bot', 'staff', false)
on conflict (email) do nothing;

-- Drive the reminder + Google-sync cron every 5 minutes via Postgres-side
-- scheduling, since Vercel's Hobby-tier cron is daily-granularity only.
-- NOTE: requires CREATE EXTENSION privilege on the Supabase project's
-- Postgres role. If this fails with a permissions error, enable both
-- extensions once via Dashboard -> Database -> Extensions, then re-run.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'meeting-reminders-tick',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://portal.veltronpartners.com/api/cron/meeting-reminders',
    headers := jsonb_build_object(
      'Authorization', 'Bearer fceda88a2e014f38353a0625c0f900e76a9ba3af0cad1224fad020cfb43b8c1b',
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  );
  $$
);
