// One 루크 쇼핑 refresh batch, shared by the daily crons (/api/cron/shop/[run]) and the admin's
// "지금 받아오기" button. Coupang's search API is reported to allow about 10 calls an hour (more
// suspends the key), so a batch makes at most PER_HOUR calls minus any made in the last 65
// minutes, and stops at the first refusal. Today's season comes first, then the items searched
// longest ago. Keys come from the server's env only.
import "server-only";
import { revalidateTag } from "next/cache";
import { CoupangStop, searchProducts } from "./coupang";
import { publicClient } from "./event-repository";
import { collectionSections, itemKey } from "./shop";
import { SHOP_COLLECTIONS } from "./shop-data";
import type { Json } from "./supabase/database.types";

export const PER_HOUR = 8;
const FRESH_MS = 20 * 3_600_000;
export type RefreshResult =
  | { ok: true; items: number; budget: number; searched: number; failed: number; stopped: string | null }
  | { ok: false; reason: "no-write-key" | "no-coupang-keys" | "read-failed" | "store-failed"; detail?: string };

/** Every item, today's section of each collection first (the cards visitors see first). */
export function refreshOrder(now: Date) {
  const first: { key: string; keyword: string }[] = [], rest: { key: string; keyword: string }[] = [];
  for (const collection of SHOP_COLLECTIONS) {
    const current = collectionSections(collection, now)[0]?.id;
    for (const item of collection.items) (item.section === current ? first : rest).push({ key: itemKey(collection.id, item.id), keyword: item.keyword });
  }
  return { first, rest };
}

export async function refreshShop(now = new Date()): Promise<RefreshResult> {
  const writeKey = process.env.ANALYTICS_WRITE_KEY;
  const accessKey = process.env.COUPANG_ACCESS_KEY?.trim(), secretKey = process.env.COUPANG_SECRET_KEY?.trim();
  if (!writeKey) return { ok: false, reason: "no-write-key" };
  if (!accessKey || !secretKey) return { ok: false, reason: "no-coupang-keys" };
  const client = publicClient();
  const { data: stored, error } = await client.from("shop_products").select("item_key, attempted_at, fetched_at");
  if (error) return { ok: false, reason: "read-failed", detail: error.message };
  const attempted = new Map((stored ?? []).map((row) => [row.item_key, row.attempted_at ? Date.parse(row.attempted_at) : 0]));
  const recentCalls = [...attempted.values()].filter((at) => now.getTime() - at < 65 * 60_000).length;
  const budget = Math.max(0, PER_HOUR - recentCalls);
  const due = (list: { key: string; keyword: string }[]) => list.filter((item) => now.getTime() - (attempted.get(item.key) ?? 0) > FRESH_MS)
    .sort((a, b) => (attempted.get(a.key) ?? 0) - (attempted.get(b.key) ?? 0));
  const { first, rest } = refreshOrder(now);
  const batch = [...due(first), ...due(rest)].slice(0, budget);
  const rows: { key: string; keyword: string; results?: unknown[]; landing_url?: string | null; error?: string }[] = [];
  let stopped: string | null = null;
  for (const item of batch) {
    try {
      const { products, landingUrl } = await searchProducts(item.keyword, accessKey, secretKey);
      rows.push({ key: item.key, keyword: item.keyword, results: products, landing_url: landingUrl });
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : "Coupang call failed";
      rows.push({ key: item.key, keyword: item.keyword, error: message });
      if (failure instanceof CoupangStop) { stopped = message; break; }
    }
  }
  if (rows.length) {
    const saved = await client.rpc("store_shop_products", { p_key: writeKey, p_rows: rows as unknown as Json });
    if (saved.error) return { ok: false, reason: "store-failed", detail: saved.error.message };
    revalidateTag("shop", "max");
  }
  return { ok: true, items: first.length + rest.length, budget, searched: rows.length, failed: rows.filter((row) => row.error).length, stopped };
}
