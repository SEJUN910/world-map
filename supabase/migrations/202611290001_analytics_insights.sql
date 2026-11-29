-- Richer anonymous analytics (.omc/plans/admin-analytics.md):
--   * visitor country (Vercel geo header) and device class on every hit;
--   * new kinds: search (normalized query + result count), filter, outbound click;
--   * analytics_daily: a small per-day rollup that keeps history after raw purge
--     and keeps the admin summary fast;
--   * admin_analytics_summary: admin-only (public.is_admin()) read of it all.
-- Still never stored: raw IP, user agent, full URL/query string, account identity.
-- record_analytics (v1) stays so the deployment running before this migration
-- keeps recording; drop it in a later cleanup migration.

alter table public.analytics_hits
  add column visitor_country text check (visitor_country ~ '^[A-Z]{2}$'),
  add column device text check (device in ('mobile', 'tablet', 'desktop')),
  add column search_query text check (char_length(search_query) between 1 and 60),
  add column result_count integer check (result_count >= 0),
  add column filter_key text check (filter_key in ('when', 'category', 'tag', 'theme', 'sort', 'view')),
  add column filter_value text check (filter_value ~ '^[a-z0-9_-]{1,40}$'),
  add column link_type text check (link_type in ('official', 'directions', 'calendar_google', 'calendar_ics', 'source')),
  add column link_service text check (link_service ~ '^[a-z0-9_-]{1,20}$');

-- The original unnamed table check tied event_id to kind; replace it with one
-- that covers every kind's required/forbidden fields.
do $$
declare c text;
begin
  for c in select conname from pg_constraint
    where conrelid = 'public.analytics_hits'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%event_id IS NOT NULL%'
  loop
    execute format('alter table public.analytics_hits drop constraint %I', c);
  end loop;
end;
$$;
alter table public.analytics_hits
  drop constraint analytics_hits_kind_check,
  add constraint analytics_hits_kind_check check (kind in ('page_view', 'event_view', 'search', 'filter', 'outbound')),
  add constraint analytics_hits_kind_fields_check check (case kind
    when 'page_view' then event_id is null and search_query is null and result_count is null and filter_key is null and filter_value is null and link_type is null and link_service is null
    when 'event_view' then event_id is not null and search_query is null and result_count is null and filter_key is null and filter_value is null and link_type is null and link_service is null
    when 'search' then event_id is null and search_query is not null and result_count is not null and filter_key is null and filter_value is null and link_type is null and link_service is null
    when 'filter' then event_id is null and search_query is null and result_count is null and filter_key is not null and filter_value is not null and link_type is null and link_service is null
    when 'outbound' then event_id is not null and search_query is null and result_count is null and filter_key is null and filter_value is null and link_type is not null
    else false end);

create index analytics_hits_kind_time_idx on public.analytics_hits(kind, occurred_at);
-- One row per session for the same search result, filter value and link, so
-- reloads and repeated clicks count once ("sessions that did X").
create unique index analytics_search_session_idx on public.analytics_hits(session_hash, search_query, result_count) where kind = 'search';
create unique index analytics_filter_session_idx on public.analytics_hits(session_hash, filter_key, filter_value) where kind = 'filter';
create unique index analytics_outbound_session_idx on public.analytics_hits(session_hash, event_id, link_type, coalesce(link_service, '')) where kind = 'outbound';

create function public.record_analytics_v2(
  p_key text, p_id uuid, p_kind text, p_event_id uuid, p_visitor text, p_session text, p_path text, p_country text, p_locale text, p_referrer text,
  p_visitor_country text, p_device text, p_search_query text, p_result_count integer, p_filter_key text, p_filter_value text, p_link_type text, p_link_service text)
