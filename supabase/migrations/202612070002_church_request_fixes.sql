-- LukeMap Church fixes after review (202612070001_churches.sql):
-- 1. An edit request may leave the address empty (many imported churches have none); a new
--    church still needs one. Approving such an edit keeps the church's address.
-- 2. Approving an edit no longer publishes a church an admin hid in the meantime.
-- 3. A request's spot must fit its country (the map bounds in src/lib/countries.ts; an edit may
--    also stay near the church, e.g. France's overseas churches), and an edit names a church of
--    that country, also when the RPC is called directly.

alter table public.church_requests alter column address drop not null;

create or replace function public.submit_church_request(
  p_kind text, p_church uuid, p_country text, p_name text, p_denomination text,
  p_latitude double precision, p_longitude double precision, p_address text, p_region text,
  p_website text, p_phone text, p_service_times text, p_role text, p_note text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  if not public.is_member() then raise exception 'Members only' using errcode = 'P0001', hint = 'member_required'; end if;
  perform pg_advisory_xact_lock(hashtextextended('church_requests:' || auth.uid()::text, 0));
  if (select count(*) from public.church_requests where user_id = auth.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Too many requests' using errcode = 'P0001', hint = 'rate_limited';
  end if;
  if p_kind = 'edit' and not exists (select 1 from public.churches where id = p_church and status = 'published' and country_code = p_country) then
    raise exception 'Church not found' using errcode = 'P0001', hint = 'not_found';
  end if;
  if not (case p_country
      when 'kr' then p_longitude between 124 and 132 and p_latitude between 33 and 39
      when 'tw' then p_longitude between 118 and 123 and p_latitude between 21.8 and 26.5
      when 'fr' then p_longitude between -5.5 and 9.8 and p_latitude between 41.3 and 51.2
      else false end)
    and not (p_kind = 'edit' and exists (select 1 from public.churches where id = p_church
      and abs(latitude - p_latitude) <= 0.3 and abs(longitude - p_longitude) <= 0.4)) then
    raise exception 'Outside the country' using errcode = 'P0001', hint = 'outside';
  end if;
  if p_kind = 'new' and btrim(coalesce(p_address, '')) = '' then
    raise exception 'Address required' using errcode = 'P0001', hint = 'address_required';
  end if;
  insert into public.church_requests (user_id, church_id, kind, country_code, name, denomination, latitude, longitude, address, region, website, phone, service_times, role, note)
  values (auth.uid(), case when p_kind = 'edit' then p_church end, p_kind, p_country, btrim(p_name), nullif(p_denomination, ''),
    p_latitude, p_longitude, nullif(btrim(coalesce(p_address, '')), ''), nullif(btrim(coalesce(p_region, '')), ''), nullif(btrim(coalesce(p_website, '')), ''),
    nullif(btrim(coalesce(p_phone, '')), ''), nullif(btrim(coalesce(p_service_times, '')), ''), p_role, nullif(btrim(coalesce(p_note, '')), ''))
  returning id into new_id;
  return new_id;
end;
$$;

create or replace function public.admin_review_church_request(p_request uuid, p_approve boolean, p_reason text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.church_requests; target uuid;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = 'P0001', hint = 'admin_required'; end if;
  select * into r from public.church_requests where id = p_request for update;
  if not found or r.status <> 'pending' then raise exception 'Request not pending' using errcode = 'P0001', hint = 'not_pending'; end if;
  if not p_approve then
    update public.church_requests set status = 'rejected', reject_reason = nullif(btrim(coalesce(p_reason, '')), ''), reviewed_at = now() where id = r.id;
    return null;
  end if;
  if r.kind = 'edit' and r.church_id is not null and exists (select 1 from public.churches where id = r.church_id) then
    -- The church's status stays as it is: a hidden church is not shown again by an edit.
    update public.churches set name = r.name, denomination = r.denomination, latitude = r.latitude, longitude = r.longitude,
      address = coalesce(r.address, address), region = coalesce(r.region, region), website = r.website, phone = r.phone, service_times = r.service_times,
      verified_at = now(), updated_at = now()
    where id = r.church_id returning id into target;
  else
    if r.address is null then raise exception 'Address required' using errcode = 'P0001', hint = 'address_required'; end if;
    insert into public.churches (country_code, name, denomination, latitude, longitude, address, region, website, phone, service_times, source, verified_at)
    values (r.country_code, r.name, r.denomination, r.latitude, r.longitude, r.address, r.region, r.website, r.phone, r.service_times, 'member', now())
    returning id into target;
  end if;
  update public.church_requests set status = 'approved', church_id = target, reviewed_at = now() where id = r.id;
  return target;
end;
$$;

-- 4. Supabase's default privileges also granted these to anon directly (revoking from public
--    did not remove that). The functions refuse non-members anyway; now anon cannot call them.
revoke execute on function public.submit_church_request(text, uuid, text, text, text, double precision, double precision, text, text, text, text, text, text, text) from anon;
revoke execute on function public.admin_review_church_request(uuid, boolean, text) from anon;
revoke execute on function public.admin_set_church_status(uuid, text) from anon;
