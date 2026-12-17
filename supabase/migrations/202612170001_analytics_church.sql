-- LukeMap Church pages are tracked too: every /church/... page counts as one path, "/church"
-- (src/lib/analytics-path.ts). Page views and visitors therefore include them in every total.
alter table public.analytics_hits drop constraint analytics_hits_path_check;
alter table public.analytics_hits add constraint analytics_hits_path_check check (path in ('/', '/korea', '/taiwan', '/france', '/regions', '/dart', '/church'));

-- Admin only: page views and visitors per tracked path for the last 7/30/90 Seoul days, from raw
-- hits (so exact only while the period fits the raw retention, ANALYTICS_RETENTION_DAYS).
create function public.admin_analytics_pages(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare since_at timestamptz;
begin
  if not public.is_admin() then
    raise insufficient_privilege using message = 'Admin only';
  end if;
  if p_days is null or p_days not in (7, 30, 90) then raise exception 'Invalid date range'; end if;
  since_at := ((now() at time zone 'Asia/Seoul')::date - (p_days - 1))::timestamp at time zone 'Asia/Seoul';
  return (
    select coalesce(jsonb_agg(jsonb_build_object('path', path, 'pageViews', views, 'visitors', visitors) order by views desc, path), '[]'::jsonb)
    from (
      select path, count(*) as views, count(distinct visitor_hash) as visitors
      from public.analytics_hits where kind = 'page_view' and occurred_at >= since_at group by path
    ) p
  );
end;
$$;
revoke all on function public.admin_analytics_pages(integer) from public;
grant execute on function public.admin_analytics_pages(integer) to authenticated;
