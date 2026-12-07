-- LukeMap Church (.omc/plans/christian-map.md): Protestant churches on a map, seeded from
-- OpenStreetMap by a weekly import (service key) and added or corrected through requests
-- that Google members send and an admin approves. Nothing a member sends is public before
-- approval; an approved row is `verified` and the import leaves it alone from then on.

create table public.churches (
  id uuid primary key default gen_random_uuid(),
  country_code text not null check (country_code in ('kr', 'tw', 'fr')),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  denomination text check (denomination in ('presbyterian', 'methodist', 'baptist', 'holiness', 'pentecostal', 'anglican', 'lutheran', 'reformed', 'evangelical', 'other')),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  address text check (char_length(address) <= 300),
  region text check (char_length(region) <= 60),
  website text check (char_length(website) <= 500 and website ~* '^https?://'),
  phone text check (char_length(phone) <= 40),
  service_times text check (char_length(service_times) <= 500),
  source text not null check (source in ('osm', 'member')),
  source_id text check (char_length(source_id) <= 40),
  status text not null default 'published' check (status in ('published', 'hidden')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint churches_osm_id_check check ((source = 'osm') = (source_id is not null))
);
create unique index churches_source_idx on public.churches (source, source_id) where source_id is not null;
create index churches_country_idx on public.churches (country_code, status);

alter table public.churches enable row level security;
revoke all on public.churches from anon, authenticated;
grant select on public.churches to anon, authenticated;
create policy churches_read on public.churches for select to anon, authenticated
  using (status = 'published' or (select public.is_admin()));

-- ---- Requests: a new church, or a correction of one on the map.
create table public.church_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  church_id uuid references public.churches(id) on delete set null,
  kind text not null check (kind in ('new', 'edit')),
  country_code text not null check (country_code in ('kr', 'tw', 'fr')),
  name text not null check (char_length(name) between 1 and 120),
  denomination text check (denomination in ('presbyterian', 'methodist', 'baptist', 'holiness', 'pentecostal', 'anglican', 'lutheran', 'reformed', 'evangelical', 'other')),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  address text not null check (char_length(address) between 1 and 300),
  region text check (char_length(region) <= 60),
  website text check (char_length(website) <= 500 and website ~* '^https?://'),
  phone text check (char_length(phone) <= 40),
  service_times text check (char_length(service_times) <= 500),
  role text not null check (role in ('pastor', 'staff', 'member', 'other')),
  note text check (char_length(note) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text check (char_length(reject_reason) <= 300),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint church_requests_edit_check check (kind = 'new' or church_id is not null or status <> 'pending')
);
create index church_requests_user_idx on public.church_requests (user_id, created_at desc);
create index church_requests_pending_idx on public.church_requests (created_at) where status = 'pending';

alter table public.church_requests enable row level security;
revoke all on public.church_requests from anon, authenticated;
grant select on public.church_requests to authenticated;
create policy church_requests_read on public.church_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- Sent by Google members only, at most 5 a day. Returns the request id.
create function public.submit_church_request(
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
  if p_kind = 'edit' and not exists (select 1 from public.churches where id = p_church and status = 'published') then
    raise exception 'Church not found' using errcode = 'P0001', hint = 'not_found';
  end if;
  insert into public.church_requests (user_id, church_id, kind, country_code, name, denomination, latitude, longitude, address, region, website, phone, service_times, role, note)
  values (auth.uid(), case when p_kind = 'edit' then p_church end, p_kind, p_country, btrim(p_name), nullif(p_denomination, ''),
    p_latitude, p_longitude, btrim(p_address), nullif(btrim(coalesce(p_region, '')), ''), nullif(btrim(coalesce(p_website, '')), ''),
    nullif(btrim(coalesce(p_phone, '')), ''), nullif(btrim(coalesce(p_service_times, '')), ''), p_role, nullif(btrim(coalesce(p_note, '')), ''))
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.submit_church_request(text, uuid, text, text, text, double precision, double precision, text, text, text, text, text, text, text) from public;
grant execute on function public.submit_church_request(text, uuid, text, text, text, double precision, double precision, text, text, text, text, text, text, text) to authenticated;

-- Admin: approve (creates or updates the church, verified) or reject with a reason.
create function public.admin_review_church_request(p_request uuid, p_approve boolean, p_reason text default null) returns uuid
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
    update public.churches set name = r.name, denomination = r.denomination, latitude = r.latitude, longitude = r.longitude,
      address = r.address, region = coalesce(r.region, region), website = r.website, phone = r.phone, service_times = r.service_times,
      status = 'published', verified_at = now(), updated_at = now()
    where id = r.church_id returning id into target;
  else
    insert into public.churches (country_code, name, denomination, latitude, longitude, address, region, website, phone, service_times, source, verified_at)
    values (r.country_code, r.name, r.denomination, r.latitude, r.longitude, r.address, r.region, r.website, r.phone, r.service_times, 'member', now())
    returning id into target;
  end if;
  update public.church_requests set status = 'approved', church_id = target, reviewed_at = now() where id = r.id;
  return target;
end;
$$;
revoke all on function public.admin_review_church_request(uuid, boolean, text) from public;
grant execute on function public.admin_review_church_request(uuid, boolean, text) to authenticated;

-- Admin: hide a church (a wrong or non-Protestant row from the import) or show it again.
create function public.admin_set_church_status(p_church uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = 'P0001', hint = 'admin_required'; end if;
  if p_status not in ('published', 'hidden') then raise exception 'Bad status' using errcode = 'P0001', hint = 'bad_status'; end if;
  -- verified: the weekly import will not publish it again.
  update public.churches set status = p_status, verified_at = now(), updated_at = now() where id = p_church;
end;
$$;
revoke all on function public.admin_set_church_status(uuid, text) from public;
grant execute on function public.admin_set_church_status(uuid, text) to authenticated;
