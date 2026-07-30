-- Huddle Circles (Phase 3 gesture 4) creates a chat_channels row when 3+
-- staff snap together. The type check constraint only allowed group/direct.
alter table chat_channels drop constraint chat_channels_type_check;
alter table chat_channels add constraint chat_channels_type_check
  check (type in ('group', 'direct', 'huddle'));

-- Huddle channels start active immediately (no approval gate, unlike groups).
-- The existing "chat channels insert" policy only allows direct freely and
-- group for director/hr(cpo)/veltron_lead — huddles should be creatable by
-- any staff member, same as direct messages.
drop policy "chat channels insert" on chat_channels;
create policy "chat channels insert" on chat_channels
  for insert with check (
    is_staff_member()
    and (
      type in ('direct', 'huddle')
      or (type = 'group' and current_staff_role() in ('director', 'cpo', 'veltron_lead'))
    )
  );
