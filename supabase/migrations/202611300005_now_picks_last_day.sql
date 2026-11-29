-- now_picks: "오늘까지" (today_last) only when the event ends today; ending tomorrow
-- keeps the +0.1 timeliness bonus but is labelled "오늘 열려요". Otherwise as 202611300004.
create or replace function public.now_picks(p_country text, p_today date, p_until date, p_limit integer default 10)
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
      case when c.first_day = p_today then (case when c.last_day = p_today then 'today_last' else 'today' end) else 'weekend' end as when_code,
      c.last_day <= p_today + 1 as ending,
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
      0.45 * (case when when_code = 'weekend' then 0.8 else 1.0 end + case when ending then 0.1 else 0 end)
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
