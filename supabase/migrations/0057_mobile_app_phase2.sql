-- Veltron Staff Mobile App — Phase 2 (Core Screens).
--
-- Phase 1 only added new tables/columns; it didn't add the write-access RLS
-- those columns need, and the real chat schema (chat_channels/chat_messages,
-- migration 0017) has no reactions column — the spec assumed a simpler
-- direct-message model. This migration closes both gaps.

-- Staff need to update their own staff_profiles row (dark mode, font size,
-- push token, XP/streak fields written by the clock-in gesture). The
-- existing "staff profiles write" policy is director/hr_officer only.
create policy "staff can update their own profile"
  on staff_profiles for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- The app writes its own XP events (clock-in, message-sent, etc.).
create policy "users can insert their own xp events"
  on xp_events for insert
  with check (user_id = auth.uid());

-- Emoji reactions on chat messages (spec §5.4) — not modelled in the
-- existing channel-based chat schema.
alter table chat_messages
  add column if not exists reactions jsonb not null default '{}';

create policy "chat members can react to messages"
  on chat_messages for update
  using (is_chat_channel_member(channel_id))
  with check (is_chat_channel_member(channel_id));

-- Live updates for the Home screen's CEO broadcast banner and XP bar.
alter publication supabase_realtime add table announcements;
alter publication supabase_realtime add table staff_profiles;
