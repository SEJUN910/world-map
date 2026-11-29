-- "지금 가기 좋은" (good to go now, weather-aware) and "지금 인기" (popular now)
-- (.omc/plans/now-picks-weather.md).
--   * weather_daily: Open-Meteo daily forecast per 0.5° cell, written by the
--     daily cron (/api/cron/weather) through store_weather (analytics key);
--   * weather_cells: the cells that listed events sit in (what the cron fetches);
--   * now_picks / popular_now: ids plus short reason codes only.
--   * analytics via also accepts 'now' and 'popular'; the admin summary reports
--     sessions per via.

create table public.weather_daily (
  cell_lat numeric(5, 1) not null check (cell_lat between -90 and 90),
  cell_lon numeric(5, 1) not null check (cell_lon between -180 and 180),
  day date not null,
  weather_code smallint not null check (weather_code between 0 and 99),
  temp_max numeric(4, 1),
  temp_min numeric(4, 1),
  precip_prob smallint check (precip_prob between 0 and 100),
  fetched_at timestamptz not null default now(),
  primary key (cell_lat, cell_lon, day)
);
alter table public.weather_daily enable row level security;
-- Public forecast data; readable by everyone, written only through store_weather.
create policy weather_daily_read on public.weather_daily for select to anon, authenticated using (true);
revoke insert, update, delete on public.weather_daily from anon, authenticated;

-- 0.5° grid (about 55 km): one forecast serves every event in the cell.
create function public.weather_cell(p_value double precision)
returns numeric language sql immutable set search_path = '' as $$ select round((p_value * 2)::numeric) / 2 $$;

-- Cells of events listed now or within two weeks, at most 200.
create function public.weather_cells()
returns table(cell_lat numeric, cell_lon numeric) language sql stable security definer set search_path = '' as $$
  select distinct public.weather_cell(e.latitude), public.weather_cell(e.longitude)
  from public.events e
  where e.publication_status = 'published' and e.event_status <> 'cancelled'
    and coalesce(e.end_date, e.start_date) >= current_date - 1
    and coalesce(e.start_date, current_date) <= current_date + 14
  order by 1, 2
  limit 200
$$;
revoke all on function public.weather_cells() from public;
grant execute on function public.weather_cells() to anon, authenticated;

