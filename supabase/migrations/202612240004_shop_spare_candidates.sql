-- Keep candidate selection behind the authenticated collector claim. Existing
-- browser read policies still hide private items, photos and product results.
alter table shop_internal.runs
  add column candidate_keys text[] not null default '{}',
  add column hidden_attempted int not null default 0;

create or replace function shop_internal.claim(p_key text, p_source text, p_platform text, p_slot int, p_request uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  k text;
  run_id uuid;
  remaining int;
  candidates jsonb := '[]';
begin
  perform shop_internal.authorize(p_key, p_source);
  if p_source = 'cron' then
    -- The same slot key is used for both scheduled delivery and a private catch-up.
    if p_slot is null or p_slot not between 1 and 12
       or extract(hour from now() at time zone 'UTC') <> (array[15,17,19,21,23,1,3,5,7,9,11,13])[p_slot]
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
  if p_source='cron' and p_platform='cloudflare' and remaining > 0 then
    -- Only return key and search term for a bounded set, never the rest of the item.
    select coalesce(jsonb_agg(jsonb_build_object('key',q.id,'keyword',q.keyword)
      order by q.attempted_at nulls first, q.id), '[]'::jsonb) into candidates
    from (
      select i.id,i.keyword,p.attempted_at from public.shop_items i
      left join public.shop_products p on p.item_key=i.id
      where i.status='hidden' and (p.attempted_at is null or p.attempted_at < now()-interval '24 hours')
      order by p.attempted_at nulls first,i.id limit remaining
    ) q;
  end if;
  insert into shop_internal.runs(request_key, source, platform, slot, budget, catch_up, candidate_keys)
    values (k, p_source, p_platform, p_slot, remaining, p_source = 'cron' and p_request is not null,
      array(select c->>'key' from jsonb_array_elements(candidates) c)) returning id into run_id;
  return jsonb_build_object('status','claimed','id',run_id,'budget',remaining,'candidates',candidates);
end;
$$;

create or replace function shop_internal.finish(p_key text, p_id uuid, p_outcome text, p_rows jsonb)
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
      where exists (select 1 from jsonb_array_elements(p_rows) r
          where i.id=r->>'key' and i.keyword=r->>'keyword'
            and i.status = case
              when entry.source='admin_hidden' then 'hidden'
              when entry.source='cron' and r->>'private_candidate'='true'
                and i.id=any(entry.candidate_keys) then 'hidden'
              else 'published' end
            and (entry.source<>'cron' or r->>'private_candidate' is distinct from 'true'
                 or (i.status='hidden' and i.id=any(entry.candidate_keys)))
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
    hidden_attempted=case when entry.source='admin_hidden' then attempts when entry.source='cron'
      then (select count(*) from jsonb_array_elements(p_rows) r where r->>'private_candidate'='true')
      else 0 end,
    failed=failures, saved=case when final_status='store_failed' then 0 else attempts-failures end,
    empty_results=empties, products=hits where id=p_id;
  return jsonb_build_object('status',final_status,'products',hits);
end;
$$;
