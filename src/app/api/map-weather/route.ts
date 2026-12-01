import { NextResponse } from "next/server";
import { isCountryCode } from "@/lib/countries";
import { validDate } from "@/lib/discovery-filters";
import { todayInCountry } from "@/lib/events";
import { getMapWeather } from "@/lib/event-repository";

export const dynamic = "force-dynamic";

// Forecast cells for the map's weather layer: ?country=kr&day=YYYY-MM-DD, day within
// yesterday..today+7 in that country (what weather_daily keeps).
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const country = params.get("country");
  const day = params.get("day") || "";
  if (!isCountryCode(country) || !validDate(day)) return NextResponse.json({ error: "Invalid request" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  const today = new Date(`${todayInCountry(country)}T00:00:00Z`).getTime();
  const offset = (new Date(`${day}T00:00:00Z`).getTime() - today) / 86_400_000;
  if (offset < -1 || offset > 7) return NextResponse.json({ error: "Day out of range" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  try {
    return NextResponse.json(await getMapWeather(country, day), { headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" } });
  } catch {
    return NextResponse.json({ error: "Weather unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
