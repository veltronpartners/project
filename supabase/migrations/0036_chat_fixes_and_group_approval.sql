-- Fixes infinite-recursion RLS bug that broke ALL chat reads (DMs and
-- groups alike): "chat members read" queried chat_channel_members from
-- within its own USING clause, which re-triggers the same policy forever.
-- Standard fix: route the membership check through a SECURITY DEFINER
-- function, which evaluates without RLS applying to its own internal query.
create or replace function is_chat_channel_member(p_channel_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists(
    select 1 from chat_channel_members
    where channel_id = p_channel_id and user_id = auth.uid()
  );
$$;

drop policy "chat channels read" on chat_channels;
drop policy "chat members read" on chat_channel_members;
drop policy "chat messages read" on chat_messages;
drop policy "chat messages insert" on chat_messages;

-- Group chats: name, purpose, and an approval gate. Direct messages default
-- straight to 'active' since they were never meant to need approval.
alter table chat_channels add column purpose text;
alter table chat_channels add column status text not null default 'active'
  check (status in ('pending', 'active', 'rejected'));
alter table chat_channels add column approved_by uuid references users(id);
alter table chat_channels add column approved_at timestamptz;

-- A member can read their own channels. The creator can always see a
-- channel they made, even in the instant before they've been inserted into
-- chat_channel_members -- the create flow does insert+select in one round
-- trip, and without this the RETURNING select would itself violate RLS.
-- Likewise, an approver who isn't a member needs to keep seeing the row
-- after their own UPDATE flips it out of 'pending' (Postgres re-checks
-- SELECT visibility against the post-update row) -- approved_by=auth.uid()
-- covers that since it's set in the same statement as the status change.
-- Director/HR can additionally see pending groups they're not (yet) a
-- member of, so they can review and decide on them.
create policy "chat channels read" on chat_channels
  for select using (
    created_by = auth.uid()
    or approved_by = auth.uid()
    or is_chat_channel_member(id)
    or (status = 'pending' and current_staff_role() in ('director', 'hr_officer'))
  );

create policy "chat members read" on chat_channel_members
  for select using (
    is_chat_channel_member(channel_id)
    or (
      current_staff_role() in ('director', 'hr_officer')
      and exists (select 1 from chat_channels c where c.id = channel_id and c.status = 'pending')
    )
  );

create policy "chat messages read" on chat_messages
  for select using (is_chat_channel_member(channel_id));

-- Sending requires membership AND (for groups) that the channel has cleared
-- approval -- a pending or rejected group is visible to its members but
-- can't be used to actually talk yet.
create policy "chat messages insert" on chat_messages
  for insert with check (
    sender_id = auth.uid()
    and is_chat_channel_member(channel_id)
    and exists (select 1 from chat_channels c where c.id = channel_id and c.status = 'active')
  );

-- Group creation restricted to director / hr_officer / veltron_lead.
-- Direct messages stay open to any staff member.
drop policy "chat channels insert" on chat_channels;
create policy "chat channels insert" on chat_channels
  for insert with check (
    is_staff_member()
    and (
      type = 'direct'
      or (type = 'group' and current_staff_role() in ('director', 'hr_officer', 'veltron_lead'))
    )
  );

-- Only director/hr_officer can decide on a pending group (approve/reject).
create policy "chat channels decide" on chat_channels
  for update using (current_staff_role() in ('director', 'hr_officer'))
  with check (current_staff_role() in ('director', 'hr_officer'));
