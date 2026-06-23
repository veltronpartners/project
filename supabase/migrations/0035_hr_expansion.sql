-- HR module expansion: recruitment tracker, performance reviews, goals/KPIs,
-- structured payroll data, and HR compliance (document expiry + policy
-- acknowledgment). See plan: recruitment is its own ownership model
-- (hiring-manager-scoped), the rest extends the existing "hr" module's
-- director/hr_officer/self pattern.

-- RECRUITMENT: job openings + candidates + per-stage notes
create table job_openings (
  id uuid primary key default gen_random_uuid(),
  ref_number text unique,
  title text not null,
  department text,
  hiring_manager_id uuid references users(id),
  headcount integer default 1,
  status text check (status in ('open', 'on_hold', 'filled', 'closed')) default 'open',
  description text,
  opened_date date default current_date,
  target_close_date date,
  created_by uuid references users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create trigger trg_job_openings_updated_at before update on job_openings
  for each row execute function set_updated_at();

create or replace function generate_job_opening_ref()
returns trigger
language plpgsql
as $$
declare
  yr text := to_char(current_date, 'YY');
  next_num int;
  attempt int := 0;
begin
  if new.ref_number is not null then
    return new;
  end if;
  loop
    select coalesce(max(right(ref_number, 3)::int), 0) + 1 into next_num
    from job_openings
    where ref_number like 'VJR-' || yr || '-%';
    new.ref_number := 'VJR-' || yr || '-' || lpad(next_num::text, 3, '0');
    if not exists (select 1 from job_openings where ref_number = new.ref_number) then
      return new;
    end if;
    attempt := attempt + 1;
    if attempt > 20 then
      raise exception 'Could not generate a unique job opening ref_number after % attempts', attempt;
    end if;
  end loop;
end;
$$;
create trigger trg_generate_job_opening_ref before insert on job_openings
  for each row execute function generate_job_opening_ref();

create table candidates (
  id uuid primary key default gen_random_uuid(),
  ref_number text unique,
  job_opening_id uuid references job_openings(id) on delete cascade,
  full_name text not null,
  email text,
  phone text,
  resume_url text,
  source text check (source in ('referral', 'job_board', 'agency', 'direct', 'other')),
  current_stage integer not null default 1 check (current_stage between 1 and 6),
  outcome text check (outcome in ('hired', 'rejected', 'withdrawn')),
  created_by uuid references users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create trigger trg_candidates_updated_at before update on candidates
  for each row execute function set_updated_at();

create or replace function generate_candidate_ref()
returns trigger
language plpgsql
as $$
declare
  yr text := to_char(current_date, 'YY');
  next_num int;
  attempt int := 0;
begin
  if new.ref_number is not null then
    return new;
  end if;
  loop
    select coalesce(max(right(ref_number, 3)::int), 0) + 1 into next_num
    from candidates
    where ref_number like 'VJC-' || yr || '-%';
    new.ref_number := 'VJC-' || yr || '-' || lpad(next_num::text, 3, '0');
    if not exists (select 1 from candidates where ref_number = new.ref_number) then
      return new;
    end if;
    attempt := attempt + 1;
    if attempt > 20 then
      raise exception 'Could not generate a unique candidate ref_number after % attempts', attempt;
    end if;
  end loop;
end;
$$;
create trigger trg_generate_candidate_ref before insert on candidates
  for each row execute function generate_candidate_ref();

create table candidate_notes (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid references candidates(id) on delete cascade,
  stage integer not null check (stage between 1 and 6),
  author_id uuid references users(id),
  note_text text not null,
  created_at timestamptz default now()
);

-- PERFORMANCE REVIEWS
create table performance_review_cycles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  cadence text check (cadence in ('quarterly', 'biannual')) not null,
  period_start date not null,
  period_end date not null,
  status text check (status in ('draft', 'active', 'closed')) default 'draft',
  created_by uuid references users(id),
  created_at timestamptz default now()
);

create table performance_reviews (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid references performance_review_cycles(id) on delete cascade,
  user_id uuid references users(id) on delete cascade,
  reviewer_id uuid references users(id),
  status text check (status in ('pending', 'in_progress', 'complete')) default 'pending',
  overall_rating integer check (overall_rating between 1 and 5),
  strengths text,
  areas_for_improvement text,
  reviewer_comments text,
  employee_comments text,
  submitted_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create trigger trg_performance_reviews_updated_at before update on performance_reviews
  for each row execute function set_updated_at();

-- GOALS & KPIs
create table employee_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  cycle_id uuid references performance_review_cycles(id),
  title text not null,
  description text,
  target_value numeric,
  current_value numeric default 0,
  unit text,
  status text check (status in ('not_started', 'in_progress', 'complete', 'at_risk')) default 'not_started',
  due_date date,
  created_by uuid references users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create trigger trg_employee_goals_updated_at before update on employee_goals
  for each row execute function set_updated_at();

-- PAYROLL (structured fields, own table for tighter RLS)
create table payroll_info (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade unique,
  salary_amount numeric,
  salary_currency text default 'NGN',
  pay_frequency text check (pay_frequency in ('monthly', 'biweekly', 'weekly')),
  bank_name text,
  bank_account_number text,
  bank_account_name text,
  tax_id text,
  pension_id text,
  updated_at timestamptz default now()
);
create trigger trg_payroll_info_updated_at before update on payroll_info
  for each row execute function set_updated_at();

-- HR COMPLIANCE: document/cert expiry tracking + policy acknowledgment
create table staff_compliance_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  item_type text check (item_type in ('id_document', 'work_permit', 'contract', 'nda', 'certification', 'other')),
  title text not null,
  issue_date date,
  expiry_date date,
  file_url text,
  notes text,
  created_at timestamptz default now()
);

create table policy_acknowledgments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  kb_article_id uuid references kb_articles(id) on delete cascade,
  acknowledged_at timestamptz default now(),
  unique (user_id, kb_article_id)
);

