-- Staff profile expansion: auto-generated staff_id, self-chosen username, avatar, profile completion gate

-- Public profiles storage bucket for avatar uploads
insert into storage.buckets (id, name, public)
values ('profiles', 'profiles', true)
on conflict (id) do nothing;

-- Allow authenticated staff to upload their own avatar
create policy "staff profiles upload"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'profiles' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "staff profiles read"
  on storage.objects for select
  to public
  using (bucket_id = 'profiles');

create policy "staff profiles update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'profiles' and (storage.foldername(name))[1] = auth.uid()::text);

-- New columns on users table
alter table users
  add column if not exists staff_id        text unique,
  add column if not exists username         text unique,
  add column if not exists avatar_url       text,
  add column if not exists profile_complete boolean not null default false;

-- Sequence for staff_id
create sequence if not exists staff_id_seq start with 1 increment by 1;

-- Auto-generate staff_id for existing users (assign in created_at order)
do $$
declare
  rec    record;
  seq_val int;
begin
  for rec in select id from users where staff_id is null order by created_at asc loop
    seq_val := nextval('staff_id_seq');
    update users
       set staff_id = 'VEL-' || lpad(seq_val::text, 3, '0')
     where id = rec.id;
  end loop;
end $$;

-- Trigger function: assign staff_id to every new user row
create or replace function assign_staff_id()
returns trigger language plpgsql as $$
begin
  if new.staff_id is null then
    new.staff_id := 'VEL-' || lpad(nextval('staff_id_seq')::text, 3, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_assign_staff_id on users;
create trigger trg_assign_staff_id
  before insert on users
  for each row execute function assign_staff_id();
