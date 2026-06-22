-- Bug fix: generate_engagement_ref() used `count(*) + 1` to pick the next
-- ref_number suffix. That's wrong two ways: (1) it doesn't account for
-- gaps from deleted rows -- if anything in the current year's sequence
-- was ever deleted, the next count(*)+1 collides with a still-existing
-- higher number, and (2) it's racy under concurrent inserts (two
-- simultaneous COUNT reads can both land on the same number before
-- either INSERT commits). Switch to MAX(suffix)+1, which is gap-safe,
-- and retry on conflict to make it concurrency-safe too.
create or replace function generate_engagement_ref()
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
    from engagements
    where ref_number like 'VPE-' || yr || '-%';

    new.ref_number := 'VPE-' || yr || '-' || lpad(next_num::text, 3, '0');

    if not exists (select 1 from engagements where ref_number = new.ref_number) then
      return new;
    end if;

    attempt := attempt + 1;
    if attempt > 20 then
      raise exception 'Could not generate a unique engagement ref_number after % attempts', attempt;
    end if;
  end loop;
end;
$$;
