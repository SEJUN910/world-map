-- Recommended order and per-country category counts (.omc/plans/sort-and-filters.md).
-- Both run as the caller (RLS applies) and only see what the listing already shows.

-- The recommended order of already-filtered events, relative to p_day (the
-- country's today, or the first day of the date filter):
--   0 on now and 14 days or shorter, or starting within 7 days  (start date)
--   1 on now and longer than 14 days                            (end date)
--   2 starting in 8–30 days                                     (start date)
--   3 starting later                                            (start date)
--   4 undated                                                   (newest first)
--   5 already over (only user events stay listed that long)     (latest end first)
-- Ties: newest, then with a poster, then id. Returns each id with its position.
create function public.ranked_event_ids(p_ids uuid[], p_day date)
returns table(id uuid, ord integer) language sql stable set search_path = '' as $$
  with e as (
    select e.id, e.start_date, coalesce(e.end_date, e.start_date) as last_day, e.created_at,
      (coalesce(e.source_image_url, '') <> '' or exists (select 1 from public.event_images i where i.event_id = e.id)) as has_poster
    from public.events e
    where e.id = any((coalesce(p_ids, '{}'::uuid[]))[1:5000]) and e.publication_status = 'published'
  ),
  b as (
    select e.*, case
      when e.start_date is null then 4
      when e.last_day < p_day then 5
      when e.start_date <= p_day and e.last_day - e.start_date + 1 <= 14 then 0
      when e.start_date > p_day and e.start_date <= p_day + 7 then 0
      when e.start_date <= p_day then 1
      when e.start_date <= p_day + 30 then 2
      else 3 end as bucket
    from e
  )
  select b.id, (row_number() over (order by b.bucket,
      case when b.bucket = 1 then b.last_day when b.bucket in (0, 2, 3) then b.start_date end nulls last,
      case when b.bucket = 5 then b.last_day end desc nulls last,
      b.created_at desc, b.has_poster desc, b.id))::integer as ord
  from b
$$;
revoke all on function public.ranked_event_ids(uuid[], date) from public;
grant execute on function public.ranked_event_ids(uuid[], date) to anon, authenticated;

-- How many listed events each category has in a country (hides empty chips).
-- Listed = published; imported events only until they end (activeSourceFilter).
create function public.category_counts(p_country text, p_today date)
returns table(category text, n integer) language sql stable set search_path = '' as $$
  select e.category, count(*)::integer from public.events e
  where e.country_code = p_country and e.publication_status = 'published'
    and (e.source_name is null or e.end_date >= p_today)
  group by e.category
$$;
revoke all on function public.category_counts(text, date) from public;
grant execute on function public.category_counts(text, date) to anon, authenticated;
