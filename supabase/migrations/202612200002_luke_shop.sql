-- 루크 쇼핑 (/shop, docs/WORK_LOG.md 2026-12-20): Coupang Partners search results for each
-- hand-picked item (data/shop/*.json), refreshed by /api/cron/shop/[run] with the analytics
-- write key, read by everyone, and the admin's choice among them (pinned_product_id).
create table public.shop_products (
  item_key text primary key check (item_key ~ '^[a-z0-9-]{1,60}/[a-z0-9-]{1,60}$'),
  keyword text not null check (char_length(keyword) between 1 and 100),
  -- Up to 10 of {id, name, price, image, url, rocket, freeShipping}; url is a link.coupang.com partner link.
  results jsonb not null default '[]'::jsonb check (jsonb_typeof(results) = 'array' and jsonb_array_length(results) <= 10),
  landing_url text check (landing_url is null or landing_url ~ '^https://link\.coupang\.com/'),
  pinned_product_id text check (pinned_product_id is null or pinned_product_id ~ '^[0-9]{1,20}$'),
  fetched_at timestamptz,
  attempted_at timestamptz,
  error text check (error is null or char_length(error) <= 300)
);
alter table public.shop_products enable row level security;
create policy shop_products_read on public.shop_products for select to anon, authenticated using (true);
grant select on public.shop_products to anon, authenticated;

-- The cron's write: one row per item it searched (jsonb array of {key, keyword, results, landing_url, error}).
-- A failed search keeps the last good results and records the error. Needs the analytics write key.
create function public.store_shop_products(p_key text, p_rows jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare stored integer;
begin
  if p_key is null or not exists (select 1 from public.analytics_settings where write_key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')) then
    raise insufficient_privilege using message = 'Analytics key required';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 20 then raise exception 'Invalid shop rows'; end if;
  insert into public.shop_products as s (item_key, keyword, results, landing_url, fetched_at, attempted_at, error)
  select r->>'key', r->>'keyword', coalesce(r->'results', '[]'::jsonb), r->>'landing_url',
    case when r->>'error' is null then now() end, now(), left(r->>'error', 300)
  from jsonb_array_elements(p_rows) r
  on conflict (item_key) do update set
    keyword = excluded.keyword,
    results = case when excluded.error is null then excluded.results else s.results end,
    landing_url = case when excluded.error is null then excluded.landing_url else s.landing_url end,
    fetched_at = case when excluded.error is null then now() else s.fetched_at end,
    attempted_at = now(),
    error = excluded.error;
  get diagnostics stored = row_count;
  return stored;
end;
$$;
revoke all on function public.store_shop_products(text, jsonb) from public;
grant execute on function public.store_shop_products(text, jsonb) to anon, authenticated;

-- The admin picks which of an item's results shows (null: the first).
create function public.admin_pin_shop_product(p_item_key text, p_product_id text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise insufficient_privilege using message = 'Admin only'; end if;
  if p_product_id is not null and not exists (
    select 1 from public.shop_products s, jsonb_array_elements(s.results) r where s.item_key = p_item_key and r->>'id' = p_product_id
  ) then return false; end if;
  update public.shop_products set pinned_product_id = p_product_id where item_key = p_item_key;
  return found;
end;
$$;
revoke all on function public.admin_pin_shop_product(text, text) from public;
revoke execute on function public.admin_pin_shop_product(text, text) from anon;
grant execute on function public.admin_pin_shop_product(text, text) to authenticated;

-- Every 루크 쇼핑 page counts as one path, "/shop".
alter table public.analytics_hits drop constraint analytics_hits_path_check;
alter table public.analytics_hits add constraint analytics_hits_path_check check (
  path in ('/', '/korea', '/taiwan', '/france', '/hongkong', '/thailand', '/philippines', '/usa', '/japan', '/vietnam', '/germany', '/uk', '/singapore', '/regions', '/dart', '/church', '/shop')
);
