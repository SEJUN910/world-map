// 루크 커뮤니티's picks and their stored Coupang results, read with the public key (only published
// picks come back) and cached for an hour; the refresh, the admin's saves and pins clear the "shop" tag.
import "server-only";
import { unstable_cache } from "next/cache";
import { publicClient } from "./event-repository";
import { itemFrom, type ShopItem, type StoredRow } from "./shop";

export const shopItems = unstable_cache(async (): Promise<ShopItem[]> => {
  const { data, error } = await publicClient().from("shop_items").select("id, name, note, keyword, category, tags, season, featured, status, coupang_link, sort, created_at").eq("status", "published").order("sort");
  if (error) { console.error("[shop] items read failed", error.code); return []; }
  return (data ?? []).map(itemFrom).filter((item): item is ShopItem => !!item);
}, ["shop-items"], { revalidate: 3600, tags: ["shop"] });

export const shopRows = unstable_cache(async (): Promise<Record<string, StoredRow>> => {
  const { data, error } = await publicClient().from("shop_products").select("item_key, results, pinned_product_id, fetched_at");
  if (error) { console.error("[shop] read failed", error.code); return {}; }
  return Object.fromEntries((data ?? []).map((row) => [row.item_key, row]));
}, ["shop-rows"], { revalidate: 3600, tags: ["shop"] });
