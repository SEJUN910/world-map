-- Stricter district rule (review of 202612030001): the first address word must be a 시·도
-- ("서울특별시", "경기도", or a short form like "서울" / "서울시"), and the second word must not itself be a
-- 시·도 or a "…도시" place ("대한민국 서울특별시 …", "인천 송도국제도시 …" gave wrong districts).
-- A stored generated column cannot be altered, so the view and the column are re-created.
drop view public.event_districts;
drop index if exists public.events_country_region_district_idx;
alter table public.events drop column district;
alter table public.events add column district text generated always as (
  case when country_code = 'kr'
    and split_part(regexp_replace(btrim(address), '\s+', ' ', 'g'), ' ', 1)
      ~ '^([가-힣]+(도|특별시|광역시|특별자치시)|(서울|부산|대구|인천|광주|대전|울산|세종)시?|경기|강원|충북|충남|전북|전남|경북|경남|제주)$'
    and split_part(regexp_replace(btrim(address), '\s+', ' ', 'g'), ' ', 2) ~ '^[가-힣]{1,10}(시|군|구)$'
    and split_part(regexp_replace(btrim(address), '\s+', ' ', 'g'), ' ', 2) !~ '(특별시|광역시|특별자치시|도시)$'
  then split_part(regexp_replace(btrim(address), '\s+', ' ', 'g'), ' ', 2) end
) stored;
create index events_country_region_district_idx on public.events (country_code, region_code, district)
  where district is not null;
create view public.event_districts with (security_invoker = true) as
select country_code, region_code, min(region) as region, district, count(*)::int as listed
from public.events
where publication_status = 'published' and btrim(region) <> '' and district is not null
  and (source_name is null or end_date >= (now() at time zone timezone)::date)
group by country_code, region_code, district;
grant select on public.event_districts to anon, authenticated;