-- Upsert forecast rows (jsonb array of {lat, lon, day, code, tmax, tmin, pop}) and
-- drop days older than a week. Needs the analytics write key (server only).
create function public.store_weather(p_key text, p_rows jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare stored integer;
begin
  if p_key is null or not exists (select 1 from public.analytics_settings where write_key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')) then
    raise insufficient_privilege using message = 'Analytics key required';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 5000 then raise exception 'Invalid weather rows'; end if;
  insert into public.weather_daily(cell_lat, cell_lon, day, weather_code, temp_max, temp_min, precip_prob, fetched_at)
  select (r->>'lat')::numeric, (r->>'lon')::numeric, (r->>'day')::date, (r->>'code')::smallint,
    (r->>'tmax')::numeric, (r->>'tmin')::numeric, (r->>'pop')::smallint, now()
  from jsonb_array_elements(p_rows) r
  where r->>'code' is not null
  on conflict (cell_lat, cell_lon, day) do update set weather_code = excluded.weather_code, temp_max = excluded.temp_max,
    temp_min = excluded.temp_min, precip_prob = excluded.precip_prob, fetched_at = excluded.fetched_at;
  get diagnostics stored = row_count;
  delete from public.weather_daily where day < current_date - 7;
  return stored;
end;
$$;
revoke all on function public.store_weather(text, jsonb) from public;
grant execute on function public.store_weather(text, jsonb) to anon, authenticated;

-- Indoor / outdoor guess: festivals and outdoor words → outdoor; exhibitions and
-- performances otherwise indoor; the rest unknown.
create function public.event_setting(e public.events)
returns text language sql stable set search_path = '' as $$
  select case
    when e.category = 'festival' or e.tags && array['night', 'market']
      or concat_ws(' ', e.title, e.venue) ~* '(공원|광장|해변|해수욕장|거리|야외|숲|정원|강변|호수|市集|夜市|公園|海灘|parc|jardin|plein air|en plein air|marché|plage|quai)'
      then 'outdoor'
    when e.category in ('exhibition', 'performance') then 'indoor'
    else 'unknown' end
$$;

-- Popularity signal per event over the last 14 days: view sessions + 2 × outbound
-- clicks + 3 × saves.
create function public.popularity_signal(p_country text, p_today date)
returns table(event_id uuid, signal numeric) language sql stable security definer set search_path = '' as $$
  with c as (select id from public.suggestion_candidates(p_country, p_today)),
  h as (
    select h.event_id, count(distinct h.session_hash) filter (where h.kind = 'event_view') + 2 * count(*) filter (where h.kind = 'outbound') as s
    from public.analytics_hits h
    where h.kind in ('event_view', 'outbound') and h.occurred_at >= now() - interval '14 days' and h.event_id in (select id from c)
    group by h.event_id
  ),
  sv as (
    select s.event_id, 3 * count(*) as s from public.saved_events s
    where s.created_at >= now() - interval '14 days' and s.event_id in (select id from c) group by s.event_id
  )
  select coalesce(h.event_id, sv.event_id), (coalesce(h.s, 0) + coalesce(sv.s, 0))::numeric
  from h full join sv on sv.event_id = h.event_id
$$;
revoke all on function public.popularity_signal(text, date) from public, anon, authenticated;

-- Good to go now: open today or this weekend (p_today .. p_until), scored
--   0.45 timeliness  open today 1 (+0.1 ending within a day) · weekend only 0.8
--   0.30 weather     outdoor: clear & 5–28° 1, clear otherwise 0.5, cloudy 0.6, wet/≥60% rain 0.1
--                    indoor: wet, ≥31° or ≤0° 1, otherwise 0.6 · unknown or no fresh forecast 0.5
--   0.15 popularity  ln(1 + signal) / max
-- Weather is the event's cell on its first open day in the window; forecasts
-- fetched more than 30 hours ago are ignored. Returns reason codes for badges:
-- when: today_last | today | weekend · weather: clear | cloudy | wet | hot | cold | null.
create function public.now_picks(p_country text, p_today date, p_until date, p_limit integer default 10)
returns table(id uuid, when_code text, weather text, temp_max numeric, setting text)
language sql stable security definer set search_path = '' as $$
  with c as materialized (
    select e.*, greatest(coalesce(e.start_date, p_today), p_today) as first_day, coalesce(e.end_date, e.start_date) as last_day,
      public.event_setting(e) as setting
    from public.suggestion_candidates(p_country, p_today) e
    where e.start_date is not null and e.start_date <= p_until and coalesce(e.end_date, e.start_date) >= p_today
  ),
  pop as (select * from public.popularity_signal(p_country, p_today)),
  w as (
    select c.id, d.weather_code, d.temp_max, d.precip_prob
    from c join public.weather_daily d
      on d.cell_lat = public.weather_cell(c.latitude) and d.cell_lon = public.weather_cell(c.longitude) and d.day = c.first_day
    where d.fetched_at >= now() - interval '30 hours'
  ),
  s as (
    select c.id, c.setting, c.end_date, c.start_date,
      case when c.first_day = p_today then (case when c.last_day <= p_today + 1 then 'today_last' else 'today' end) else 'weekend' end as when_code,
      case when w.weather_code is null then null
        when w.weather_code >= 51 or coalesce(w.precip_prob, 0) >= 60 then 'wet'
        when w.temp_max >= 31 then 'hot'
        when w.temp_max <= 0 then 'cold'
        when w.weather_code <= 1 then 'clear'
        else 'cloudy' end as weather,
      w.temp_max,
      coalesce(ln(1 + pop.signal) / nullif(ln(1 + max(pop.signal) over ()), 0), 0) as popularity,
      (coalesce(c.source_image_url, '') <> '' or exists (select 1 from public.event_images i where i.event_id = c.id)) as has_poster
    from c left join w on w.id = c.id left join pop on pop.event_id = c.id
  ),
  scored as (
    select s.*,
      0.45 * (case when when_code = 'weekend' then 0.8 else 1.0 end + case when when_code = 'today_last' then 0.1 else 0 end)
      + 0.30 * case
          when weather is null or setting = 'unknown' then 0.5
          when setting = 'outdoor' then case weather when 'clear' then (case when temp_max between 5 and 28 then 1.0 else 0.5 end) when 'cloudy' then 0.6 when 'wet' then 0.1 else 0.3 end
          else case when weather in ('wet', 'hot', 'cold') then 1.0 else 0.6 end end
      + 0.15 * popularity as score
    from s
  )
  select id, when_code, weather, temp_max, setting from scored
  order by score desc, has_poster desc, coalesce(end_date, start_date), id
  limit greatest(1, least(coalesce(p_limit, 10), 20))
$$;
revoke all on function public.now_picks(text, date, date, integer) from public;
grant execute on function public.now_picks(text, date, date, integer) to anon, authenticated;

-- Popular now: only when the country has enough signal (sum ≥ 30 and at least
-- three events with any), otherwise nothing.
create function public.popular_now(p_country text, p_today date, p_limit integer default 10)
returns setof uuid language sql stable security definer set search_path = '' as $$
  with pop as (select * from public.popularity_signal(p_country, p_today) where signal > 0)
  select event_id from pop
  where (select sum(signal) from pop) >= 30 and (select count(*) from pop) >= 3
  order by signal desc, event_id
  limit greatest(1, least(coalesce(p_limit, 10), 20))
$$;
revoke all on function public.popular_now(text, date, integer) from public;
grant execute on function public.popular_now(text, date, integer) to anon, authenticated;

-- Event views opened from the strips.
alter table public.analytics_hits drop constraint analytics_hits_via_check;
alter table public.analytics_hits add constraint analytics_hits_via_check check (via in ('suggestion', 'now', 'popular'));

-- Admin summary: sessions that opened an event from each strip ('picks': {via: sessions}).
-- Otherwise the same functions as 202611300001.
create or replace function public.analytics_window_metrics(p_from timestamptz, p_to timestamptz)
returns table(metric text, dim1 text, dim2 text, value bigint)
language sql stable security definer set search_path = '' as $$
  with h as materialized (select * from public.analytics_hits where occurred_at >= p_from and occurred_at < p_to),
  v as (select * from h where kind in ('page_view', 'event_view')),
  q as (
    select search_query, count(distinct session_hash) as sessions, count(*) as searches, sum(result_count) as results,
      count(distinct session_hash) filter (where result_count = 0) as zero
    from h where kind = 'search' group by search_query
  ),
  qs as (select q.*, row_number() over (order by sessions desc, search_query) as rn, row_number() over (order by zero desc, search_query) as zrn from q),
  r as (select referrer_host, count(distinct session_hash) as sessions from h where kind = 'page_view' group by referrer_host),
  rs as (select r.*, row_number() over (order by sessions desc, referrer_host) as rn from r)
  select 'page_views'::text, ''::text, ''::text, count(*) from h where kind = 'page_view'
  union all select 'event_views', '', '', count(*) from h where kind = 'event_view'
  union all select 'visitors', '', '', count(distinct visitor_hash) from v
  union all select 'sessions', '', '', count(distinct session_hash) from v
  union all select 'event_view_sessions', '', '', count(distinct session_hash) from h where kind = 'event_view'
  union all select 'outbound', '', '', count(*) from h where kind = 'outbound'
  union all select 'outbound_sessions', '', '', count(distinct session_hash) from h where kind = 'outbound'
  union all select 'visitor_country', coalesce(visitor_country, ''), '', count(*) from h where kind = 'page_view' group by 2
  union all select 'device', coalesce(device, ''), '', count(*) from h where kind = 'page_view' group by 2
  union all select 'locale', locale, '', count(*) from h where kind = 'page_view' group by 2
  union all select 'content_country', coalesce(country_code, ''), kind, count(*) from v group by 2, 3
  union all select 'referrer', case when rn <= 100 then referrer_host else '(other)' end, '', sum(sessions)::bigint from rs group by 2
  union all select 'event_views_by_event', event_id::text, '', count(*) from h where kind = 'event_view' group by 2
  union all select 'outbound_by_event', event_id::text, '', count(*) from h where kind = 'outbound' group by 2
  union all select 'search_sessions', case when rn <= 200 then search_query else '(other)' end, '', sum(sessions)::bigint from qs group by 2
  union all select 'search_count', case when rn <= 200 then search_query else '(other)' end, '', sum(searches)::bigint from qs group by 2
  union all select 'search_results', case when rn <= 200 then search_query else '(other)' end, '', sum(results)::bigint from qs group by 2
  union all select 'search_zero', case when zrn <= 200 then search_query else '(other)' end, '', sum(zero)::bigint from qs where zero > 0 group by 2
  union all select 'filter', filter_key, filter_value, count(*) from h where kind = 'filter' group by 2, 3
  union all select 'link', link_type, coalesce(link_service, ''), count(*) from h where kind = 'outbound' group by 2, 3
  union all select 'zero_search_sessions', '', '', count(distinct session_hash) from h where kind = 'search' and result_count = 0
  union all select 'suggestion_sessions', '', '', count(distinct session_hash) from h where kind = 'event_view' and via = 'suggestion'
  union all select 'via_sessions', via, '', count(distinct session_hash) from h where kind = 'event_view' and via is not null group by 2
$$;
revoke all on function public.analytics_window_metrics(timestamptz, timestamptz) from public, anon, authenticated;

create or replace function public.admin_analytics_summary(p_days integer default 30, p_retention_days integer default 90)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  since date; since_at timestamptz; until_at timestamptz; exact boolean; result jsonb;
begin
  if not public.is_admin() then
    raise insufficient_privilege using message = 'Admin only';
  end if;
  if p_days is null or p_days not in (7, 30, 90) then raise exception 'Invalid date range'; end if;
  since := today - (p_days - 1);
  since_at := since::timestamp at time zone 'Asia/Seoul';
  until_at := (today + 1)::timestamp at time zone 'Asia/Seoul';
  exact := p_days <= coalesce(p_retention_days, 90);

  with days as (select since + i as day from generate_series(0, p_days - 1) as g(i)),
  rolled as (select a.day from public.analytics_daily a where a.metric = 'rolled_up' and a.day >= since and a.day < today),
  m as materialized (
    select a.day, a.metric, a.dim1, a.dim2, a.value from public.analytics_daily a
      where a.day in (select day from rolled) and a.metric <> 'rolled_up'
    union all
    select d.day, x.metric, x.dim1, x.dim2, x.value from days d
      cross join lateral public.analytics_window_metrics(d.day::timestamp at time zone 'Asia/Seoul', (d.day + 1)::timestamp at time zone 'Asia/Seoul') x
      where d.day not in (select day from rolled) and x.value > 0
  ),
  t as (select metric, dim1, dim2, sum(value)::bigint as value from m group by metric, dim1, dim2),
  per_day as (
    select d.day,
      coalesce(sum(m.value) filter (where m.metric = 'visitors'), 0) as visitors,
      coalesce(sum(m.value) filter (where m.metric = 'page_views'), 0) as page_views,
      coalesce(sum(m.value) filter (where m.metric = 'event_views'), 0) as event_views,
      coalesce(sum(m.value) filter (where m.metric = 'outbound'), 0) as outbound
    from days d left join m on m.day = d.day group by d.day
  ),
  ev as (
    select dim1 as id,
      coalesce(sum(value) filter (where metric = 'event_views_by_event'), 0) as views,
      coalesce(sum(value) filter (where metric = 'outbound_by_event'), 0) as outbound
    from t where metric in ('event_views_by_event', 'outbound_by_event') group by dim1
  ),
  top_events as (
    select ev.id, e.title, e.country_code, ev.views, ev.outbound
    from ev join public.events e on e.id::text = ev.id
    order by ev.views desc, ev.outbound desc, ev.id limit 20
  ),
  searches as (
    select dim1 as query,
      coalesce(sum(value) filter (where metric = 'search_sessions'), 0) as sessions,
      coalesce(sum(value) filter (where metric = 'search_count'), 0) as searches,
      coalesce(sum(value) filter (where metric = 'search_results'), 0) as results
    from t where metric in ('search_sessions', 'search_count', 'search_results') group by dim1
  )
  select jsonb_build_object(
    'days', p_days,
    'exact', exact,
    'collectionStart', (select min(day) from m where metric = 'device' and dim1 <> ''),
    'totals', jsonb_build_object(
      'visitors', case when exact then (select count(distinct visitor_hash) from public.analytics_hits where kind in ('page_view', 'event_view') and occurred_at >= since_at and occurred_at < until_at)
        else (select coalesce(sum(value), 0) from t where metric = 'visitors') end,
      'sessions', case when exact then (select count(distinct session_hash) from public.analytics_hits where kind in ('page_view', 'event_view') and occurred_at >= since_at and occurred_at < until_at)
        else (select coalesce(sum(value), 0) from t where metric = 'sessions') end,
      'pageViews', (select coalesce(sum(value), 0) from t where metric = 'page_views'),
      'eventViews', (select coalesce(sum(value), 0) from t where metric = 'event_views'),
      'eventViewSessions', (select coalesce(sum(value), 0) from t where metric = 'event_view_sessions'),
      'outbound', (select coalesce(sum(value), 0) from t where metric = 'outbound'),
      'outboundSessions', (select coalesce(sum(value), 0) from t where metric = 'outbound_sessions')
    ),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('date', day, 'visitors', visitors, 'pageViews', page_views, 'eventViews', event_views, 'outbound', outbound) order by day), '[]'::jsonb) from per_day),
    'visitorCountries', (select coalesce(jsonb_agg(jsonb_build_object('code', nullif(dim1, ''), 'pageViews', value) order by value desc, dim1), '[]'::jsonb)
      from (select dim1, value from t where metric = 'visitor_country' order by value desc, dim1 limit 15) c),
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('device', nullif(dim1, ''), 'pageViews', value) order by value desc, dim1), '[]'::jsonb) from t where metric = 'device'),
    'locales', (select coalesce(jsonb_agg(jsonb_build_object('locale', dim1, 'pageViews', value) order by value desc, dim1), '[]'::jsonb) from t where metric = 'locale'),
    'contentCountries', (select coalesce(jsonb_agg(jsonb_build_object('code', code, 'pageViews', page_views, 'eventViews', event_views) order by page_views + event_views desc, code), '[]'::jsonb)
      from (select dim1 as code, coalesce(sum(value) filter (where dim2 = 'page_view'), 0) as page_views, coalesce(sum(value) filter (where dim2 = 'event_view'), 0) as event_views
        from t where metric = 'content_country' and dim1 <> '' group by dim1) c),
    'referrers', (select coalesce(jsonb_agg(jsonb_build_object('host', dim1, 'sessions', value) order by value desc, dim1), '[]'::jsonb)
      from (select dim1, value from t where metric = 'referrer' order by value desc, dim1 limit 10) r),
    'topEvents', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'title', title, 'countryCode', country_code, 'views', views, 'outbound', outbound) order by views desc, outbound desc, id), '[]'::jsonb) from top_events),
    'searches', (select coalesce(jsonb_agg(jsonb_build_object('query', query, 'sessions', sessions, 'avgResults', round(results::numeric / nullif(searches, 0), 1)) order by sessions desc, query), '[]'::jsonb)
      from (select * from searches where query <> '(other)' order by sessions desc, query limit 20) s),
    'zeroSearches', (select coalesce(jsonb_agg(jsonb_build_object('query', dim1, 'sessions', value) order by value desc, dim1), '[]'::jsonb)
      from (select dim1, value from t where metric = 'search_zero' and dim1 <> '(other)' order by value desc, dim1 limit 20) z),
    'filters', (select coalesce(jsonb_agg(jsonb_build_object('key', dim1, 'value', dim2, 'sessions', value) order by dim1, value desc, dim2), '[]'::jsonb) from t where metric = 'filter'),
    'links', (select coalesce(jsonb_agg(jsonb_build_object('type', dim1, 'service', nullif(dim2, ''), 'clicks', value) order by value desc, dim1, dim2), '[]'::jsonb) from t where metric = 'link'),
    'suggestions', jsonb_build_object(
      'zeroSearchSessions', (select coalesce(sum(value), 0) from t where metric = 'zero_search_sessions'),
      'clickedSessions', (select coalesce(sum(value), 0) from t where metric = 'suggestion_sessions')),
    'picks', (select coalesce(jsonb_object_agg(dim1, value), '{}'::jsonb) from t where metric = 'via_sessions')
  ) into result;
  return result;
end;
$$;
revoke all on function public.admin_analytics_summary(integer, integer) from public, anon;
grant execute on function public.admin_analytics_summary(integer, integer) to authenticated;
