// One 루크 커뮤니티 shop refresh batch, shared by the daily crons (/api/cron/shop/[run]) and the admin's
// "지금 받아오기" button. Coupang's search API is reported to allow about 10 calls an hour (more
// suspends the key), so a cron batch makes at most PER_HOUR calls minus any made in the last 65
// minutes; today's season comes first, then the items searched longest ago. The admin button has
// no limit of ours (luke's call): it searches the MANUAL_BATCH items searched longest ago, fresh or
// not, and if Coupang refuses, the admin shows Coupang's own message. Every batch stops at the
// first refusal. Keys come from the server's env only.
import "server-only";
import { revalidateTag } from "next/cache";
import { CoupangStop, searchProducts } from "./coupang";
import { publicClient } from "./event-repository";
import { itemFrom, refreshOrder, type ShopItem } from "./shop";
import { hiddenShopThemeItems } from "./shop-themes";
import type { Json } from "./supabase/database.types";
import type { createClient } from "./supabase/server";

type RefreshOptions = { manual?: boolean; draftClient?: Awaited<ReturnType<typeof createClient>>; draftTheme?: string | null };

export const PER_HOUR = 8;
/** Items one admin press searches: small enough to finish well inside a server action's time. */
export const MANUAL_BATCH = 10;
const FRESH_MS = 20 * 3_600_000;
/** Results stored before this kept no photos (the image host check was too narrow), so fetch those again once. */
const IMAGE_FIX = Date.parse("2026-12-20T09:30:00Z");
export type RefreshResult =
  | { ok: true; items: number; budget: number; searched: number; failed: number; stopped: string | null }
  | { ok: false; reason: "no-write-key" | "no-coupang-keys" | "read-failed" | "store-failed"; detail?: string };

/** Cron and normal refresh see published picks only. The admin draft queue is separate. */
export async function refreshShop(now = new Date(), { manual = false, draftClient, draftTheme = null }: RefreshOptions = {}): Promise<RefreshResult> {
  const writeKey = process.env.ANALYTICS_WRITE_KEY;
  const accessKey = process.env.COUPANG_ACCESS_KEY?.trim(), secretKey = process.env.COUPANG_SECRET_KEY?.trim();
  if (!writeKey) return { ok: false, reason: "no-write-key" };
  if (!accessKey || !secretKey) return { ok: false, reason: "no-coupang-keys" };
  const client = draftClient ?? publicClient();
  const status = draftClient ? "hidden" : "published";
  // If the privacy migration is missing, fail before calling Coupang.
  if (draftClient) {
    const check = await draftClient.rpc("admin_store_hidden_shop_products", { p_key: writeKey, p_rows: [] });
    if (check.error) return { ok: false, reason: "store-failed", detail: check.error.message };
  }
  const [{ data: stored, error }, picks] = await Promise.all([
    client.from("shop_products").select("item_key, attempted_at, fetched_at, results"),
    client.from("shop_items").select("id, name, note, keyword, category, tags, season, featured, status, coupang_link, sort").eq("status", status),
  ]);
  if (error || picks.error) return { ok: false, reason: "read-failed", detail: (error ?? picks.error)?.message };
  const items = (picks.data ?? []).map(itemFrom).filter((item): item is ShopItem => !!item);
  const noPhotos = (row: { fetched_at: string | null; results: unknown }) => !!row.fetched_at && Date.parse(row.fetched_at) < IMAGE_FIX
    && Array.isArray(row.results) && !row.results.some((result) => !!(result as { image?: unknown } | null)?.image);
  const attempted = new Map((stored ?? []).map((row) => [row.item_key, row.attempted_at ? Date.parse(row.attempted_at) : 0]));
  const recentCalls = [...attempted.values()].filter((at) => now.getTime() - at < 65 * 60_000).length;
  for (const row of stored ?? []) if (noPhotos(row)) attempted.set(row.item_key, 0);
  const budget = manual ? MANUAL_BATCH : Math.max(0, PER_HOUR - recentCalls);
  const due = (list: { key: string; keyword: string }[]) => list.filter((item) => now.getTime() - (attempted.get(item.key) ?? 0) > FRESH_MS)
    .sort((a, b) => (attempted.get(a.key) ?? 0) - (attempted.get(b.key) ?? 0));
  const scoped = draftClient ? hiddenShopThemeItems(items, draftTheme) : items;
  const { first, rest } = refreshOrder(scoped, now, status);
  const batch = manual
    ? [...first, ...rest].sort((a, b) => (attempted.get(a.key) ?? 0) - (attempted.get(b.key) ?? 0)).slice(0, budget)
    : [...due(first), ...due(rest)].slice(0, budget);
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
    const args = { p_key: writeKey, p_rows: rows as unknown as Json };
    const saved = draftClient
      ? await draftClient.rpc("admin_store_hidden_shop_products", args)
      : await client.rpc("store_shop_products", args);
    if (saved.error) return { ok: false, reason: "store-failed", detail: saved.error.message };
    if (!draftClient) revalidateTag("shop", "max");
  }
  return { ok: true, items: first.length + rest.length, budget, searched: rows.length, failed: rows.filter((row) => row.error).length, stopped };
}
