-- Settings screen (spec §5.8) needs persisted notification/privacy toggles
-- that don't exist on staff_profiles yet.
alter table staff_profiles
  add column if not exists notify_push boolean not null default true,
  add column if not exists notify_chat boolean not null default true,
  add column if not exists notify_email boolean not null default true,
  add column if not exists show_read_receipts boolean not null default true,
  add column if not exists show_online_status boolean not null default true;
