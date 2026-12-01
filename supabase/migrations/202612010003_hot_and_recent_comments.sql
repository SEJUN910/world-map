-- "실시간 HOT" and "최근 댓글" (.omc/plans/hot-and-comments-feed.md). Read-only, public.

-- Listed (current, published, not cancelled) events ranked by the last 72 hours:
-- view sessions ×1, official-link clicks ×2, hearts ×3, comments ×4. Nothing until at
-- least 3 events have activity (a list of one or two looks broken).
create function public.hot_events(p_country text, p_today date, p_limit integer default 10)
returns table(event_id uuid, score numeric, views bigint)
language sql stable security definer set search_path = '' as $$
  with c as (select id from public.suggestion_candidates(p_country, p_today)),
  hits as (
    select h.event_id, count(distinct h.session_hash) filter (where h.kind = 'event_view') as views, count(*) filter (where h.kind = 'outbound') as clicks
    from public.analytics_hits h
    where h.kind in ('event_view', 'outbound') and h.occurred_at >= now() - interval '72 hours' and h.event_id in (select id from c)
    group by h.event_id
  ),
  hearts as (
    select t.event_id, count(*) as n from public.event_hearts t
    where t.created_at >= now() - interval '72 hours' and t.event_id in (select id from c) group by t.event_id
  ),
  comments as (
    select m.event_id, count(*) as n from public.event_comments m
    where m.status = 'visible' and m.created_at >= now() - interval '72 hours' and m.event_id in (select id from c) group by m.event_id
  ),
  scored as (
    select x.event_id, sum(x.score) as score, sum(x.views) as views
    from (
      select event_id, views + 2 * clicks as score, views from hits
      union all select event_id, 3 * n, 0 from hearts
      union all select event_id, 4 * n, 0 from comments
    ) x
    group by x.event_id
  )
  select s.event_id, s.score::numeric, s.views::bigint from scored s
  where s.score > 0 and (select count(*) from scored where score > 0) >= 3
  order by s.score desc, s.views desc, s.event_id
  limit least(greatest(coalesce(p_limit, 10), 1), 20)
$$;
revoke all on function public.hot_events(text, date, integer) from public;
grant execute on function public.hot_events(text, date, integer) to anon, authenticated;

-- The newest visible comments on published events of a country (masked names, no user ids).
create function public.recent_comments(p_country text, p_limit integer default 5)
returns table(id uuid, event_id uuid, author_name text, body text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.event_id, c.author_name, c.body, c.created_at
  from public.event_comments c
  join public.events e on e.id = c.event_id and e.publication_status = 'published' and e.country_code = p_country
  where c.status = 'visible'
  order by c.created_at desc, c.id desc
  limit least(greatest(coalesce(p_limit, 5), 1), 20)
$$;
revoke all on function public.recent_comments(text, integer) from public;
grant execute on function public.recent_comments(text, integer) to anon, authenticated;
