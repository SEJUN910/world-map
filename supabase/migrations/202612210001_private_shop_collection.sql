-- Hide both the draft item and its search results from the public Data API.
-- Apply before enabling the admin draft collection code.
drop policy shop_products_read on public.shop_products;
create policy shop_products_read on public.shop_products
for select to anon, authenticated
using (
  (select public.is_admin())
  or exists (
    select 1 from public.shop_items as i
    where i.id = shop_products.item_key and i.status = 'published'
  )
);

-- The same small batch/validation as the published queue, but only for the
-- current search terms of items that are still private at write time.
create function public.admin_store_hidden_shop_products(p_key text, p_rows jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare matched integer;
begin
  if public.is_admin() is not true then
    raise insufficient_privilege using message = 'Admin only';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception 'Invalid draft rows';
  end if;
  if jsonb_array_length(p_rows) > 10 then raise exception 'Too many draft rows'; end if;

  perform i.id
  from public.shop_items as i
  where i.status = 'hidden' and exists (
    select 1 from jsonb_array_elements(p_rows) as r
    where r->>'key' = i.id and r->>'keyword' = i.keyword
  )
  order by i.id for update of i;
  get diagnostics matched = row_count;
  if matched <> jsonb_array_length(p_rows) then
    raise exception 'Draft or search term changed; reload and retry';
  end if;
  return public.store_shop_products(p_key, p_rows);
end;
$$;
revoke all on function public.admin_store_hidden_shop_products(text, jsonb) from public, anon;
grant execute on function public.admin_store_hidden_shop_products(text, jsonb) to authenticated;

-- Pick a specific valid result and make its item public atomically.
create function public.admin_publish_shop_item(p_item_key text, p_product_id text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare current_keyword text;
begin
  if public.is_admin() is not true then
    raise insufficient_privilege using message = 'Admin only';
  end if;
  if p_product_id is null or p_product_id !~ '^[0-9]{1,20}$' then return false; end if;

  select i.keyword into current_keyword
  from public.shop_items as i
  where i.id = p_item_key and i.status = 'hidden'
  for update;
  if not found then return false; end if;

  -- admin_pin_shop_product also validates current membership and locks the result
  -- row on update. The check below runs with that lock held.
  if public.admin_pin_shop_product(p_item_key, p_product_id) is not true then return false; end if;
  if not exists (
    select 1
    from public.shop_products as p
    cross join lateral jsonb_array_elements(p.results) as r
    where p.item_key = p_item_key and p.keyword = current_keyword and p.error is null
      and r->>'id' = p_product_id and nullif(btrim(r->>'name'), '') is not null
      and r->>'url' ~ '^https://link[.]coupang[.]com/[^[:space:]]+$'
  ) then
    -- Abort the call so that a rejected publication does not even change the pin.
    raise exception 'Selected product has no current purchase link';
  end if;

  update public.shop_items set status = 'published', updated_at = now()
  where id = p_item_key and status = 'hidden';
  return found;
end;
$$;
revoke all on function public.admin_publish_shop_item(text, text) from public, anon;
grant execute on function public.admin_publish_shop_item(text, text) to authenticated;
