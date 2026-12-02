begin;
create table if not exists public.oracle_picks (
  race_id text primary key,
  post_time timestamptz not null,
  locked_at timestamptz not null default clock_timestamp(),
  model text not null,
  pick text[] not null check (cardinality(pick)=3 and pick[1]<>pick[2] and pick[2]<>pick[3] and pick[1]<>pick[3]),
  probability double precision not null check (probability>0 and probability<=1)
);
create table if not exists public.oracle_results (
  race_id text primary key references public.oracle_picks,
  outcomes jsonb not null check(jsonb_typeof(outcomes)='array' and jsonb_array_length(outcomes)>0)
);
create or replace function public.oracle_paper_guard() returns trigger
language plpgsql set search_path='' as $$
begin
  if TG_OP <> 'INSERT' then raise exception 'Immutable paper ledger'; end if;
  if TG_TABLE_NAME = 'oracle_picks' then
    new.locked_at := clock_timestamp();
    if new.post_time <= new.locked_at then raise exception 'Race has started'; end if;
  elsif not exists (select 1 from public.oracle_picks p where p.race_id=new.race_id and p.post_time<=clock_timestamp()) then
    raise exception 'Race has not started';
  end if;
  return new;
end;
$$;
create or replace trigger oracle_lock before insert or update or delete on public.oracle_picks for each row execute function public.oracle_paper_guard();
create or replace trigger oracle_settle before insert or update or delete on public.oracle_results for each row execute function public.oracle_paper_guard();
alter table public.oracle_picks enable row level security;
alter table public.oracle_results enable row level security;
create or replace view public.oracle_open_picks with(security_invoker=true) as
 select p.race_id,p.post_time from public.oracle_picks p left join public.oracle_results r using(race_id)
 where r.race_id is null and p.post_time<=now();
create or replace view public.oracle_history with(security_invoker=true) as
 select p.*,r.outcomes,(select max((o->>'payout')::integer) from jsonb_array_elements(r.outcomes) o where o->'order'=to_jsonb(p.pick)) as hit_payout
 from public.oracle_picks p left join public.oracle_results r using(race_id);
create or replace view public.oracle_performance with(security_invoker=true) as
 select count(*) as fixed,count(outcomes) as settled,count(hit_payout) as hits,100*count(outcomes) as stake,coalesce(sum(hit_payout),0) as payout
 from public.oracle_history;
revoke all on public.oracle_picks,public.oracle_results,public.oracle_open_picks,public.oracle_history,public.oracle_performance from public,anon,authenticated,service_role;
grant select,insert on public.oracle_picks,public.oracle_results to service_role;
grant select on public.oracle_open_picks,public.oracle_history,public.oracle_performance to service_role;
commit;
