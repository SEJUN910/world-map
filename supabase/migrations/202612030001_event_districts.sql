-- 동네(시·군·구) pages (.omc/plans/district-pages.md).
-- Korean addresses read "<시·도> <시·군·구> …"; the second word is the district when it ends in
-- 시, 군 or 구 ("서울특별시 종로구 …" → 종로구, "경기도 수원시 장안구 …" → 수원시). Sejong has no
-- districts ("세종특별자치시 조치원읍 …") and gets null. Names repeat across 시·도 (중구), so a
-- district is always read together with region_code.
alter table public.events add column district text generated always as (
  case when country_code = 'kr'
    and split_part(regexp_replace(btrim(address), '\s+', ' ', 'g'), ' ', 2) ~ '^[가-힣]{1,10}(시|군|구)$'
  then split_part(regexp_replace(btrim(address), '\s+', ' ', 'g'), ' ', 2) end
) stored;

create index events_country_region_district_idx on public.events (country_code, region_code, district)
  where district is not null;

-- Districts with listed events, like event_regions (published; imported events until they end).
create view public.event_districts with (security_invoker = true) as
select country_code, region_code, min(region) as region, district, count(*)::int as listed
from public.events
where publication_status = 'published' and btrim(region) <> '' and district is not null
  and (source_name is null or end_date >= (now() at time zone timezone)::date)
group by country_code, region_code, district;

grant select on public.event_districts to anon, authenticated;
