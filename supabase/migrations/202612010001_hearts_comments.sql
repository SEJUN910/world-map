-- Hearts and comments on events (.omc/plans/hearts-comments.md).
-- Hearts: anyone with a session (guests get an anonymous one on their first tap), one per
--   user and event. Comments: Google members only, written through post_comment, which
--   stores a masked name taken from the account. Reports by members; 3 reports hide a
--   comment until an admin looks. Counts live in event_reaction_counts (kept by triggers)
--   so events.updated_at never moves when someone taps a heart.

-- ---- Counts (public)
create table public.event_reaction_counts (
  event_id uuid primary key references public.events(id) on delete cascade,
  hearts integer not null default 0 check (hearts >= 0),
  comments integer not null default 0 check (comments >= 0)
);
alter table public.event_reaction_counts enable row level security;
revoke all on public.event_reaction_counts from anon, authenticated;
grant select on public.event_reaction_counts to anon, authenticated;
create policy event_reaction_counts_read on public.event_reaction_counts for select to anon, authenticated using (true);

-- ---- Hearts
create table public.event_hearts (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index event_hearts_user_idx on public.event_hearts (user_id, created_at desc);
create index event_hearts_recent_idx on public.event_hearts (created_at desc);
alter table public.event_hearts enable row level security;
revoke all on public.event_hearts from anon, authenticated;
grant select, insert, delete on public.event_hearts to authenticated;
create policy event_hearts_read_own on public.event_hearts for select to authenticated using (user_id = (select auth.uid()));
create policy event_hearts_insert_own on public.event_hearts for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.events e where e.id = event_id and e.publication_status = 'published')
);
create policy event_hearts_delete_own on public.event_hearts for delete to authenticated using (user_id = (select auth.uid()));

-- At most 200 hearts per user per hour (a script tapping every event).
create function public.limit_event_hearts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.event_hearts where user_id = new.user_id and created_at > now() - interval '1 hour') >= 200 then
    raise exception 'Too many hearts' using errcode = 'P0001', hint = 'rate_limited';
  end if;
  return new;
end;
$$;
create trigger event_hearts_limit before insert on public.event_hearts for each row execute function public.limit_event_hearts();

create function public.count_event_hearts() returns trigger
language plpgsql security definer set search_path = '' as $$
declare target uuid := coalesce(new.event_id, old.event_id);
begin
  insert into public.event_reaction_counts as c (event_id, hearts)
  values (target, (select count(*) from public.event_hearts where event_id = target))
  on conflict (event_id) do update set hearts = excluded.hearts;
  return null;
end;
$$;
create trigger event_hearts_count after insert or delete on public.event_hearts for each row execute function public.count_event_hearts();

-- ---- Comments (no direct access: read with list_comments, write with the functions below)
create table public.event_comments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null check (char_length(author_name) between 1 and 40),
  body text not null check (char_length(body) between 1 and 500),
  status text not null default 'visible' check (status in ('visible', 'hidden', 'deleted')),
  created_at timestamptz not null default now()
);
create index event_comments_event_idx on public.event_comments (event_id, created_at desc);
create index event_comments_user_idx on public.event_comments (user_id, created_at desc);
alter table public.event_comments enable row level security;
revoke all on public.event_comments from anon, authenticated;

create table public.comment_reports (
  comment_id uuid not null references public.event_comments(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, reporter_id)
);
alter table public.comment_reports enable row level security;
revoke all on public.comment_reports from anon, authenticated;

create function public.count_event_comments() returns trigger
language plpgsql security definer set search_path = '' as $$
declare target uuid := coalesce(new.event_id, old.event_id);
begin
  insert into public.event_reaction_counts as c (event_id, comments)
  values (target, (select count(*) from public.event_comments where event_id = target and status = 'visible'))
  on conflict (event_id) do update set comments = excluded.comments;
  return null;
end;
$$;
create trigger event_comments_count after insert or update of status or delete on public.event_comments for each row execute function public.count_event_comments();

-- A Google member (not an anonymous guest session).
create function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and exists (select 1 from auth.users u where u.id = auth.uid() and not u.is_anonymous);
$$;
revoke all on function public.is_member() from public;

-- "김세준" → "김**", "Mark Lee" → "Ma***", nothing → "방문자".
create function public.masked_name(p_name text) returns text
language sql immutable set search_path = '' as $$
  select case
    when coalesce(btrim(p_name), '') = '' then '방문자'
    when btrim(p_name) ~ '^[A-Za-z]' then left(split_part(btrim(p_name), ' ', 1), 2) || '***'
    else left(btrim(p_name), 1) || repeat('*', least(greatest(char_length(btrim(p_name)) - 1, 1), 3))
  end;
$$;

