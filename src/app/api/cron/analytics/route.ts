import { NextRequest, NextResponse } from "next/server";
import { publicClient } from "@/lib/event-repository";
import { analyticsRetentionDays } from "@/lib/analytics";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Daily (vercel.json): roll the last two finished days into analytics_daily
// (the first run backfills everything still in raw), then purge raw hits older
// than ANALYTICS_RETENTION_DAYS. If the rollup fails nothing is purged, so raw
// hits are never deleted before they are summarized.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse(null, { status: 401 });
  }
  const key = process.env.ANALYTICS_WRITE_KEY;
  if (!key) return NextResponse.json({ error: "No analytics key" }, { status: 503 });
  const client = publicClient();
  const rollup = await client.rpc("rollup_analytics_daily", { p_key: key });
  if (rollup.error) return NextResponse.json({ error: rollup.error.message, purged: false }, { status: 500 });
  const days = analyticsRetentionDays(process.env.ANALYTICS_RETENTION_DAYS);
  const { data, error } = await client.rpc("purge_analytics_hits", { p_key: key, p_days: days });
  if (error) return NextResponse.json({ error: error.message, rolledUp: rollup.data }, { status: 500 });
  return NextResponse.json({ rolledUp: rollup.data, deleted: data, retentionDays: days });
}
