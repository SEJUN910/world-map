// Recheck public data after five minutes even when another platform wrote it.
// Throw inside unstable_cache so a failed refresh never stores a false empty result.
import "server-only";
import { unstable_cache } from "next/cache";
import { publicClient } from "./event-repository";
import { itemFrom, type ShopItem, type StoredRow } from "./shop";

export const shopItems = unstable_cache(async (): Promise<ShopItem[]> => {
  const { data, error } = await publicClient().from("shop_items").select("id, name, note, keyword, category, tags, season, featured, status, coupang_link, sort, created_at").eq("status", "published").order("sort");
  if (error) throw new Error("[shop] items read failed");
  return (data ?? []).map(itemFrom).filter((item): item is ShopItem => !!item);
}, ["shop-items"], { revalidate: 300, tags: ["shop"] });

export const shopRows = unstable_cache(async (): Promise<Record<string, StoredRow>> => {
  const { data, error } = await publicClient().from("shop_products").select("item_key, results, pinned_product_id, fetched_at");
  if (error) throw new Error("[shop] read failed");
  return Object.fromEntries((data ?? []).map((row) => [row.item_key, row]));
}, ["shop-rows"], { revalidate: 300, tags: ["shop"] });
