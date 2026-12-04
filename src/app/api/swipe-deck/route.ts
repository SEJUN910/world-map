import { NextResponse } from "next/server";
import { isCountryCode } from "@/lib/countries";
import { normalizeDiscoveryFilters } from "@/lib/discovery-filters";
import { listHotEventIds, listSwipeCandidates } from "@/lib/event-repository";

export const dynamic = "force-dynamic";

// "포스터 넘겨보기" (.omc/plans/poster-swipe.md): the deck's candidates under a page's conditions
// (the same parameters as the page) and the HOT ids; the browser orders them (src/lib/swipe-order.ts)
// and loads posters through /api/map-posters.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  // The same for every visitor: kept at the edge for five minutes (HOT and dates move slowly).
  const headers = { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" };
  const country = params.get("country") || "";
  const text = (name: string, max: number) => (params.get(name) || "").trim().slice(0, max);
  if (!isCountryCode(country)) return NextResponse.json({ error: "Invalid country" }, { status: 400, headers });
  const region = text("region", 100), district = region ? text("district", 40) : "", query = text("q", 100);
  const filters = normalizeDiscoveryFilters(Object.fromEntries(params));
  try {
    const [candidates, hot] = await Promise.all([
      listSwipeCandidates({ country, region, district, query, filters }),
      listHotEventIds(country).catch(() => []),
    ]);
    return NextResponse.json({ candidates, hot }, { headers });
  } catch {
    return NextResponse.json({ error: "Deck unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
