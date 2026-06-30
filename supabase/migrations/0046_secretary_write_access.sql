-- Expand secretary write access to match the updated permissions matrix:
-- forms (full), contacts (full), engagements (edit), form_assignments (staff write).

-- forms
drop policy "forms write" on forms;
create policy "forms write" on forms
  for all using (
    is_director()
    or current_staff_role() in ('veltron_lead', 'secretary')
  );

-- form_assignments
drop policy "form assignments staff write" on form_assignments;
create policy "form assignments staff write" on form_assignments
  for all using (
    is_director()
    or current_staff_role() in ('veltron_lead', 'partnerships_officer', 'secretary')
  );

-- contacts
drop policy "contacts write" on contacts;
create policy "contacts write" on contacts
  for all using (
    is_director()
    or current_staff_role() in ('veltron_lead', 'partnerships_officer', 'secretary')
  );

-- engagements — secretary gets edit (any engagement, not scoped to own)
drop policy "engagements write" on engagements;
create policy "engagements write" on engagements
  for all using (
    is_director()
    or current_staff_role() in ('partnerships_officer', 'secretary')
    or (current_staff_role() = 'veltron_lead' and lead_id = auth.uid())
  );
