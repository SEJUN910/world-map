-- Zero-result help (.omc/plans/zero-result-suggestions.md):
--   * search_suggestion: the closest published title/region/venue to a query
--     that found nothing ("did you mean"), via pg_trgm word similarity;
--   * recommended_events: rule-based picks for an empty result page. Returns
--     ids only — view/click counts never leave the database;
--   * analytics: event views opened from a pick are marked via = 'suggestion',
--     and the admin summary reports zero-result sessions vs. pick clicks.

create extension if not exists pg_trgm with schema extensions;

create index if not exists events_title_trgm_idx on public.events using gin (title extensions.gin_trgm_ops) where publication_status = 'published';
create index if not exists events_venue_trgm_idx on public.events using gin (venue extensions.gin_trgm_ops) where publication_status = 'published';

-- Published events still listed on country pages (mirrors activeSourceFilter in
-- src/lib/event-repository.ts: imported events drop out once they end) and not
-- cancelled or over. p_today is the country's own date, passed by the server.
create function public.suggestion_candidates(p_country text, p_today date)
returns setof public.events language sql stable security definer set search_path = '' as $$
  select e.* from public.events e
  where e.country_code = p_country and e.publication_status = 'published' and e.event_status <> 'cancelled'
    and (e.source_name is null or e.end_date >= p_today)
    and (coalesce(e.end_date, e.start_date) is null or coalesce(e.end_date, e.start_date) >= p_today)
$$;
revoke all on function public.suggestion_candidates(text, date) from public, anon, authenticated;

-- "Did you mean": the single closest title, region or venue (word similarity
-- >= 0.4), or null. Never returns the query itself.
create function public.search_suggestion(p_country text, p_query text, p_today date)
returns text language sql stable security definer set search_path = '' as $$
  with q as (select lower(btrim(left(coalesce(p_query, ''), 100))) as text),
  terms as (
    select distinct t.term from public.suggestion_candidates(p_country, p_today) e
      cross join lateral (values (e.title), (e.region), (e.venue)) as t(term)
    where char_length(btrim(t.term)) between 2 and 60
  ),
  scored as (
    select terms.term, extensions.word_similarity(q.text, lower(terms.term)) as ws, extensions.similarity(q.text, lower(terms.term)) as s
    from terms, q
    where char_length(q.text) >= 2 and lower(terms.term) <> q.text
  )
  select term from scored where ws >= 0.4 order by ws desc, s desc, char_length(term), term limit 1
$$;
revoke all on function public.search_suggestion(text, text, date) from public;
grant execute on function public.search_suggestion(text, text, date) to anon, authenticated;

-- Picks for an empty result page, best first:
--   0.4 popularity  ln(1 + views + 2·outbound clicks, last 14 days) / max over candidates
--   0.3 timeliness  on now 1 · starts within 7 days 0.8 · within 30 days 0.5 · later 0.2 · undated 0.3
--   0.2 relevance   same region +0.5, same category or tag +0.5, a query word in the title or venue +0.3 (max 1)
--   0.1 freshness   added within 14 days 1, then down to 0 at 60 days
-- Ties: events with a poster first, then the one ending sooner.
create function public.recommended_events(
  p_country text, p_today date, p_region text default '', p_category text default '', p_tag text default '',
  p_words text[] default '{}', p_limit integer default 6)
