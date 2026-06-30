-- Public storage bucket for images inserted into the rich-text email editor

insert into storage.buckets (id, name, public)
values ('email-assets', 'email-assets', true)
on conflict (id) do nothing;

create policy "email assets upload"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'email-assets' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "email assets read"
  on storage.objects for select
  to public
  using (bucket_id = 'email-assets');
