-- Festival dates from visitors: a signed-in (Google) member can set the dates of a major
-- festival's own row (source_name major_festival), which applies at once. Every change is kept
-- in festival_date_edits (who, when, old -> new, source link) for the admin to read.
-- The weekly major-festivals sync keeps dates set this way (dates_set_at) for that edition.

alter table public.events add column dates_set_at timestamptz;
alter table public.events add constraint events_dates_set_check check (
  dates_set_at is null or source_name = 'major_festival'
);

create table public.festival_date_edits (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  user_name text not null default '',
  old_start date,
  old_end date,
  old_approximate boolean not null,
  new_start date not null,
  new_end date not null,
  source_url text check (source_url is null or (char_length(source_url) <= 500 and source_url ~ '^https?://\S+$')),
  created_at timestamptz not null default now()
);
create index festival_date_edits_recent_idx on public.festival_date_edits (created_at desc);
create index festival_date_edits_user_idx on public.festival_date_edits (user_id, created_at desc);
alter table public.festival_date_edits enable row level security;
revoke all on public.festival_date_edits from anon, authenticated;

create function public.edit_festival_dates(p_event uuid, p_start date, p_end date, p_source text default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  ev public.events%rowtype;
  source text := nullif(btrim(coalesce(p_source, '')), '');
  editor text;
begin
  if not public.is_member() then raise exception 'Members only' using errcode = 'P0001', hint = 'member_required'; end if;
  select * into ev from public.events
    where id = p_event and source_name = 'major_festival' and publication_status = 'published' for update;
  if not found then raise exception 'Festival not found' using errcode = 'P0001', hint = 'not_found'; end if;
  if p_start is null or p_end is null or p_end < p_start or p_end - p_start > 92
    or p_start < current_date - 366 or p_start > current_date + 731 then
    raise exception 'Bad dates' using errcode = 'P0001', hint = 'bad_dates';
  end if;
  if source is not null and (char_length(source) > 500 or source !~ '^https?://\S+$') then
    raise exception 'Bad source' using errcode = 'P0001', hint = 'bad_source';
  end if;
  if (select count(*) from public.festival_date_edits where user_id = auth.uid() and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Too many edits' using errcode = 'P0001', hint = 'rate_limited';
  end if;
  if ev.start_date = p_start and ev.end_date = p_end and not ev.date_approximate then return false; end if;
  select coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', '') into editor from auth.users u where u.id = auth.uid();
  update public.events set start_date = p_start, end_date = p_end, date_approximate = false, dates_set_at = now() where id = p_event;
  insert into public.festival_date_edits (event_id, user_id, user_name, old_start, old_end, old_approximate, new_start, new_end, source_url)
    values (p_event, auth.uid(), left(coalesce(editor, ''), 80), ev.start_date, ev.end_date, ev.date_approximate, p_start, p_end, source);
  return true;
end;
$$;
revoke all on function public.edit_festival_dates(uuid, date, date, text) from public, anon;
grant execute on function public.edit_festival_dates(uuid, date, date, text) to authenticated;

-- The admin's log (newest first), with each festival's title and the editor's email.
create function public.admin_festival_date_edits(p_limit integer default 100) returns table (
  id uuid, event_id uuid, event_title text, country_code text, user_name text, user_email text,
  old_start date, old_end date, old_approximate boolean, new_start date, new_end date, source_url text, created_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
    select d.id, d.event_id, e.title, e.country_code, d.user_name, u.email::text,
      d.old_start, d.old_end, d.old_approximate, d.new_start, d.new_end, d.source_url, d.created_at
    from public.festival_date_edits d
    join public.events e on e.id = d.event_id
    left join auth.users u on u.id = d.user_id
    order by d.created_at desc
    limit least(greatest(coalesce(p_limit, 100), 1), 500);
end;
$$;
revoke all on function public.admin_festival_date_edits(integer) from public, anon;
grant execute on function public.admin_festival_date_edits(integer) to authenticated;
