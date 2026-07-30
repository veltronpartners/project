create table if not exists error_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id),
  boundary text,
  message text not null,
  stack text,
  component_stack text,
  created_at timestamptz default now()
);

alter table error_logs enable row level security;

create policy "Staff can insert their own error logs"
  on error_logs for insert to authenticated
  with check (user_id = auth.uid() or user_id is null);

create policy "Directors can read all error logs"
  on error_logs for select to authenticated
  using (
    exists (select 1 from users where id = auth.uid() and role = 'director')
  );
