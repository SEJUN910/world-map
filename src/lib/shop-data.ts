// 루크 쇼핑's collections, in the order /shop shows them. To add one: a JSON file in data/shop/
// (same shape as church-seasons.json, checked by scripts/shop.test.mjs) and a line here.
import "server-only";
import { unstable_cache } from "next/cache";
import churchSeasons from "../../data/shop/church-seasons.json";
import { publicClient } from "./event-repository";
import { collectionProblems, itemKey, type ShopCollection, type StoredRow } from "./shop";

const FILES = [churchSeasons] as unknown as ShopCollection[];
export const SHOP_COLLECTIONS: ShopCollection[] = FILES.filter((collection) => {
  const problems = collectionProblems(collection);
  if (problems.length) console.error("[shop] collection left out", collection.id, problems.slice(0, 3));
  return !problems.length;
});
export function shopCollection(id: string) { return SHOP_COLLECTIONS.find((collection) => collection.id === id) ?? null; }
export const SHOP_ITEM_KEYS = SHOP_COLLECTIONS.flatMap((collection) => collection.items.map((item) => ({ key: itemKey(collection.id, item.id), keyword: item.keyword })));

/** Stored Coupang results for every item; an hour's cache (the cron refreshes daily and clears the "shop" tag). */
export const shopRows = unstable_cache(async (): Promise<Record<string, StoredRow>> => {
  const { data, error } = await publicClient().from("shop_products").select("item_key, results, pinned_product_id, fetched_at");
  if (error) { console.error("[shop] read failed", error.code); return {}; }
  return Object.fromEntries((data ?? []).map((row) => [row.item_key, row]));
}, ["shop-rows"], { revalidate: 3600, tags: ["shop"] });
