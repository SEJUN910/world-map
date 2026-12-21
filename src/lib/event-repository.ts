import "server-only";
import { countries, COUNTRY_CODES, isCountryCode, type CountryCode } from "./countries";
import {
  createClient as createSupabaseClient,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { createClient } from "./supabase/server";
import { getSupabaseConfig } from "./supabase/config";
import type { Database } from "./supabase/database.types";
import type { FestivalEvent } from "./events";
import { isEventId, todayInCountry } from "./events";
import { isEventCategory, type EventCategory } from "./event-categories";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { normalizeRichText } from "./rich-text";
import { applySearch } from "./event-search";
import { applyDiscoveryFilters, DEFAULT_SORT, discoveryDateRange, emptyDiscoveryFilters, type DiscoveryFilters, type EventSort } from "./discovery-filters";
import { eventHasEnded, SAVED_EVENTS_LIMIT } from "./saved-events";
import { isEventTheme, themeCountsArgument, YEAR_ROUND_THEMES, type EventTheme } from "./event-themes";
import { weekendEnd, type MapWeatherCell, type NowPick, type WeatherCode, type WhenCode } from "./weather";

/** A 시·도 and, within it, a 시·군·구 (events.district; .omc/plans/district-pages.md). */
function applyPlace<T extends { eq(column: string, value: string): T }>(request: T, region: string, district = "") {
  if (region) request = request.eq("region_code", region);
  if (region && district) request = request.eq("district", district);
  return request;
}
function activeSourceFilter() {
  // Imported events disappear once they end, by the date in their own country.
  return ["source_name.is.null", ...COUNTRY_CODES.map((code) => `and(country_code.eq.${code},end_date.gte.${todayInCountry(code)})`)].join(",");
}

export type CloudEvent = FestivalEvent & {
  authorId: string | null;
  publicationStatus: string;
  eventStatus: string;
  updatedAt: string;
  storagePath: string;
  sourceName: string | null;
  sourceUrl: string | null;
  sourceProvider: string | null;
  sourceReferenceDate: string | null;
  sourceImageLicense: string | null;
  sourceImageCredit: string | null;
};
export function publicClient() {
  const { url, publishableKey } = getSupabaseConfig();
  return createSupabaseClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
type RecordWithImage = Database["public"]["Tables"]["events"]["Row"] & {
  event_images: { storage_path: string }[] | { storage_path: string } | null;
};
async function mapEvents(
  client: SupabaseClient<Database>,
  rows: RecordWithImage[],
): Promise<CloudEvent[]> {
  const paths = rows.map((row) =>
    Array.isArray(row.event_images)
      ? row.event_images[0]?.storage_path
      : row.event_images?.storage_path,
  );
  const unique = [...new Set(paths.filter((path): path is string => !!path))];
  const urls = new Map<string, string>();
  // ♥ and comment counts for these rows; a failure only hides the counts.
  const reactions = new Map<string, { hearts: number; comments: number }>();
  const ids = rows.map((row) => row.id);
  const counting = ids.length ? Promise.resolve(client.from("event_reaction_counts").select("event_id,hearts,comments").in("event_id", ids))
    .then(({ data }) => { for (const row of data || []) reactions.set(row.event_id, row); }, () => {}) : null;
  if (unique.length) {
    const { data, error } = await client.storage
      .from("event-posters")
      .createSignedUrls(unique, 300);
    if (error) throw new Error("포스터를 불러오지 못했어요.");
    for (const image of data || [])
      if (image.path && image.signedUrl) urls.set(image.path, image.signedUrl);
  }
  await counting;
  return rows.map((row, index) => ({
    countryCode: isCountryCode(row.country_code) ? row.country_code : "kr",
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    descriptionContent: normalizeRichText(row.description_content),
    region: row.region,
    regionCode: row.region_code,
    district: row.district || undefined,
    venue: row.venue,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    startDate: row.start_date,
    endDate: row.end_date,
    officialUrl: row.official_url,
    poster: urls.get(paths[index] || "") || row.source_image_url || "",
    isSample: false,
    authorId: row.author_id,
    publicationStatus: row.publication_status,
    eventStatus: row.event_status,
    updatedAt: row.updated_at,
    storagePath: paths[index] || "",
    sourceName: row.source_name,
    sourceUrl: row.source_url,
    sourceProvider: row.source_provider,
    sourceReferenceDate: row.source_reference_date,
    sourceImageLicense: row.source_image_license,
    sourceImageCredit: row.source_image_credit ?? null,
    organizer: row.organizer ?? null,
    priceInfo: row.price_info ?? null,
    category: isEventCategory(row.category) ? row.category : "other",
    tags: row.tags ?? [],
    majorFestival: row.major_festival ?? null,
    dateApproximate: row.date_approximate ?? false,
    hearts: reactions.get(row.id)?.hearts ?? 0,
    comments: reactions.get(row.id)?.comments ?? 0,
  }));
}
export async function listEvents({
  country = "kr",
  region = "",
  district = "",
  query = "",
  page = 1,
  pageSize = 24,
  filters = emptyDiscoveryFilters,
  sort = DEFAULT_SORT,
}: { country?: CountryCode; region?: string; district?: string; query?: string; page?: number; pageSize?: number; filters?: DiscoveryFilters; sort?: EventSort } = {}): Promise<{ events: CloudEvent[]; total: number }> {
  const client = publicClient();
  if (sort === "recommended") {
    // Falls back to "newly added" when ranking is unavailable (RPC missing or > 5,000 matches).
    const ranked = await listRecommendedPage({ client, country, region, district, query, page, pageSize, filters }).catch(() => null);
    if (ranked) return ranked;
    sort = "latest";
  }
  let request = client
    .from("events")
    .select("*, event_images(storage_path)", { count: "exact" })
    .eq("country_code", country)
    .eq("publication_status", "published")
    .or(activeSourceFilter());
  if (sort === "latest") request = request.order("created_at", { ascending: false });
  else {
    // Date orders only list events that have not ended yet (undated ones drop out).
    const today = todayInCountry(country);
    request = request
      .or(`end_date.gte.${today},and(end_date.is.null,start_date.gte.${today})`)
      .order(sort === "soon" ? "start_date" : "end_date", { ascending: true, nullsFirst: false });
    if (sort === "ending") request = request.order("start_date", { ascending: true, nullsFirst: false });
  }
  request = request.order("id");
  request = applyPlace(request, region, district);
  // Words, tags, categories and long-enough description matches (src/lib/event-search.ts).
  request = applySearch(request, query);
  request = applyDiscoveryFilters(request, filters, country);
  const { data, error, count } = await request.range(
    (page - 1) * pageSize,
    page * pageSize - 1,
  );
  if (error)
    throw new Error("행사를 불러오지 못했어요. 잠시 후 다시 시도해주세요.");
  return { events: await mapEvents(client, data || []), total: count || 0 };
}

// The map must not inherit the poster grid's 24-item pagination. Fetch only
// public marker fields, in bounded batches, without generating image URLs.
// withTags also returns each point's tags (used to count tag chips; strip before sending to the client).
export async function listEventMapPoints({ country, region = "", district = "", query = "", filters = emptyDiscoveryFilters, withTags = false }: { country?: CountryCode; region?: string; district?: string; query?: string; filters?: DiscoveryFilters; withTags?: boolean } = {}) {
  const client = publicClient();
  // category colours the marker; startDate/endDate are for server-side counts only (strip before sending).
  const result: { id: string; slug: string; title: string; latitude: number; longitude: number; countryCode?: CountryCode; category: EventCategory; startDate: string | null; endDate: string | null; tags?: string[]; majorFestival?: string }[] = [];
  for (let offset = 0; offset < 5000; offset += 1000) {
    let request = client.from("events")
      .select("id,slug,title,latitude,longitude,country_code,tags,category,start_date,end_date,major_festival")
      .eq("publication_status", "published")
      .or(activeSourceFilter())
      .order("created_at", { ascending: false }).order("id");
    if (country) request = request.eq("country_code", country);
    request = applyPlace(request, region, district);
    request = applySearch(request, query);
    request = applyDiscoveryFilters(request, filters, country || "kr");
    const { data, error } = await request.range(offset, offset + 999);
    if (error) throw new Error("지도 위치를 불러오지 못했어요.");
    // majorFestival only when set: thousands of points should not each carry a null.
    result.push(...(data || []).map(({ tags, category, start_date, end_date, major_festival, ...row }) => ({ ...row, countryCode: isCountryCode(row.country_code) ? row.country_code : "kr" as const, category: isEventCategory(category) ? category : "other" as const, startDate: start_date, endDate: end_date, ...(major_festival ? { majorFestival: major_festival } : {}), ...(withTags ? { tags } : {}) })));
    if (!data || data.length < 1000) break;
  }
  return result;
}
// Only resolve images for the small, visible set of map posters.
export async function getMapPosterEvents(ids: string[]): Promise<FestivalEvent[]> {
  const client = publicClient();
  const { data, error } = await client.from("events")
    .select("*, event_images(storage_path)")
    .in("id", ids)
    .eq("publication_status", "published")
    .or(activeSourceFilter());
  if (error) throw new Error("지도 포스터를 불러오지 못했어요.");
  return (await mapEvents(client, data || [])).map(publicEvent);
}

export const getPublicEvent = cache(async (id: string) => {
  if (!isEventId(id)) return null;
  const client = publicClient();
  const { data, error } = await client
    .from("events")
    .select("*, event_images(storage_path)")
    .eq("id", id)
    .eq("publication_status", "published")
    .maybeSingle();
  if (error) throw new Error("행사를 불러오지 못했어요.");
  return data ? (await mapEvents(client, [data]))[0] : null;
});
export async function getMyEvents() {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return { user: null, events: [] as CloudEvent[] };
  const { data, error } = await client
    .from("events")
    .select("*, event_images(storage_path)")
    .eq("author_id", user.id)
    .neq("publication_status", "deleted")
    .order("updated_at", { ascending: false });
  if (error) throw new Error("내 행사를 불러오지 못했어요.");
  return { user, events: await mapEvents(client, data || []) };
}
export async function getMyEvent(id: string) {
  if (!isEventId(id)) return null;
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return null;
  const { data, error } = await client
    .from("events")
    .select("*, event_images(storage_path)")
    .eq("id", id)
    .eq("author_id", user.id)
    .neq("publication_status", "deleted")
    .maybeSingle();
  if (error) throw new Error("행사를 불러오지 못했어요.");
  return data ? (await mapEvents(client, [data]))[0] : null;
}

// Saved IDs for the signed-in visitor, newest first. Errors (for example the
// table missing before its migration is applied) degrade to "nothing saved".
export async function getSavedEventIds(client: SupabaseClient<Database>) {
  const { data, error } = await client
    .from("saved_events")
    .select("event_id")
    .order("created_at", { ascending: false })
    .limit(SAVED_EVENTS_LIMIT);
  return error ? [] : (data || []).map((row) => row.event_id);
}
function publicEvent({ authorId: _author, publicationStatus: _publication, updatedAt: _updated, storagePath: _storage, ...event }: CloudEvent): FestivalEvent {
  return event;
}
export async function getSavedEvents() {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  const empty = { user, active: [] as FestivalEvent[], ended: [] as FestivalEvent[], unavailableIds: [] as string[] };
  if (!user || user.is_anonymous) return empty;
  const { data, error } = await client
    .from("saved_events")
    .select("event_id, events(*, event_images(storage_path))")
    .order("created_at", { ascending: false })
    .limit(SAVED_EVENTS_LIMIT);
  if (error) throw new Error("관심 행사를 불러오지 못했어요.");
  const rows = (data || []) as unknown as { event_id: string; events: RecordWithImage | null }[];
  // RLS hides draft/hidden/deleted events of other authors (events is null);
  // the visitor's own unpublished events are treated the same way.
  const visible = rows.flatMap((row) => (row.events?.publication_status === "published" ? [row.events] : []));
  const unavailableIds = rows.filter((row) => row.events?.publication_status !== "published").map((row) => row.event_id);
  const events = (await mapEvents(client, visible)).map(publicEvent);
  return {
    user,
    active: events.filter((event) => !eventHasEnded(event)),
    ended: events.filter((event) => eventHasEnded(event)),
    unavailableIds,
  };
}

export async function getRegions(country: CountryCode = "kr") {
  const client = publicClient();
  const result: { code: string; name: string }[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client
      .from("event_regions")
      .select("code, name")
      .eq("country_code", country)
      .order("code")
      .range(offset, offset + 999);
    if (error) throw new Error("지역 목록을 불러오지 못했어요.");
    for (const row of data || [])
      if (row.code && row.name) result.push({ code: row.code, name: row.name });
    if (!data || data.length < 1000) return result;
  }
}

/** A 시·도's districts with listed events, most events first (Korea only). */
export async function getDistricts(region: string): Promise<{ name: string; count: number }[]> {
  if (!region) return [];
  const { data, error } = await publicClient().from("event_districts").select("district, listed")
    .eq("country_code", "kr").eq("region_code", region).order("listed", { ascending: false }).order("district");
  if (error) throw new Error("동네 목록을 불러오지 못했어요.");
  return (data || []).flatMap((row) => row.district ? [{ name: row.district, count: row.listed ?? 0 }] : []);
}

// ---- Empty result pages (src/lib/zero-result.ts).

/** How many events the same listing would show (head count, no rows). */
export async function countEvents({ country, region = "", district = "", query = "", filters = emptyDiscoveryFilters }: { country: CountryCode; region?: string; district?: string; query?: string; filters?: DiscoveryFilters }) {
  const client = publicClient();
  let request = client.from("events").select("id", { count: "exact", head: true })
    .eq("country_code", country).eq("publication_status", "published").or(activeSourceFilter());
  request = applyPlace(request, region, district);
  request = applySearch(request, query);
  request = applyDiscoveryFilters(request, filters, country);
  const { count, error } = await request;
  if (error) throw new Error("행사 수를 세지 못했어요.");
  return count || 0;
}

/** RSS (src/app/rss.xml): the newest listed events that have not ended, newest first. */
export async function listNewestEvents(country: CountryCode, limit = 50) {
  const today = todayInCountry(country);
  const { data, error } = await publicClient().from("events")
    .select("id,title,description,venue,region,address,start_date,end_date,created_at")
    .eq("country_code", country).eq("publication_status", "published").or(activeSourceFilter())
    // Same "not ended" rule as the lists: an event without an end date ends on its start day.
    .or(`end_date.gte.${today},and(end_date.is.null,start_date.gte.${today})`)
    .order("created_at", { ascending: false }).order("id").limit(limit);
  if (error) throw new Error("Could not load the newest events");
  return (data || []).map((row) => ({ id: row.id, createdAt: row.created_at, title: row.title, description: row.description, venue: row.venue, region: row.region, address: row.address, startDate: row.start_date, endDate: row.end_date }));
}

/** "Did you mean": the closest listed title, region or venue, or null. */
export async function searchSuggestion(country: CountryCode, query: string) {
  const { data, error } = await publicClient().rpc("search_suggestion", { p_country: country, p_query: query.slice(0, 100), p_today: todayInCountry(country) });
  return error ? null : data || null;
}

/** Picks for an empty result page, best first (see recommended_events in 202611300001_search_suggestions.sql). */
export async function listRecommendedEvents({ country, region = "", category = "", tag = "", words = [], limit = 6 }: { country: CountryCode; region?: string; category?: string; tag?: string; words?: string[]; limit?: number }): Promise<FestivalEvent[]> {
  const client = publicClient();
  const { data: ids, error } = await client.rpc("recommended_events", { p_country: country, p_today: todayInCountry(country), p_region: region, p_category: category, p_tag: tag, p_words: words.slice(0, 4), p_limit: limit });
  if (error || !ids?.length) return [];
  const { data, error: rowsError } = await client.from("events").select("*, event_images(storage_path)")
    .in("id", ids).eq("publication_status", "published").or(activeSourceFilter());
  if (rowsError) return [];
  const order = new Map(ids.map((id, index) => [id, index]));
  const events = (await mapEvents(client, data || [])).map(publicEvent);
  return events.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

// ---- Recommended order (.omc/plans/sort-and-filters.md).

const RANK_LIMIT = 5000;
/** The day the recommended order is relative to: today, or the first day of a date filter if later. */
export function rankDay(filters: DiscoveryFilters, country: CountryCode) {
  const today = todayInCountry(country);
  const from = discoveryDateRange(filters, country, today)?.from;
  return from && from > today ? from : today;
}
// Every matching id (same filters as the list), ranked in the database, then
// only the requested page is loaded with images. null = fall back to another order.
async function listRecommendedPage({ client, country, region, district, query, page, pageSize, filters }: {
  client: SupabaseClient<Database>; country: CountryCode; region: string; district: string; query: string; page: number; pageSize: number; filters: DiscoveryFilters;
}): Promise<{ events: CloudEvent[]; total: number } | null> {
  const ids: string[] = [];
  for (let offset = 0; offset < RANK_LIMIT; offset += 1000) {
    let request = client.from("events").select("id").eq("country_code", country).eq("publication_status", "published")
      .or(activeSourceFilter()).order("id");
    request = applyPlace(request, region, district);
    request = applySearch(request, query);
    request = applyDiscoveryFilters(request, filters, country);
    const { data, error } = await request.range(offset, offset + 999);
    if (error) throw new Error("행사를 불러오지 못했어요.");
    ids.push(...(data || []).map((row) => row.id));
    if (!data || data.length < 1000) break;
    if (ids.length >= RANK_LIMIT) return null;
  }
  if (!ids.length) return { events: [], total: 0 };
  const { data: ranked, error } = await client.rpc("ranked_event_ids", { p_ids: ids, p_day: rankDay(filters, country) });
  if (error || !ranked) return null;
  const order = [...ranked].sort((a, b) => a.ord - b.ord).map((row) => row.id);
  const pageIds = order.slice((page - 1) * pageSize, page * pageSize);
  if (!pageIds.length) return { events: [], total: order.length };
  const { data, error: rowsError } = await client.from("events").select("*, event_images(storage_path)").in("id", pageIds);
  if (rowsError) throw new Error("행사를 불러오지 못했어요. 잠시 후 다시 시도해주세요.");
  const position = new Map(pageIds.map((id, index) => [id, index]));
  const events = (await mapEvents(client, data || [])).sort((a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0));
  return { events, total: order.length };
}

/** Listed events per category in a country; null when unknown (then every chip shows). */
export async function getCategoryCounts(country: CountryCode): Promise<Partial<Record<string, number>> | null> {
  const { data, error } = await publicClient().rpc("category_counts", { p_country: country, p_today: todayInCountry(country) });
  if (error || !data) return null;
  return Object.fromEntries(data.map((row) => [row.category, row.n]));
}

/**
 * Listed events per year-round theme in a country; null when unknown. One theme_counts call
 * (supabase/migrations/202612180001_theme_counts.sql) instead of a HEAD count per theme, which
 * piled up and timed out under a crawl. The numbers are the same for every visitor of a country
 * on a day, so they are kept for 5 minutes.
 */
const themeCountsFor = unstable_cache(async (country: CountryCode, today: string) => {
  const { data, error } = await publicClient().rpc("theme_counts", { p_country: country, p_today: today, p_themes: themeCountsArgument(YEAR_ROUND_THEMES) });
  // Thrown, so a failure is not kept for 5 minutes.
  if (error || !data) throw new Error("테마별 행사 수를 세지 못했어요.");
  const counts: Partial<Record<EventTheme, number>> = {};
  for (const row of data) if (isEventTheme(row.theme)) counts[row.theme] = row.n;
  return counts;
}, ["theme-counts"], { revalidate: 300 });
export async function getThemeCounts(country: CountryCode): Promise<Partial<Record<EventTheme, number>> | null> {
  try {
    return await themeCountsFor(country, todayInCountry(country));
  } catch {
    return null;
  }
}

// ---- "Good to go now" and "popular now" strips (.omc/plans/now-picks-weather.md).

async function eventsInOrder(client: SupabaseClient<Database>, ids: string[]) {
  if (!ids.length) return [] as FestivalEvent[];
  const { data, error } = await client.from("events").select("*, event_images(storage_path)").in("id", ids).eq("publication_status", "published");
  if (error) throw new Error("행사를 불러오지 못했어요.");
  const position = new Map(ids.map((id, index) => [id, index]));
  return (await mapEvents(client, data || [])).map(publicEvent).sort((a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0));
}

/**
 * "대표 축제": the country's major festivals that have not ended, soonest first
 * (data/major-festivals, scripts/import-major-festivals.mjs). Festivals shown by their usual
 * months start on the 1st, so they sort at the start of that month.
 */
export async function listMajorFestivals(country: CountryCode, limit = 30): Promise<FestivalEvent[]> {
  const client = publicClient();
  const today = todayInCountry(country);
  const { data, error } = await client.from("events").select("*, event_images(storage_path)")
    .eq("country_code", country).eq("publication_status", "published").not("major_festival", "is", null)
    .gte("end_date", today).order("start_date").order("id").limit(limit);
  if (error) throw new Error("대표 축제를 불러오지 못했어요.");
  return (await mapEvents(client, data || [])).map(publicEvent);
}

/** Open today or this weekend, ranked with the stored forecast; each with its reason codes. */
export async function listNowPicks(country: CountryCode, limit = 10): Promise<{ event: FestivalEvent; pick: NowPick }[]> {
  const client = publicClient();
  const today = todayInCountry(country);
  const { data, error } = await client.rpc("now_picks", { p_country: country, p_today: today, p_until: weekendEnd(today), p_limit: limit });
  if (error || !data?.length) return [];
  const events = await eventsInOrder(client, data.map((row) => row.id));
  const byId = new Map(data.map((row) => [row.id, row]));
  return events.flatMap((event) => {
    const row = byId.get(event.id);
    if (!row) return [];
    const pick: NowPick = {
      id: event.id, when: (["today_last", "today", "weekend"].includes(row.when_code) ? row.when_code : "today") as WhenCode,
      weather: (["clear", "cloudy", "wet", "hot", "cold"].includes(row.weather || "") ? row.weather : null) as WeatherCode | null,
      tempMax: row.temp_max === null ? null : Number(row.temp_max),
      setting: (["indoor", "outdoor"].includes(row.setting) ? row.setting : "unknown") as NowPick["setting"],
    };
    return [{ event, pick }];
  });
}

// ---- "포스터 넘겨보기" (.omc/plans/poster-swipe.md).
export type SwipeCandidate = { id: string; category: string; region: string };
/**
 * The deck's events under a page's conditions: listed, not ended, with a poster. Without a
 * date filter it keeps those on now or starting within 14 days, unless that leaves under 20.
 */
export async function listSwipeCandidates({ country, region = "", district = "", query = "", filters = emptyDiscoveryFilters }: { country: CountryCode; region?: string; district?: string; query?: string; filters?: DiscoveryFilters }): Promise<SwipeCandidate[]> {
  const client = publicClient();
  const today = todayInCountry(country);
  const rows: { id: string; category: string; region_code: string; start_date: string | null }[] = [];
  for (let offset = 0; offset < 2000; offset += 1000) {
    let request = client.from("events")
      .select("id,category,region_code,start_date,source_image_url,event_images(storage_path)")
      .eq("country_code", country)
      .eq("publication_status", "published")
      .or(activeSourceFilter())
      .or(`end_date.gte.${today},and(end_date.is.null,start_date.gte.${today})`)
      .order("id");
    request = applyPlace(request, region, district);
    request = applySearch(request, query);
    request = applyDiscoveryFilters(request, filters, country);
    const { data, error } = await request.range(offset, offset + 999);
    if (error) throw new Error("넘겨볼 행사를 불러오지 못했어요.");
    for (const row of data || []) {
      const images = Array.isArray(row.event_images) ? row.event_images : row.event_images ? [row.event_images] : [];
      if (row.source_image_url || images.length) rows.push(row);
    }
    if (!data || data.length < 1000) break;
  }
  const soonest = new Date(`${today}T00:00:00Z`);
  soonest.setUTCDate(soonest.getUTCDate() + 14);
  const horizon = soonest.toISOString().slice(0, 10);
  const soon = filters.when === "all" ? rows.filter((row) => !row.start_date || row.start_date <= horizon) : rows;
  return (soon.length >= 20 ? soon : rows).map((row) => ({ id: row.id, category: row.category, region: row.region_code }));
}
/** HOT event ids (the "실시간 HOT" score), for the deck's first cards. */
export async function listHotEventIds(country: CountryCode, limit = 10): Promise<string[]> {
  const { data, error } = await publicClient().rpc("hot_events", { p_country: country, p_today: todayInCountry(country), p_limit: limit });
  return error || !data ? [] : data.map((row) => row.event_id);
}

// ---- "지도 다트 던지기" (.omc/plans/map-dart.md).
// approximate: a major festival shown by its usual months (never "this weekend").
export type DartEventPoint = { id: string; latitude: number; longitude: number; category: string; region: string; startDate: string | null; endDate: string | null; approximate?: true };
/** A country's listed, not-ended events as light map points (the game filters them in the browser). */
export async function listDartPoints(country: CountryCode): Promise<DartEventPoint[]> {
  const client = publicClient();
  const today = todayInCountry(country);
  const out: DartEventPoint[] = [];
  for (let offset = 0; offset < 5000; offset += 1000) {
    const { data, error } = await client.from("events")
      .select("id,latitude,longitude,category,region_code,start_date,end_date,date_approximate")
      .eq("country_code", country)
      .eq("publication_status", "published")
      .or(activeSourceFilter())
      .or(`end_date.gte.${today},and(end_date.is.null,start_date.gte.${today})`)
      .order("id")
      .range(offset, offset + 999);
    if (error) throw new Error("행사 위치를 불러오지 못했어요.");
    for (const row of data || []) {
      if (Number.isFinite(row.latitude) && Number.isFinite(row.longitude)) out.push({ id: row.id, latitude: row.latitude, longitude: row.longitude, category: row.category, region: row.region_code, startDate: row.start_date, endDate: row.end_date, ...(row.date_approximate ? { approximate: true as const } : {}) });
    }
    if (!data || data.length < 1000) break;
  }
  return out;
}

// ---- "실시간 HOT" and "최근 댓글" (.omc/plans/hot-and-comments-feed.md).
export type HotEvent = { event: FestivalEvent; views: number };
export type RecentComment = { id: string; name: string; body: string; at: string; event: FestivalEvent };
/** Listed events ranked by the last 72 hours of views, clicks, hearts and comments (3+ or none). */
export async function listHotEvents(country: CountryCode, limit = 10): Promise<HotEvent[]> {
  const client = publicClient();
  const { data, error } = await client.rpc("hot_events", { p_country: country, p_today: todayInCountry(country), p_limit: limit });
  if (error || !data?.length) return [];
  const views = new Map(data.map((row) => [row.event_id, Number(row.views)]));
  return (await eventsInOrder(client, data.map((row) => row.event_id))).map((event) => ({ event, views: views.get(event.id) ?? 0 }));
}
/** The newest visible comments in a country, each with its event. */
export async function listRecentComments(country: CountryCode, limit = 5): Promise<RecentComment[]> {
  const client = publicClient();
  const { data, error } = await client.rpc("recent_comments", { p_country: country, p_limit: limit });
  if (error || !data?.length) return [];
  const events = new Map((await eventsInOrder(client, [...new Set(data.map((row) => row.event_id))])).map((event) => [event.id, event]));
  return data.flatMap((row) => {
    const event = events.get(row.event_id);
    return event ? [{ id: row.id, name: row.author_name, body: row.body, at: row.created_at, event }] : [];
  });
}

// ---- Weather layer on the map (.omc/plans/map-weather.md).
/** Forecast cells inside the country's bounds for one day (stored by /api/cron/weather). */
export async function getMapWeather(country: CountryCode, day: string): Promise<MapWeatherCell[]> {
  // Cells are 0.5° (public.weather_cell): a half-cell margin keeps the edge cells, which matters
  // for a small country (Hong Kong's south coast rounds to 22.0, below its 22.1 bound).
  const [west, south, east, north] = countries[country].bounds.map((value, index) => value + (index < 2 ? -0.25 : 0.25));
  const { data, error } = await publicClient().from("weather_daily")
    .select("cell_lat,cell_lon,weather_code,temp_max,temp_min,precip_prob")
    .eq("day", day).gte("cell_lon", west).lte("cell_lon", east).gte("cell_lat", south).lte("cell_lat", north)
    .limit(500);
  if (error) throw new Error("Weather unavailable");
  return (data || []).map((row) => ({ lat: Number(row.cell_lat), lon: Number(row.cell_lon), code: row.weather_code, tmax: row.temp_max === null ? null : Number(row.temp_max), tmin: row.temp_min === null ? null : Number(row.temp_min), pop: row.precip_prob }));
}

/**
 * 룩픽 블로그's [[축제:…]] card: a major festival by its id (data/major-festivals, e.g.
 * "kr-jinju-namgang-lantern") or, failing that, the first published major festival whose title
 * contains the words. The next edition first.
 */
export async function findMajorFestival(ref: string): Promise<FestivalEvent | null> {
  const client = publicClient();
  const words = ref.trim().slice(0, 80);
  if (!words) return null;
  const base = () => client.from("events").select("*, event_images(storage_path)").eq("publication_status", "published").not("major_festival", "is", null);
  const byId = /^[a-z]{2}-[a-z0-9-]{2,80}$/.test(words)
    ? await base().eq("major_festival", words).order("start_date", { ascending: false }).limit(1)
    : { data: [], error: null };
  let rows = byId.data ?? [];
  if (!rows.length) {
    const pattern = `%${words.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
    const byTitle = await base().ilike("title", pattern).order("start_date", { ascending: false }).limit(1);
    if (byTitle.error) return null;
    rows = byTitle.data ?? [];
  }
  if (!rows.length) return null;
  return (await mapEvents(client, rows)).map(publicEvent)[0] ?? null;
}
