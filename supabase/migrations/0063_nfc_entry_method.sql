-- Phase 5 §5.2 — NFC tap-in needs to record how a clock-in happened.
alter table attendance
  add column if not exists entry_method text not null default 'slider' check (entry_method in ('slider', 'nfc'));
