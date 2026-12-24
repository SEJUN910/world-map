// Both scheduled and manual searches must win a DB claim before contacting Coupang.
// The finish RPC stores the results and the receipt in one transaction.
import "server-only";
import { revalidateTag } from "next/cache";
import { CoupangStop, searchProducts } from "./coupang";
import { publicClient } from "./event-repository";
import { itemFrom, refreshOrder, type ShopItem } from "./shop";
import { hiddenShopThemeItems } from "./shop-themes";
import type { Json } from "./supabase/database.types";
import type { createClient } from "./supabase/server";

type RefreshOptions =
  | { manual: true; client: Awaited<ReturnType<typeof createClient>>; requestId: string; drafts: boolean; draftTheme?: string | null }
  | { manual?: false; slot: number; catchUp?: boolean };

export const PER_HOUR = 8;
/** Items one admin press searches: small enough to finish well inside a server action's time. */
export const MANUAL_BATCH = 10;
// Allow a small amount of scheduling jitter between twice-daily refreshes.
const FRESH_MS = (12 * 60 - 15) * 60_000;
/** Results stored before this kept no photos (the image host check was too narrow), so fetch those again once. */
const IMAGE_FIX = Date.parse("2026-12-20T09:30:00Z");
export type RefreshResult =
  | { ok: true; items: number; budget: number; searched: number; failed: number; stopped: string | null }
  | { ok: false; reason: "duplicate" | "busy" | "wrong_slot" | "claim-failed" | "no-write-key" | "no-coupang-keys" | "read-failed" | "store-failed"; detail?: string };

/** Fill spare scheduled capacity with private candidates from this run's DB claim. */
export async function refreshShop(now: Date, options: RefreshOptions): Promise<RefreshResult> {
  const writeKey = process.env.ANALYTICS_WRITE_KEY;
  if (!writeKey) return { ok: false, reason: "no-write-key" };
  const manual = !!options.manual;
  const drafts = options.manual && options.drafts;
  const client = options.manual ? options.client : publicClient();
  const { data: claim, error: rejected } = await client.rpc("claim_shop_run", {
    p_key: writeKey,
    p_source: options.manual ? (drafts ? "admin_hidden" : "admin_public") : "cron",
    p_platform: process.env.NEXT_PUBLIC_CF_WORKER === "1" ? "cloudflare" : process.env.VERCEL ? "vercel" : "local",
    p_slot: options.manual ? null : options.slot,
    p_request: options.manual ? options.requestId : options.catchUp ? crypto.randomUUID() : null,
  });
  if (rejected || !claim || typeof claim !== "object" || Array.isArray(claim)) return { ok: false, reason: "claim-failed" };
  if (claim.status === "busy" || claim.status === "duplicate" || claim.status === "wrong_slot") {
    return { ok: false, reason: claim.status };
  }
  if (claim.status !== "claimed" || typeof claim.id !== "string" ||
      typeof claim.budget !== "number" || !Number.isInteger(claim.budget) || claim.budget < 0) {
    return { ok: false, reason: "claim-failed" };
  }
  const id = claim.id;
  const finish = async (outcome: string, rows: Json = []) => {
    const { data, error } = await client.rpc("finish_shop_run", { p_key: writeKey, p_id: id, p_outcome: outcome, p_rows: rows });
    return !error && data && typeof data === "object" && !Array.isArray(data)
      && typeof data.status === "string" && data.status !== "store_failed";
  };
  const accessKey = process.env.COUPANG_ACCESS_KEY?.trim(), secretKey = process.env.COUPANG_SECRET_KEY?.trim();
  if (!accessKey || !secretKey) {
    return { ok: false, reason: await finish("missing_keys") ? "no-coupang-keys" : "store-failed" };
  }
  const status = drafts ? "hidden" : "published";
  const [{ data: stored, error }, picks] = await Promise.all([
    client.from("shop_products").select("item_key, attempted_at, fetched_at, results"),
    client.from("shop_items").select("id, name, note, keyword, category, tags, season, featured, status, coupang_link, sort").eq("status", status),
  ]);
  if (error || picks.error) return { ok: false, reason: await finish("read_failed") ? "read-failed" : "store-failed" };
  const items = (picks.data ?? []).map(itemFrom).filter((item): item is ShopItem => !!item);
  const noPhotos = (row: { fetched_at: string | null; results: unknown }) => !!row.fetched_at && Date.parse(row.fetched_at) < IMAGE_FIX
    && Array.isArray(row.results) && !row.results.some((result) => !!(result as { image?: unknown } | null)?.image);
  const attempted = new Map((stored ?? []).map((row) => [row.item_key, row.attempted_at ? Date.parse(row.attempted_at) : 0]));
  const recentCalls = [...attempted.values()].filter((at) => now.getTime() - at < 65 * 60_000).length;
  for (const row of stored ?? []) if (noPhotos(row)) attempted.set(row.item_key, 0);
  const budget = Math.min(claim.budget, Math.max(0, (manual ? MANUAL_BATCH : PER_HOUR) - recentCalls));
  const due = (list: { key: string; keyword: string }[]) => list.filter((item) => now.getTime() - (attempted.get(item.key) ?? 0) > FRESH_MS)
    .sort((a, b) => (attempted.get(a.key) ?? 0) - (attempted.get(b.key) ?? 0));
  const scoped = options.manual && options.drafts ? hiddenShopThemeItems(items, options.draftTheme ?? null) : items;
  const { first, rest } = refreshOrder(scoped, now, status);
  const batch: { key: string; keyword: string; private_candidate?: true }[] = manual
    ? [...first, ...rest].sort((a, b) => (attempted.get(a.key) ?? 0) - (attempted.get(b.key) ?? 0)).slice(0, budget)
    : [...due(first), ...due(rest)].slice(0, budget);
  const publicBatchSize = drafts ? 0 : batch.length;
  if (!manual && batch.length < budget && Array.isArray(claim.candidates)) {
    const terms = new Set(batch.map(item => item.keyword.trim()));
    for (const row of claim.candidates) {
      if (batch.length >= budget) break;
      if (!row || typeof row !== "object" || Array.isArray(row) ||
          typeof row.key !== "string" || typeof row.keyword !== "string" ||
          !row.keyword.trim() || terms.has(row.keyword.trim())) continue;
      batch.push({ key: row.key, keyword: row.keyword, private_candidate: true });
      terms.add(row.keyword.trim());
    }
  }
  const rows: { key: string; keyword: string; private_candidate?: true; results?: unknown[]; landing_url?: string | null; error?: string }[] = [];
  let stopped: string | null = null;
  for (const item of batch) {
    try {
      const { products, landingUrl } = await searchProducts(item.keyword, accessKey, secretKey);
      rows.push({ key: item.key, keyword: item.keyword, private_candidate: item.private_candidate, results: products, landing_url: landingUrl });
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : "Coupang call failed";
      rows.push({ key: item.key, keyword: item.keyword, private_candidate: item.private_candidate, error: message });
      if (failure instanceof CoupangStop) { stopped = message; break; }
    }
  }
  const outcome = stopped ? "stopped" : rows.length ? "completed" : !budget ? "budget" : "no_target";
  if (!await finish(outcome, rows as unknown as Json)) return { ok: false, reason: "store-failed" };
  if (rows.length && publicBatchSize > 0) revalidateTag("shop", "max");
  return { ok: true, items: first.length + rest.length, budget, searched: rows.length, failed: rows.filter((row) => row.error).length, stopped };
}