returns void language plpgsql security definer set search_path = '' as $$
declare event_country text;
begin
  if p_key is null or not exists (select 1 from public.analytics_settings where write_key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')) then
    raise insufficient_privilege using message = 'Analytics key required';
  end if;
  if p_kind in ('event_view', 'outbound') then
    select country_code into event_country from public.events where id = p_event_id and publication_status = 'published';
    if not found then return; end if;
  else event_country := p_country;
  end if;
  -- At most 50 filter rows per session.
  if p_kind = 'filter' and (select count(*) from public.analytics_hits where session_hash = p_session and kind = 'filter') >= 50 then
    return;
  end if;
  insert into public.analytics_hits(id, kind, event_id, visitor_hash, session_hash, path, country_code, locale, referrer_host,
    visitor_country, device, search_query, result_count, filter_key, filter_value, link_type, link_service)
  values(p_id, p_kind, p_event_id, p_visitor, p_session, p_path, event_country, p_locale, p_referrer,
    p_visitor_country, p_device, p_search_query, p_result_count, p_filter_key, p_filter_value, p_link_type, p_link_service)
  on conflict do nothing;
end;
$$;
revoke all on function public.record_analytics_v2(text,uuid,text,uuid,text,text,text,text,text,text,text,text,text,integer,text,text,text,text) from public;
grant execute on function public.record_analytics_v2(text,uuid,text,uuid,text,text,text,text,text,text,text,text,text,integer,text,text,text,text) to anon, authenticated;

-- Public counters keep their meaning: only page and event views count.
create or replace function public.traffic_totals(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare today_start timestamptz;
begin
  if p_key is null or not exists(select 1 from public.analytics_settings where write_key_hash=encode(sha256(convert_to(p_key,'UTF8')),'hex')) then
    raise insufficient_privilege using message='Analytics key required';
  end if;
  today_start := ((now() at time zone 'Asia/Seoul')::date::timestamp at time zone 'Asia/Seoul');
  return jsonb_build_object(
    'todayVisitors',(select count(distinct visitor_hash) from public.analytics_hits where kind in ('page_view','event_view') and occurred_at>=today_start and occurred_at<today_start+interval '1 day'),
    'pageViews',(select count(*) from public.analytics_hits where kind='page_view'),
    'eventViews',(select count(*) from public.analytics_hits where kind='event_view')
  );
end;
$$;

-- Daily rollup (Asia/Seoul days). dim1/dim2 are '' when unused or unknown.
create table public.analytics_daily (
  day date not null,
  metric text not null check (metric ~ '^[a-z_]{1,40}$'),
  dim1 text not null default '' check (char_length(dim1) <= 253),
  dim2 text not null default '' check (char_length(dim2) <= 60),
  value bigint not null check (value >= 0),
  primary key (day, metric, dim1, dim2)
);
alter table public.analytics_daily enable row level security;
revoke all on public.analytics_daily from anon, authenticated;

-- Every metric of one time window, from raw hits. Used by the rollup and, for
-- days not rolled up yet (today), by the admin summary. Internal only.
-- Long tails are capped: top 100 referrers and top 200 search queries per day,
-- the rest summed under '(other)'.
create function public.analytics_window_metrics(p_from timestamptz, p_to timestamptz)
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
$$;
revoke all on function public.analytics_window_metrics(timestamptz, timestamptz) from public, anon, authenticated;

-- Recompute whole days (idempotent: delete then insert). Defaults: from the day
-- before yesterday (or, with an empty rollup, the oldest raw hit) to yesterday.
-- Today is never rolled up because it is still changing. A day that already has
-- a rollup but whose raw hits may be partly purged is left alone.
create function public.rollup_analytics_daily(p_key text, p_from date default null, p_to date default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  first_day date; last_day date; d date; day_start timestamptz; oldest timestamptz; done integer := 0;
begin
  if p_key is null or not exists (select 1 from public.analytics_settings where write_key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')) then
    raise insufficient_privilege using message = 'Analytics key required';
  end if;
  last_day := least(coalesce(p_to, today - 1), today - 1);
  select min(occurred_at) into oldest from public.analytics_hits;
  if p_from is not null then first_day := p_from;
  elsif exists (select 1 from public.analytics_daily) then first_day := today - 2;
  else first_day := (oldest at time zone 'Asia/Seoul')::date;
  end if;
  if first_day is null or first_day > last_day then return 0; end if;
  if last_day - first_day > 400 then raise exception 'Rollup range is limited to 400 days'; end if;
  for i in 0 .. (last_day - first_day) loop
    d := first_day + i;
    day_start := d::timestamp at time zone 'Asia/Seoul';
    if (oldest is null or day_start < oldest) and exists (select 1 from public.analytics_daily where day = d) then
      continue;
    end if;
    delete from public.analytics_daily where day = d;
    insert into public.analytics_daily(day, metric, dim1, dim2, value)
      select d, m.metric, m.dim1, m.dim2, m.value
      from public.analytics_window_metrics(day_start, day_start + interval '1 day') m where m.value > 0;
    insert into public.analytics_daily(day, metric, dim1, dim2, value) values (d, 'rolled_up', '', '', 1);
    done := done + 1;
  end loop;
  return done;
end;
$$;
revoke all on function public.rollup_analytics_daily(text, date, date) from public;
grant execute on function public.rollup_analytics_daily(text, date, date) to anon, authenticated;

-- Admin-only summary for the last 7/30/90 Seoul days. Rolled-up days come from
-- analytics_daily; today and any day not rolled up yet are computed from raw.
-- Period-wide visitors/sessions are exact (distinct over raw) when the period
-- fits in the raw retention; otherwise they are sums of daily counts.
create function public.admin_analytics_summary(p_days integer default 30, p_retention_days integer default 90)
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
    'links', (select coalesce(jsonb_agg(jsonb_build_object('type', dim1, 'service', nullif(dim2, ''), 'clicks', value) order by value desc, dim1, dim2), '[]'::jsonb) from t where metric = 'link')
  ) into result;
  return result;
end;
$$;
-- Supabase default privileges also grant API roles explicitly, so revoke anon too.
revoke all on function public.admin_analytics_summary(integer, integer) from public, anon;
grant execute on function public.admin_analytics_summary(integer, integer) to authenticated;
