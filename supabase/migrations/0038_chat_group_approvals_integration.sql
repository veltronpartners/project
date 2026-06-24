-- Route group-chat approval through the central Approvals queue instead of
-- a bespoke decision surface in Chat -- "either me or HR" needs ANY HR
-- officer to see/decide it, not just whoever it happens to be routed to,
-- so chat_group requests get a category-based carve-out alongside the
-- existing director-always-can and routed-user-can rules.
drop policy "approval requests read" on approval_requests;
create policy "approval requests read" on approval_requests
  for select using (
    is_director()
    or requested_by = auth.uid()
    or routed_to_user_id = auth.uid()
    or (category = 'chat_group' and current_staff_role() = 'hr_officer')
  );

drop policy "approval requests decide" on approval_requests;
create policy "approval requests decide" on approval_requests
  for update using (
    routed_to_user_id = auth.uid()
    or is_director()
    or (category = 'chat_group' and current_staff_role() = 'hr_officer')
  );
