import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { CoupangStop, searchProducts } from "@/lib/coupang";
import { publicClient } from "@/lib/event-repository";
import { SHOP_ITEM_KEYS } from "@/lib/shop-data";
import type { Json } from "@/lib/supabase/database.types";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// 루크 쇼핑 refresh (vercel.json: six daily runs two hours apart, /api/cron/shop/1 … /6). Coupang's
// search API is reported to allow about 10 calls an hour, and more than that suspends the key, so
// each run makes at most PER_HOUR calls minus any made in the last 65 minutes, on the items
// searched longest ago, and stops at the first refusal. Six runs × 8 covers 48 items a day.
const PER_HOUR = 8;
const FRESH_MS = 20 * 3_600_000;
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new NextResponse(null, { status: 401 });
  const writeKey = process.env.ANALYTICS_WRITE_KEY;
  const accessKey = process.env.COUPANG_ACCESS_KEY?.trim(), secretKey = process.env.COUPANG_SECRET_KEY?.trim();
  if (!writeKey) return NextResponse.json({ error: "No analytics key" }, { status: 503 });
  if (!accessKey || !secretKey) return NextResponse.json({ skipped: "Coupang keys not set" });
  const client = publicClient();
  const { data: stored, error } = await client.from("shop_products").select("item_key, attempted_at");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const attempted = new Map((stored ?? []).map((row) => [row.item_key, row.attempted_at ? Date.parse(row.attempted_at) : 0]));
  const now = Date.now();
  const recentCalls = [...attempted.values()].filter((at) => now - at < 65 * 60_000).length;
  const budget = Math.max(0, PER_HOUR - recentCalls);
  const due = SHOP_ITEM_KEYS.filter((item) => now - (attempted.get(item.key) ?? 0) > FRESH_MS)
    .sort((a, b) => (attempted.get(a.key) ?? 0) - (attempted.get(b.key) ?? 0)).slice(0, budget);
  const rows: { key: string; keyword: string; results?: unknown[]; landing_url?: string | null; error?: string }[] = [];
  let stopped: string | null = null;
  for (const item of due) {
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
    if (saved.error) return NextResponse.json({ error: saved.error.message, searched: rows.length }, { status: 500 });
    revalidateTag("shop", "max");
  }
  return NextResponse.json({ items: SHOP_ITEM_KEYS.length, budget, searched: rows.length, failed: rows.filter((row) => row.error).length, stopped });
}
