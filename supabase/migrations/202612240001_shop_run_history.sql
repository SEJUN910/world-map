-- Additive. The existing Vercel writer can continue until its code is upgraded.
create schema shop_internal;
revoke all on schema shop_internal from public;
grant usage on schema shop_internal to anon, authenticated;

create table shop_internal.runs (
  id uuid primary key default gen_random_uuid(),
  request_key text not null unique,
  source text not null check (source in ('cron','admin_public','admin_hidden')),
  platform text not null check (platform in ('cloudflare','vercel','local')),
  slot smallint check (slot between 1 and 6),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in
    ('running','unknown','success','empty','no_target','budget','partial','failed','stopped','read_failed','missing_keys','store_failed')),
  budget int not null,
  attempted int not null default 0,
  failed int not null default 0,
  saved int not null default 0,
  empty_results int not null default 0,
  products int not null default 0
);
alter table shop_internal.runs enable row level security;
revoke all on shop_internal.runs from public, anon, authenticated;
create unique index shop_single_active on shop_internal.runs ((true)) where status = 'running';
create index shop_recent_runs on shop_internal.runs(started_at desc);

-- Public entry points are invokers. Only these narrowly scoped private routines
-- access the ledger, and they recheck credentials even when called directly.
create function shop_internal.authorize(p_key text, p_source text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if p_key is null or not exists (
    select 1 from public.analytics_settings where write_key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')
  ) or (p_source <> 'cron' and public.is_admin() is not true) then
    raise insufficient_privilege using message = 'Shop writer required';
  end if;
end;
$$;
revoke all on function shop_internal.authorize(text,text) from public, anon, authenticated;

create function shop_internal.claim(p_key text, p_source text, p_platform text, p_slot int, p_request uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  k text;
  run_id uuid;
  remaining int;
begin
  perform shop_internal.authorize(p_key, p_source);
  if p_source = 'cron' then
    -- Vercel Hobby can run anywhere in the scheduled UTC hour. Never assign
    -- a late retry to a different slot. The key is independent of platform.
    if p_slot is null or p_slot not between 1 and 6
       or extract(hour from now() at time zone 'UTC') <> (array[15,17,19,21,23,1])[p_slot]
    then return jsonb_build_object('status','wrong_slot'); end if;
    k := 'cron/' || to_char(now() at time zone 'Asia/Seoul','YYYY-MM-DD') || '/' || p_slot;
  elsif p_source in ('admin_public','admin_hidden') and p_request is not null and p_slot is null then
    k := 'manual/' || p_request;
  else
    raise exception 'Invalid shop run';
  end if;

  perform pg_advisory_xact_lock(20261224,1);
  delete from shop_internal.runs where started_at < now() - interval '90 days';
  update shop_internal.runs set status='unknown', finished_at=now()
    where status='running' and started_at < now() - interval '10 minutes';
  if exists(select 1 from shop_internal.runs where request_key=k) then
    return jsonb_build_object('status','duplicate');
  end if;
  if exists(select 1 from shop_internal.runs where status='running') then
    return jsonb_build_object('status','busy');
  end if;

  -- Reserve the full allowance after an interrupted request. Count hidden
  -- and public calls together, including repeat searches of the same item.
  select greatest(0, (case when p_source='cron' then 8 else 10 end) - coalesce(sum(
    case when status='unknown' then budget else attempted end),0))
  into remaining from shop_internal.runs where finished_at >= now() - interval '65 minutes';
  insert into shop_internal.runs(request_key, source, platform, slot, budget)
    values (k, p_source, p_platform, p_slot, remaining) returning id into run_id;
  return jsonb_build_object('status','claimed','id',run_id,'budget',remaining);
end;
$$;

create function shop_internal.finish(p_key text, p_id uuid, p_outcome text, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  entry shop_internal.runs%rowtype;
  attempts int;
  failures int;
  empties int;
  hits int;
  affected int;
  final_status text;
begin
  select * into entry from shop_internal.runs where id=p_id for update;
  if not found then raise exception 'Unknown shop run'; end if;
  perform shop_internal.authorize(p_key, entry.source);
  if entry.status <> 'running' or entry.started_at < now() - interval '10 minutes' then
    raise exception 'Shop run closed or expired';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or p_outcome is null or
    p_outcome not in ('completed','stopped','no_target','budget','read_failed','missing_keys')
    then raise exception 'Invalid completion'; end if;
  attempts := jsonb_array_length(p_rows);
  if attempts > entry.budget or (attempts > 0) <> (p_outcome in ('completed','stopped')) then
    raise exception 'Invalid shop attempt count';
  end if;
  select count(*) filter (where r->>'error' is not null),
    count(*) filter (where r->>'error' is null and r->'results'='[]'::jsonb),
    coalesce(sum(jsonb_array_length(r->'results')) filter (where r->>'error' is null),0)
  into failures,empties,hits from jsonb_array_elements(p_rows) r;

  final_status := case when p_outcome <> 'completed' then p_outcome
    when failures=attempts then 'failed' when failures>0 then 'partial'
    when empties=attempts then 'empty' else 'success' end;
  if attempts > 0 then
    -- A changed keyword, status or constraint rolls back the entire batch.
    -- Keep the error receipt without recording any raw payload or exception.
    begin
      perform i.id from public.shop_items i
      where i.status = case when entry.source='admin_hidden' then 'hidden' else 'published' end
        and exists (select 1 from jsonb_array_elements(p_rows) r
          where i.id=r->>'key' and i.keyword=r->>'keyword'
            and (r->>'error' is not null or jsonb_typeof(r->'results')='array'))
      order by i.id for update of i;
      get diagnostics affected = row_count;
      if affected <> attempts then raise exception 'Shop selection changed'; end if;
      affected := public.store_shop_products(p_key, p_rows);
      if affected is distinct from attempts then raise exception 'Incomplete store'; end if;
    exception when others then
      final_status := 'store_failed';
      hits := 0;
      empties := 0;
    end;
  end if;
  update shop_internal.runs set status=final_status, finished_at=now(), attempted=attempts,
    failed=failures, saved=case when final_status='store_failed' then 0 else attempts-failures end,
    empty_results=empties, products=hits where id=p_id;
  return jsonb_build_object('status',final_status,'products',hits);
end;
$$;

create function public.claim_shop_run(p_key text, p_source text, p_platform text, p_slot int, p_request uuid)
returns jsonb language sql security invoker set search_path = '' as $$
  select shop_internal.claim(p_key,p_source,p_platform,p_slot,p_request);
$$;
create function public.finish_shop_run(p_key text, p_id uuid, p_outcome text, p_rows jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select shop_internal.finish(p_key,p_id,p_outcome,p_rows);
$$;

revoke all on function shop_internal.claim(text,text,text,int,uuid), shop_internal.finish(text,uuid,text,jsonb),
  public.claim_shop_run(text,text,text,int,uuid), public.finish_shop_run(text,uuid,text,jsonb) from public, anon, authenticated;
grant execute on function shop_internal.claim(text,text,text,int,uuid), shop_internal.finish(text,uuid,text,jsonb),
  public.claim_shop_run(text,text,text,int,uuid), public.finish_shop_run(text,uuid,text,jsonb) to anon, authenticated;

create policy shop_admin_history on shop_internal.runs for select to authenticated using ((select public.is_admin()));
grant select (source,platform,slot,started_at,finished_at,status,attempted,failed,saved,empty_results,products)
  on shop_internal.runs to authenticated;
create function public.admin_shop_runs()
returns table (source text, platform text, slot smallint, started_at timestamptz, finished_at timestamptz,
  status text, attempted int, failed int, saved int, empty_results int, products int)
language sql stable security invoker set search_path = '' as $$
  select r.source,r.platform,r.slot,r.started_at,r.finished_at,r.status,r.attempted,r.failed,r.saved,r.empty_results,r.products
  from shop_internal.runs r order by r.started_at desc limit 20;
$$;
revoke all on function public.admin_shop_runs() from public, anon;
grant execute on function public.admin_shop_runs() to authenticated;
