-- LukeMap Church: addresses looked up from a church's position (reverse geocoding by
-- scripts/fill-church-addresses.mjs) for churches whose OpenStreetMap entry has none.
-- Kept apart from `address`, which the weekly import rewrites from OSM, so they are not
-- erased. '' = looked up, nothing close enough. The import (church-osm-lib.mjs churchSql,
-- import-osm-churches.mjs) and an approved edit clear it when the church moves > ~50 m.

alter table public.churches add column geo_address text check (char_length(geo_address) <= 300);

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
      verified_at = now(), updated_at = now(),
      -- Moved more than about 50 m: the looked-up address no longer fits.
      geo_address = case when abs(latitude - r.latitude) > 0.0005 or abs(longitude - r.longitude) > 0.0005 then null else geo_address end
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
