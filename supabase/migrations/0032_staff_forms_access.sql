-- Forms is now its own permission module (lib/permissions.ts), separate
-- from the Engagement Intake pipeline -- staff role gets "own" access so
-- they can create forms and generate/send shareable lead-capture links,
-- without unlocking the full deal pipeline (/intake stays staff: none).
drop policy "forms write" on forms;
create policy "forms write" on forms
  for all using (
    is_director()
    or current_staff_role() = 'partnerships_officer'
    or (current_staff_role() in ('veltron_lead', 'staff') and created_by = auth.uid())
  )
  with check (
    is_director()
    or current_staff_role() = 'partnerships_officer'
    or (current_staff_role() in ('veltron_lead', 'staff') and created_by = auth.uid())
  );