-- RLS
alter table job_openings enable row level security;
alter table candidates enable row level security;
alter table candidate_notes enable row level security;
alter table performance_review_cycles enable row level security;
alter table performance_reviews enable row level security;
alter table employee_goals enable row level security;
alter table payroll_info enable row level security;
alter table staff_compliance_items enable row level security;
alter table policy_acknowledgments enable row level security;

create policy "job openings access" on job_openings
  for all using (
    is_director()
    or current_staff_role() = 'hr_officer'
    or (current_staff_role() = 'veltron_lead' and hiring_manager_id = auth.uid())
  );

create policy "candidates access" on candidates
  for all using (
    is_director()
    or current_staff_role() = 'hr_officer'
    or exists (
      select 1 from job_openings jo
      where jo.id = candidates.job_opening_id
        and current_staff_role() = 'veltron_lead'
        and jo.hiring_manager_id = auth.uid()
    )
  );

create policy "candidate notes access" on candidate_notes
  for all using (
    is_director()
    or current_staff_role() = 'hr_officer'
    or exists (
      select 1 from candidates c
      join job_openings jo on jo.id = c.job_opening_id
      where c.id = candidate_notes.candidate_id
        and current_staff_role() = 'veltron_lead'
        and jo.hiring_manager_id = auth.uid()
    )
  );

create policy "review cycles manage" on performance_review_cycles
  for all using (is_director() or current_staff_role() = 'hr_officer');
create policy "review cycles read" on performance_review_cycles
  for select using (is_staff_member());

create policy "performance reviews read" on performance_reviews
  for select using (is_director() or current_staff_role() = 'hr_officer' or user_id = auth.uid() or reviewer_id = auth.uid());
create policy "performance reviews write" on performance_reviews
  for all using (is_director() or current_staff_role() = 'hr_officer' or reviewer_id = auth.uid());

create policy "employee goals read" on employee_goals
  for select using (is_director() or current_staff_role() = 'hr_officer' or user_id = auth.uid());
create policy "employee goals manage" on employee_goals
  for all using (is_director() or current_staff_role() = 'hr_officer');
create policy "employee goals self update" on employee_goals
  for update using (user_id = auth.uid());

create policy "payroll read" on payroll_info
  for select using (is_director() or current_staff_role() = 'hr_officer' or user_id = auth.uid());
create policy "payroll write" on payroll_info
  for all using (is_director() or current_staff_role() = 'hr_officer');

create policy "compliance items read" on staff_compliance_items
  for select using (is_director() or current_staff_role() = 'hr_officer' or user_id = auth.uid());
create policy "compliance items write" on staff_compliance_items
  for all using (is_director() or current_staff_role() = 'hr_officer');

create policy "policy ack read" on policy_acknowledgments
  for select using (is_director() or current_staff_role() = 'hr_officer' or user_id = auth.uid());
create policy "policy ack self insert" on policy_acknowledgments
  for insert with check (user_id = auth.uid());