-- Visible comments of a published event, newest first; `mine` marks the caller's own.
create function public.list_comments(p_event uuid, p_before timestamptz default null, p_limit integer default 20)
returns table(id uuid, author_name text, body text, created_at timestamptz, mine boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.author_name, c.body, c.created_at, c.user_id = auth.uid()
  from public.event_comments c join public.events e on e.id = c.event_id and e.publication_status = 'published'
  where c.event_id = p_event and c.status = 'visible' and (p_before is null or c.created_at < p_before)
  order by c.created_at desc, c.id desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;
revoke all on function public.list_comments(uuid, timestamptz, integer) from public;
grant execute on function public.list_comments(uuid, timestamptz, integer) to anon, authenticated;

-- Errors carry a hint the app turns into a message: member_required, not_found, empty, too_long, rate_limited.
create function public.post_comment(p_event uuid, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  body text := btrim(regexp_replace(coalesce(p_body, ''), E'[\\r\\n]{3,}', E'\n\n', 'g'));
  name text;
  new_id uuid;
begin
  if not public.is_member() then raise exception 'Members only' using errcode = 'P0001', hint = 'member_required'; end if;
  if not exists (select 1 from public.events where id = p_event and publication_status = 'published') then
    raise exception 'Event not found' using errcode = 'P0001', hint = 'not_found';
  end if;
  if char_length(body) = 0 then raise exception 'Empty comment' using errcode = 'P0001', hint = 'empty'; end if;
  if char_length(body) > 500 then raise exception 'Comment too long' using errcode = 'P0001', hint = 'too_long'; end if;
  if (select count(*) from public.event_comments where user_id = auth.uid() and created_at > now() - interval '10 minutes') >= 5
    or (select count(*) from public.event_comments where user_id = auth.uid() and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Too many comments' using errcode = 'P0001', hint = 'rate_limited';
  end if;
  select coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', '') into name from auth.users u where u.id = auth.uid();
  insert into public.event_comments (event_id, user_id, author_name, body)
  values (p_event, auth.uid(), public.masked_name(name), body)
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.post_comment(uuid, text) from public;
grant execute on function public.post_comment(uuid, text) to authenticated;

-- The author removes their own comment (kept as "deleted" for moderation history).
create function public.delete_comment(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare changed integer;
begin
  update public.event_comments set status = 'deleted' where id = p_id and user_id = auth.uid() and status <> 'deleted';
  get diagnostics changed = row_count;
  return changed > 0;
end;
$$;
revoke all on function public.delete_comment(uuid) from public;
grant execute on function public.delete_comment(uuid) to authenticated;

-- A member reports someone else's visible comment once; the third report hides it.
create function public.report_comment(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member() then raise exception 'Members only' using errcode = 'P0001', hint = 'member_required'; end if;
  if not exists (select 1 from public.event_comments where id = p_id and status = 'visible' and user_id <> auth.uid()) then return false; end if;
  insert into public.comment_reports (comment_id, reporter_id) values (p_id, auth.uid()) on conflict do nothing;
  if (select count(*) from public.comment_reports where comment_id = p_id) >= 3 then
    update public.event_comments set status = 'hidden' where id = p_id and status = 'visible';
  end if;
  return true;
end;
$$;
revoke all on function public.report_comment(uuid) from public;
grant execute on function public.report_comment(uuid) to authenticated;

-- Admin: recent and reported comments, and hiding / restoring one.
create function public.admin_comments(p_limit integer default 50)
returns table(id uuid, event_id uuid, event_title text, author_name text, body text, status text, reports bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = 'insufficient_privilege'; end if;
  return query
    select c.id, c.event_id, e.title, c.author_name, c.body, c.status, (select count(*) from public.comment_reports r where r.comment_id = c.id), c.created_at
    from public.event_comments c join public.events e on e.id = c.event_id
    where c.status <> 'deleted'
    order by (select count(*) from public.comment_reports r where r.comment_id = c.id) > 0 desc, c.created_at desc
    limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;
revoke all on function public.admin_comments(integer) from public;
grant execute on function public.admin_comments(integer) to authenticated;

create function public.admin_set_comment_status(p_id uuid, p_status text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare changed integer;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = 'insufficient_privilege'; end if;
  if p_status not in ('visible', 'hidden') then raise exception 'Invalid status'; end if;
  update public.event_comments set status = p_status where id = p_id and status <> 'deleted';
  get diagnostics changed = row_count;
  return changed > 0;
end;
$$;
revoke all on function public.admin_set_comment_status(uuid, text) from public;
grant execute on function public.admin_set_comment_status(uuid, text) to authenticated;

-- ---- "Popular now": hearts count twice, like outbound clicks.
create or replace function public.popularity_signal(p_country text, p_today date)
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
  ),
  ht as (
    select t.event_id, 2 * count(*) as s from public.event_hearts t
    where t.created_at >= now() - interval '14 days' and t.event_id in (select id from c) group by t.event_id
  )
  select x.event_id, sum(x.s)::numeric
  from (select * from h union all select * from sv union all select * from ht) x
  group by x.event_id
$$;
revoke all on function public.popularity_signal(text, date) from public, anon, authenticated;
