create table if not exists public.rate_limit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  created_at timestamptz not null default now()
);
alter table public.rate_limit_log enable row level security;
create index if not exists idx_rate_limit_created_at on public.rate_limit_log(created_at desc);

create or replace function public.reserve_review(reviewer uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  total integer;
  personal integer;
begin
  perform pg_advisory_xact_lock(482614783);
  delete from public.rate_limit_log where created_at < now() - interval '1 hour';
  select count(*), count(*) filter (where user_id = reviewer)
    into total, personal from public.rate_limit_log where created_at >= now() - interval '1 minute';
  if personal >= 10 or total >= 50 then return false; end if;
  insert into public.rate_limit_log(user_id) values (reviewer);
  return true;
end;
$$;
revoke all on function public.reserve_review(uuid) from public, anon, authenticated;
grant execute on function public.reserve_review(uuid) to service_role;
