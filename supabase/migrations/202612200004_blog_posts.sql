-- 룩픽 블로그 (docs/WORK_LOG.md 2026-12-20): posts are written in Luke's Notion database "룩픽 블로그";
-- the ones whose 상태 is 발행 are copied here by /api/cron/blog (daily) or the admin's "노션에서 지금
-- 반영" (src/lib/blog-sync.ts) with the analytics write key, and read by everyone. Photos stay in
-- Notion: /images/blog/<key> asks Notion for a fresh link (image_keys lists the ones it may serve).
create table public.blog_posts (
  notion_id text primary key check (notion_id ~ '^[0-9a-f]{32}$'),
  slug text not null unique check (char_length(slug) between 1 and 120 and slug !~ '[/?#%\s]'),
  title text not null check (char_length(title) between 1 and 200),
  summary text not null default '' check (char_length(summary) <= 500),
  topic text check (topic is null or char_length(topic) <= 40),
  sources text not null default '' check (char_length(sources) <= 4000),
  published_on date,
  has_cover boolean not null default false,
  -- The post body as the site's own blocks (src/lib/blog.ts), at most about 400 KB.
  blocks jsonb not null default '[]'::jsonb check (jsonb_typeof(blocks) = 'array' and pg_column_size(blocks) < 400000),
  -- "c<page id>" for the cover, "b<block id>" for each photo in the body.
  image_keys text[] not null default '{}' check (cardinality(image_keys) <= 200),
  edited_at timestamptz not null,
  synced_at timestamptz not null default now()
);
create index blog_posts_published_on on public.blog_posts (published_on desc nulls last);
create index blog_posts_image_keys on public.blog_posts using gin (image_keys);
alter table public.blog_posts enable row level security;
create policy blog_posts_read on public.blog_posts for select to anon, authenticated using (true);
grant select on public.blog_posts to anon, authenticated;
-- Supabase's default privileges give anon every right on new tables; writes go through store_blog_posts only.
revoke insert, update, delete, truncate, references, trigger on public.blog_posts from anon, authenticated;

-- The sync's write: every published post it read (p_rows, changed ones in full) and the ids of all
-- published posts (p_keep); posts no longer published in Notion are removed. Needs the analytics write key.
create function public.store_blog_posts(p_key text, p_rows jsonb, p_keep text[])
returns integer language plpgsql security definer set search_path = '' as $$
declare stored integer;
begin
  if p_key is null or not exists (select 1 from public.analytics_settings where write_key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')) then
    raise insufficient_privilege using message = 'Analytics key required';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 100 then raise exception 'Invalid blog rows'; end if;
  if p_keep is null or cardinality(p_keep) > 1000 then raise exception 'Invalid blog ids'; end if;
  delete from public.blog_posts where not (notion_id = any (p_keep));
  -- A changed slug may collide with another post's old one for a moment: free them first.
  delete from public.blog_posts b using jsonb_array_elements(p_rows) r
    where b.slug = r->>'slug' and b.notion_id <> r->>'notion_id';
  insert into public.blog_posts as b (notion_id, slug, title, summary, topic, sources, published_on, has_cover, blocks, image_keys, edited_at, synced_at)
  select r->>'notion_id', r->>'slug', r->>'title', coalesce(r->>'summary', ''), nullif(r->>'topic', ''), coalesce(r->>'sources', ''),
    nullif(r->>'published_on', '')::date, coalesce((r->>'has_cover')::boolean, false), coalesce(r->'blocks', '[]'::jsonb),
    coalesce(array(select jsonb_array_elements_text(r->'image_keys')), '{}'), (r->>'edited_at')::timestamptz, now()
  from jsonb_array_elements(p_rows) r
  on conflict (notion_id) do update set
    slug = excluded.slug, title = excluded.title, summary = excluded.summary, topic = excluded.topic, sources = excluded.sources,
    published_on = excluded.published_on, has_cover = excluded.has_cover, blocks = excluded.blocks, image_keys = excluded.image_keys,
    edited_at = excluded.edited_at, synced_at = now();
  get diagnostics stored = row_count;
  return stored;
end;
$$;
revoke all on function public.store_blog_posts(text, jsonb, text[]) from public;
grant execute on function public.store_blog_posts(text, jsonb, text[]) to anon, authenticated;
