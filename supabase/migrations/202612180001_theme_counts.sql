-- Chip counts for the year-round themes (src/lib/event-themes.ts) in one call. The page used to
-- send one HEAD count per theme at the same time; under a crawl those piled up and timed out (504).
-- The caller passes the theme table ([{ key, tags, words }]) so event-themes.ts stays the only list.
-- A theme matches an event with any of its tags or any of its words in the title, exactly like
-- themeClause() (tags.cs / title.ilike). Same "listed" rule as category_counts. Security invoker,
-- so the events RLS still applies.
create function public.theme_counts(p_country text, p_today date, p_themes jsonb)
returns table(theme text, n integer) language sql stable set search_path = '' as $$
  with themes as (
    select t.key, coalesce(t.tags, '{}') as tags, coalesce(t.words, '{}') as words
    from jsonb_to_recordset(p_themes) as t(key text, tags text[], words text[])
  ), listed as (
    select e.tags, e.title from public.events e
    where e.country_code = p_country and e.publication_status = 'published'
      and (e.source_name is null or e.end_date >= p_today)
  )
  select t.key, count(l.title)::integer
  from themes t
  left join listed l on l.tags && t.tags or exists (
    select 1 from unnest(t.words) w
    where w <> '' and l.title ilike '%' || replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_') || '%'
  )
  group by t.key
$$;
revoke all on function public.theme_counts(text, date, jsonb) from public;
grant execute on function public.theme_counts(text, date, jsonb) to anon, authenticated;
