-- Follow-up to 202612010001_hearts_comments.sql (review findings, reproduced in a test database).
-- 1. Count triggers: increment/decrement instead of recounting (a recount computed before
--    waiting on the counts row lock overwrote a concurrent change), and skip when the event
--    itself is being deleted (the re-inserted counts row broke a hard DELETE of the event).
-- 2. Reports made before an admin restores a comment no longer re-hide it.
-- 3. Per-user locks so parallel requests cannot pass the comment / heart limits.

create or replace function public.count_event_hearts() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  target uuid := coalesce(new.event_id, old.event_id);
  delta integer := case tg_op when 'INSERT' then 1 else -1 end;
begin
  if not exists (select 1 from public.events where id = target) then return null; end if;
  insert into public.event_reaction_counts as c (event_id, hearts) values (target, greatest(delta, 0))
  on conflict (event_id) do update set hearts = greatest(c.hearts + delta, 0);
  return null;
end;
$$;

create or replace function public.count_event_comments() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  target uuid := coalesce(new.event_id, old.event_id);
  delta integer := (case when tg_op <> 'DELETE' and new.status = 'visible' then 1 else 0 end)
                 - (case when tg_op <> 'INSERT' and old.status = 'visible' then 1 else 0 end);
begin
  if delta = 0 or not exists (select 1 from public.events where id = target) then return null; end if;
  insert into public.event_reaction_counts as c (event_id, comments) values (target, greatest(delta, 0))
  on conflict (event_id) do update set comments = greatest(c.comments + delta, 0);
  return null;
end;
$$;

create or replace function public.limit_event_hearts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('event_hearts:' || new.user_id::text, 0));
  -- ON CONFLICT DO NOTHING still runs BEFORE INSERT triggers: let a duplicate through.
  if exists (select 1 from public.event_hearts where event_id = new.event_id and user_id = new.user_id) then return new; end if;
  if (select count(*) from public.event_hearts where user_id = new.user_id and created_at > now() - interval '1 hour') >= 200 then
    raise exception 'Too many hearts' using errcode = 'P0001', hint = 'rate_limited';
  end if;
  return new;
end;
$$;

alter table public.event_comments add column reviewed_at timestamptz;

create or replace function public.report_comment(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare since timestamptz;
begin
  if not public.is_member() then raise exception 'Members only' using errcode = 'P0001', hint = 'member_required'; end if;
  -- Row lock: concurrent reports are counted one after another.
  select coalesce(reviewed_at, '-infinity') into since from public.event_comments
    where id = p_id and status = 'visible' and user_id <> auth.uid() for update;
  if not found then return false; end if;
  insert into public.comment_reports (comment_id, reporter_id) values (p_id, auth.uid()) on conflict do nothing;
  if (select count(*) from public.comment_reports where comment_id = p_id and created_at > since) >= 3 then
    update public.event_comments set status = 'hidden' where id = p_id and status = 'visible';
  end if;
  return true;
end;
$$;

create or replace function public.admin_set_comment_status(p_id uuid, p_status text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare changed integer;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = 'insufficient_privilege'; end if;
  if p_status not in ('visible', 'hidden') then raise exception 'Invalid status'; end if;
  update public.event_comments set status = p_status, reviewed_at = now() where id = p_id and status <> 'deleted';
  get diagnostics changed = row_count;
  return changed > 0;
end;
$$;

-- post_comment: a per-member lock (parallel calls are counted one after another) and the
-- name from the Google identity, which the browser cannot change (user metadata can be).
create or replace function public.post_comment(p_event uuid, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  body text := btrim(regexp_replace(coalesce(p_body, ''), E'[\\r\\n]{3,}', E'\n\n', 'g'));
  name text;
  new_id uuid;
begin
  if not public.is_member() then raise exception 'Members only' using errcode = 'P0001', hint = 'member_required'; end if;
  perform pg_advisory_xact_lock(hashtextextended('event_comments:' || auth.uid()::text, 0));
  if not exists (select 1 from public.events where id = p_event and publication_status = 'published') then
    raise exception 'Event not found' using errcode = 'P0001', hint = 'not_found';
  end if;
  if char_length(body) = 0 then raise exception 'Empty comment' using errcode = 'P0001', hint = 'empty'; end if;
  if char_length(body) > 500 then raise exception 'Comment too long' using errcode = 'P0001', hint = 'too_long'; end if;
  if (select count(*) from public.event_comments where user_id = auth.uid() and created_at > now() - interval '10 minutes') >= 5
    or (select count(*) from public.event_comments where user_id = auth.uid() and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Too many comments' using errcode = 'P0001', hint = 'rate_limited';
  end if;
  select coalesce(
    (select coalesce(i.identity_data ->> 'full_name', i.identity_data ->> 'name') from auth.identities i where i.user_id = auth.uid() and i.provider = 'google' order by i.created_at limit 1),
    (select coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name') from auth.users u where u.id = auth.uid()),
    '') into name;
  insert into public.event_comments (event_id, user_id, author_name, body)
  values (p_event, auth.uid(), public.masked_name(name), body)
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.post_comment(uuid, text) from public;
grant execute on function public.post_comment(uuid, text) to authenticated;

revoke all on function public.count_event_hearts() from public, anon, authenticated;
revoke all on function public.count_event_comments() from public, anon, authenticated;
revoke all on function public.limit_event_hearts() from public, anon, authenticated;

-- Repair counts that drifted under the old triggers.
update public.event_reaction_counts c set
  hearts = (select count(*) from public.event_hearts h where h.event_id = c.event_id),
  comments = (select count(*) from public.event_comments m where m.event_id = c.event_id and m.status = 'visible');
