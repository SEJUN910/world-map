import { NextRequest, NextResponse } from "next/server";
import { publicClient } from "@/lib/event-repository";
import { parseOpenMeteo, OPEN_METEO_DAILY } from "@/lib/weather";
import type { Json } from "@/lib/supabase/database.types";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Daily (vercel.json, 06:00 KST): the 7-day Open-Meteo forecast for every 0.5°
// cell that listed events sit in, stored in weather_daily for the "good to go
// now" strip (.omc/plans/now-picks-weather.md). Pages only read the stored rows.
// Open-Meteo is free for non-commercial use; commercial use needs a paid plan.
const BATCH = 50;
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse(null, { status: 401 });
  }
  const key = process.env.ANALYTICS_WRITE_KEY;
  if (!key) return NextResponse.json({ error: "No analytics key" }, { status: 503 });
  const client = publicClient();
  const { data: cells, error } = await client.rpc("weather_cells");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const rows = [];
  for (let start = 0; start < (cells || []).length; start += BATCH) {
    const batch = cells!.slice(start, start + BATCH);
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", batch.map((cell) => cell.cell_lat).join(","));
    url.searchParams.set("longitude", batch.map((cell) => cell.cell_lon).join(","));
    url.searchParams.set("daily", OPEN_METEO_DAILY);
    url.searchParams.set("timezone", "auto");
    url.searchParams.set("forecast_days", "7");
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    if (!response.ok) return NextResponse.json({ error: `Open-Meteo ${response.status}`, stored: rows.length }, { status: 502 });
    rows.push(...parseOpenMeteo(batch.map((cell) => ({ lat: Number(cell.cell_lat), lon: Number(cell.cell_lon) })), await response.json()));
  }
  if (!rows.length) return NextResponse.json({ cells: cells?.length || 0, stored: 0 });
  const stored = await client.rpc("store_weather", { p_key: key, p_rows: rows as unknown as Json });
  if (stored.error) return NextResponse.json({ error: stored.error.message }, { status: 500 });
  return NextResponse.json({ cells: cells!.length, stored: stored.data });
}