returns setof uuid language sql stable security definer set search_path = '' as $$
  with c as materialized (select * from public.suggestion_candidates(p_country, p_today)),
  hits as (
    select h.event_id, count(*) filter (where h.kind = 'event_view') + 2 * count(*) filter (where h.kind = 'outbound') as p
    from public.analytics_hits h
    where h.kind in ('event_view', 'outbound') and h.occurred_at >= now() - interval '14 days'
      and h.event_id in (select id from c)
    group by h.event_id
  ),
  words as (select lower(w) as w from unnest(coalesce(p_words, '{}'::text[])) as u(w) where char_length(w) between 1 and 60 limit 4),
  scored as (
    select c.id, c.end_date, c.start_date,
      (c.source_image_url is not null and c.source_image_url <> '') or exists (select 1 from public.event_images i where i.event_id = c.id) as has_poster,
      coalesce(ln(1 + hits.p) / nullif(ln(1 + max(hits.p) over ()), 0), 0) as popularity,
      case
        when c.start_date is null then 0.3
        when c.start_date <= p_today then 1.0
        when c.start_date <= p_today + 7 then 0.8
        when c.start_date <= p_today + 30 then 0.5
        else 0.2 end as timeliness,
      least(1.0,
        case when coalesce(p_region, '') <> '' and c.region_code = p_region then 0.5 else 0 end
        + case when (coalesce(p_category, '') <> '' and c.category = p_category) or (coalesce(p_tag, '') <> '' and p_tag = any(c.tags)) then 0.5 else 0 end
        + case when exists (select 1 from words where strpos(lower(c.title), words.w) > 0 or strpos(lower(c.venue), words.w) > 0) then 0.3 else 0 end
      ) as relevance,
      greatest(0.0, least(1.0, (60 - extract(epoch from (now() - c.created_at)) / 86400) / 46)) as freshness
    from c left join hits on hits.event_id = c.id
  )
  select id from scored
  order by 0.4 * popularity + 0.3 * timeliness + 0.2 * relevance + 0.1 * freshness desc,
    has_poster desc, coalesce(end_date, start_date) nulls last, id
  limit greatest(1, least(coalesce(p_limit, 6), 12))
$$;
revoke all on function public.recommended_events(text, date, text, text, text, text[], integer) from public;
grant execute on function public.recommended_events(text, date, text, text, text, text[], integer) to anon, authenticated;

-- Event views opened from a pick.
alter table public.analytics_hits
  add column via text check (via = 'suggestion'),
  add constraint analytics_hits_via_kind_check check (via is null or kind = 'event_view');

-- record_analytics_v2 gains p_via (last, with a default) so calls from the
-- deployment running before this migration keep resolving.
drop function public.record_analytics_v2(text,uuid,text,uuid,text,text,text,text,text,text,text,text,text,integer,text,text,text,text);
create function public.record_analytics_v2(
  p_key text, p_id uuid, p_kind text, p_event_id uuid, p_visitor text, p_session text, p_path text, p_country text, p_locale text, p_referrer text,
  p_visitor_country text, p_device text, p_search_query text, p_result_count integer, p_filter_key text, p_filter_value text, p_link_type text, p_link_service text,
  p_via text default null)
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
    visitor_country, device, search_query, result_count, filter_key, filter_value, link_type, link_service, via)
  values(p_id, p_kind, p_event_id, p_visitor, p_session, p_path, event_country, p_locale, p_referrer,
    p_visitor_country, p_device, p_search_query, p_result_count, p_filter_key, p_filter_value, p_link_type, p_link_service,
    case when p_kind = 'event_view' then p_via end)
  on conflict do nothing;
end;
$$;
revoke all on function public.record_analytics_v2(text,uuid,text,uuid,text,text,text,text,text,text,text,text,text,integer,text,text,text,text,text) from public;
grant execute on function public.record_analytics_v2(text,uuid,text,uuid,text,text,text,text,text,text,text,text,text,integer,text,text,text,text,text) to anon, authenticated;

-- Admin summary: zero-result search sessions and sessions that opened a pick
-- (sums of daily session counts). Otherwise the same functions as 202611290001.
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
      'clickedSessions', (select coalesce(sum(value), 0) from t where metric = 'suggestion_sessions'))
  ) into result;
  return result;
end;
$$;
revoke all on function public.admin_analytics_summary(integer, integer) from public, anon;
grant execute on function public.admin_analytics_summary(integer, integer) to authenticated;
