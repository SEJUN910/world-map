import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { publicClient } from "@/lib/event-repository";
import { CHURCH_COUNTRIES, churchFromRow, hasChurchDots, isDenomination, nearestChurches, type ChurchRow, type NearbyChurch } from "@/lib/churches";

// Every published church of a country (a few thousand), compact, for the church map.
// Changes come weekly (import) or on an admin's approval, so an hour of caching is fine.
// Without an address from OSM or a request, the one looked up from the position (geo_address).
const load = unstable_cache(async (country: string): Promise<ChurchRow[]> => {
  const rows: ChurchRow[] = [];
  const client = publicClient();
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client.from("churches")
      .select("id,name,denomination,latitude,longitude,address,geo_address,region,website,phone,service_times")
      .eq("country_code", country).eq("status", "published").order("id").range(offset, offset + 999);
    if (error) throw new Error("churches");
    for (const row of data || []) rows.push([row.id, row.name, isDenomination(row.denomination) ? row.denomination : null, row.latitude, row.longitude, row.address || row.geo_address || null, row.region, row.website, row.phone, row.service_times]);
    if (!data || data.length < 1000) return rows;
  }
}, ["churches-by-country-v4"], { revalidate: 3600, tags: ["churches"] });

// "lat,lng" with at most 5 decimals (about 1 m): the spot a festival or a tapped dot is at.
function spot(value: string | null) {
  const match = value ? /^(-?\d{1,2}(?:\.\d{1,5})?),(-?\d{1,3}(?:\.\d{1,5})?)$/.exec(value) : null;
  if (!match) return null;
  const latitude = Number(match[1]), longitude = Number(match[2]);
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}

export async function GET(request: Request) {
  const search = new URL(request.url).searchParams;
  const country = search.get("country");
  // ?near=lat,lng (church map countries): the few nearest churches within 10 km, for a
  // festival's window and for a tapped church dot on the festival map, without the whole list.
  if (search.has("near")) {
    const at = spot(search.get("near"));
    if (!country || !(CHURCH_COUNTRIES as readonly string[]).includes(country)) return NextResponse.json({ error: "country" }, { status: 400 });
    if (!at) return NextResponse.json({ error: "near" }, { status: 400 });
    try {
      const near: NearbyChurch[] = nearestChurches((await load(country)).map(churchFromRow), at)
        .map(({ id, name, denomination, address, latitude, longitude, km }) => ({ id, name, denomination, address, latitude, longitude, km: Math.round(km * 100) / 100 }));
      return NextResponse.json(near, { headers: { "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" } });
    } catch (error) {
      console.error(error);
      return NextResponse.json({ error: "unavailable" }, { status: 503 });
    }
  }
  const dotsOnly = !!country && hasChurchDots(country);
  if (!country || (!dotsOnly && !(CHURCH_COUNTRIES as readonly string[]).includes(country))) return NextResponse.json({ error: "country" }, { status: 400 });
  // The dot countries have no church map: only their points are served.
  if (dotsOnly && search.get("shape") !== "points") return NextResponse.json({ error: "shape" }, { status: 400 });
  try {
    const rows = await load(country);
    // ?shape=points: only [longitude, latitude] (about 100 m), for the dots on the /church globe.
    const body = search.get("shape") === "points" ? rows.map((row) => [Math.round(row[4] * 1000) / 1000, Math.round(row[3] * 1000) / 1000]) : rows;
    return NextResponse.json(body, { headers: { "Cache-Control": "public, max-age=60, s-maxage=600, stale-while-revalidate=3600" } });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
