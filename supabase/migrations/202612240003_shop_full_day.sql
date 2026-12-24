-- Keep the original six KST slots and add noon through 22:10.
-- No extra quota for catch-up. A unique request key prevents replay per day and slot.
alter table shop_internal.runs
  drop constraint runs_slot_check,
  add constraint runs_slot_check check (slot between 1 and 12),
  add column catch_up boolean not null default false;

create or replace function shop_internal.claim(p_key text, p_source text, p_platform text, p_slot int, p_request uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  k text;
  run_id uuid;
  remaining int;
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
  insert into shop_internal.runs(request_key, source, platform, slot, budget, catch_up)
    values (k, p_source, p_platform, p_slot, remaining, p_source = 'cron' and p_request is not null) returning id into run_id;
  return jsonb_build_object('status','claimed','id',run_id,'budget',remaining);
end;
$$;
