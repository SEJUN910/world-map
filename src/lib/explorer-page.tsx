import { encodeMarkers } from "./map-wire";
import { ShopGuideLink } from "@/components/shop-guide-link";
import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { Explorer } from "@/components/explorer";
import { EventGuideProvider } from "@/components/event-guide-links";
import { destinationGuide, eventGuideLinks } from "./reading-guides";
import { StructuredData } from "@/components/structured-data";
import { listEvents, listEventMapPoints, getRegions, getPublicEvent, countEvents, searchSuggestion, listRecommendedEvents, getCategoryCounts, getThemeCounts, listNowPicks, listHotEvents, listRecentComments, listMajorFestivals, getMapPosterEvents, getDistricts, type HotEvent, type RecentComment } from "./event-repository";
import { buildAreaSummary, type AreaGroup } from "./area-summary";
import type { NowPick } from "./weather";
import { pickAlternative, recommendationHints, type ZeroResult } from "./zero-result";
import type { DiscoveryFilters } from "./discovery-filters";
import { countries, type CountryCode } from "./countries";
import { todayInCountry, type FestivalEvent } from "./events";
import { getLocale, getTranslations } from "./i18n/server";
import { breadcrumbData, collectionStructuredData, eventDescription, eventStructuredData, explorerHeading, localizedPath, pageMetadata, pageTopic, regionPath, topicInSeason, TOPIC_MIN_EVENTS } from "./seo";
import { isResizablePoster } from "./poster-hosts";
import { normalizeDiscoveryFilters, discoveryParams, emptyDiscoveryFilters, normalizeSort, normalizeView, viewParams, DEFAULT_SORT, type EventSort } from "./discovery-filters";
import { countTags, selectVisibleTags, type EventTag } from "./event-tags";
import { seasonThemesOn, YEAR_ROUND_THEMES, type EventTheme } from "./event-themes";
export type ExplorerParams = { q?: string; region?: string; district?: string; swipe?: string; page?: string; event?: string; lang?: string; when?: string; from?: string; to?: string; bounds?: string; category?: string; tag?: string; theme?: string; view?: string; sort?: string };
function normalized(params: ExplorerParams) {
  const text = (value: unknown) => typeof value === "string" ? value.slice(0, 100) : "";
  return { region: text(params.region), district: text(params.district).trim(), query: text(params.q).trim(), page: Math.max(1, Math.min(10000, Math.floor(Number(params.page) || 1))), eventId: text(params.event), filters: normalizeDiscoveryFilters(params), view: normalizeView(params.view), sort: normalizeSort(params.sort) };
}
const load = cache(async (country: CountryCode, region: string, district: string, query: string, page: number, eventId: string, filterKey: string, sort: EventSort) => {
  const filters = normalizeDiscoveryFilters(JSON.parse(filterKey));
  if (eventId) {
    const event = await getPublicEvent(eventId);
    if (!event || event.countryCode !== country) notFound();
    return { result: { events: [event], total: 1 }, regions: [], districts: [] as { name: string; count: number }[], mapPoints: encodeMarkers([event]), initialEvent: event, tagChips: [] as EventTag[], featured: [] as FestivalEvent[], zeroResult: null as ZeroResult | null, chipCounts: null as ChipCounts | null, quickCounts: null as QuickCounts | null, weekendShort: null as number | null, nowPicks: [] as { event: FestivalEvent; pick: NowPick }[], hot: [] as HotEvent[], recentComments: [] as RecentComment[], majors: [] as FestivalEvent[], areaSummary: null as AreaSummaryData | null };
  }
  // Tag chips count the category's events under every filter except the tag
  // itself, so choosing one tag keeps the others. Without a tag that is the
  // marker query, so it is fetched once with tags and stripped.
  const tagScope = filters.category ? listEventMapPoints({ country, region, district, query, filters: { ...filters, tag: "" }, withTags: true }) : null;
  // "This area at a glance": a chosen region or map area, first page, not yet narrowed by
  // category, tag or theme. Its groups come from the marker query (with tags).
  const summarize = page === 1 && !!(region || filters.bounds) && !filters.category && !filters.tag && !filters.theme;
  // Picks for the phone list: this weekend's events that have a poster, soonest to end first.
  // Only on the plain first page, so a filtered list is never mixed with other events.
  const plain = !region && !query && page === 1 && sort === DEFAULT_SORT && !Object.keys(discoveryParams(filters)).length;
  const picks = plain ? listEvents({ country, pageSize: 20, filters: { ...emptyDiscoveryFilters, when: "weekend" }, sort: "ending" }).catch(() => null) : null;
  // "Good to go now" (weather-aware) and "popular now" strips, on the same plain first page.
  const now = plain ? listNowPicks(country).catch(() => []) : [];
  const hotNow = plain ? listHotEvents(country).catch(() => []) : [];
  const recent = plain ? listRecentComments(country).catch(() => []) : [];
  // "대표 축제": the country's big yearly festivals (data/major-festivals), on the same plain first page.
  const majorList = plain ? listMajorFestivals(country).catch(() => []) : [];
  // A 시·도's districts for the "동네별로 보기" row (Korea). With a district asked for, a failed
  // lookup must be an error (retried by crawlers), not an empty list that turns the page into a 404.
  const districtList = country === "kr" && region ? (district ? getDistricts(region) : getDistricts(region).catch(() => [])) : [];
  const countryCounts = chipCountsFor(country);
  const [result, regions, points, tagged, weekend, chipCounts, nowPicks, hot, quickCounts, recentComments, districts, majors] = await Promise.all([
    listEvents({ country, region, district, query, page, filters, sort }), getRegions(country),
    tagScope && !filters.tag ? tagScope : listEventMapPoints({ country, region, district, query, filters, withTags: summarize }),
    tagScope, picks, countryCounts, now, hotNow, quickCountsFor(country, region, district, query, filters, countryCounts), recent, districtList, majorList,
  ]);
  if (page > 1 && !result.events.length) notFound();
  const tagChips = tagged ? selectVisibleTags(countTags(tagged), tagged.length, filters.tag) : [];
  const mapPoints = encodeMarkers(points);
  // "This weekend": how many of the matches are short events (3 days or less), not months-long runs.
  const weekendShort = filters.when === "weekend" ? points.filter((point) => isShortEvent(point.startDate, point.endDate)).length : null;
  const featured = (weekend?.events || []).filter((event) => event.poster).slice(0, 10);
  // An empty first page offers one way out and a few picks; pages with results run no extra queries.
  const zeroResult = !result.total && page === 1 ? await zeroResultHelp(country, region, district, query, filters, regions) : null;
  // Only when the points are exactly the listed events (not capped at 5,000, and not a date
  // order that leaves out ended or undated events), so every count is what a tap lists.
  const areaSummary = summarize && points.length === result.total ? await areaSummaryFor(points, country) : null;
  return { result, regions, districts, mapPoints, initialEvent: null, tagChips, featured, zeroResult, chipCounts, quickCounts, weekendShort, nowPicks: nowPicks.filter(({ event }) => event.poster), hot, recentComments, majors, areaSummary };
});
// The plain first page of a country (no place, search, filter or sort) is what most visitors and
// crawlers open, and it runs the most queries. It is shared by everyone for 5 minutes, so those
// queries and their processing run about once per 5 minutes per country instead of per visit.
const loadPlain = cache(unstable_cache((country: CountryCode, filterKey: string) => load(country, "", "", "", 1, "", filterKey, DEFAULT_SORT), ["explorer-plain-v2"], { revalidate: 300 }));
/** Groups of the chosen area and the events of their previews; null when there is nothing to group or loading fails. */
export type AreaSummaryData = { groups: AreaGroup[]; events: FestivalEvent[] };
async function areaSummaryFor(points: Parameters<typeof buildAreaSummary>[0], country: CountryCode): Promise<AreaSummaryData | null> {
  const today = todayInCountry(country);
  const groups = buildAreaSummary(points, seasonThemesOn(today), today);
  if (groups.length < 2) return null;
  const ids = [...new Set(groups.flatMap((group) => group.preview))];
  try {
    return { groups, events: ids.length ? await getMapPosterEvents(ids) : [] };
  } catch {
    return null;
  }
}
/** Per-country counts that hide empty category and theme chips; null = show every chip. */
export type ChipCounts = { categories: Partial<Record<string, number>> | null; themes: Partial<Record<string, number>> | null };
// Only public, country-wide counters. Keep search text, map coordinates and user state out
// of persistent cache keys. A failed counter must not be cached as an empty country.
const cachedCategories = unstable_cache(async (country: CountryCode, _day: string) => {
  const counts = await getCategoryCounts(country);
  if (!counts) throw new Error("Category counts unavailable");
  return counts;
}, ["explorer-categories-v1"], { revalidate: 300 });
const cachedThemes = unstable_cache(async (country: CountryCode, _day: string) => {
  const counts = await getThemeCounts(country);
  if (!counts) throw new Error("Theme counts unavailable");
  return counts;
}, ["explorer-themes-v1"], { revalidate: 300 });
async function chipCountsFor(country: CountryCode): Promise<ChipCounts | null> {
  const day = todayInCountry(country);
  const [categories, themes] = await Promise.all([cachedCategories(country, day).catch(() => null), cachedThemes(country, day).catch(() => null)]);
  return categories || themes ? { categories, themes } : null;
}
/**
 * Counts for the desktop quick chips: what tapping each chip would list under the current
 * region, search, category and area (a date chip replaces the date filter, a theme chip the
 * theme). Season themes are counted (and offered) only in their window. Null when counting
 * fails, so the chips show without numbers.
 */
export type QuickWhen = "today" | "weekend" | "ending";
export type QuickCounts = { when: Record<QuickWhen, number>; themes: Partial<Record<EventTheme, number>> };
async function quickCountsFor(country: CountryCode, region: string, district: string, query: string, filters: DiscoveryFilters, countryCounts: Promise<ChipCounts | null>): Promise<QuickCounts | null> {
  const whens: QuickWhen[] = ["today", "weekend", "ending"];
  const themeKeys = [...YEAR_ROUND_THEMES, ...seasonThemesOn(todayInCountry(country))];
  // The selected theme is replaced per chip. Any other restriction changes the count.
  const nationwide = !region && !district && !query && !filters.bounds && !filters.category && !filters.tag && filters.when === "all";
  try {
    const [dates, themes] = await Promise.all([
      Promise.all(whens.map((when) => countEvents({ country, region, district, query, filters: { ...filters, when, from: "", to: "" } }))),
      Promise.all(themeKeys.map(async (theme) => {
        const shared = nationwide && YEAR_ROUND_THEMES.includes(theme) ? (await countryCounts)?.themes?.[theme] : undefined;
        return shared ?? countEvents({ country, region, district, query, filters: { ...filters, theme } });
      })),
    ]);
    return { when: Object.fromEntries(whens.map((when, i) => [when, dates[i]])) as Record<QuickWhen, number>, themes: Object.fromEntries(themeKeys.map((theme, i) => [theme, themes[i]])) };
  } catch {
    return null;
  }
}
function isShortEvent(start: string | null, end: string | null) {
  if (!start) return false;
  return (Date.parse(end || start) - Date.parse(start)) / 86_400_000 + 1 <= 3;
}
async function zeroResultHelp(country: CountryCode, region: string, district: string, query: string, filters: DiscoveryFilters, regions: { code: string; name: string }[]): Promise<ZeroResult> {
  const hints = recommendationHints(query, region, filters, regions);
  const [alternative, recommended] = await Promise.all([
    pickAlternative({
      query, region, filters,
      count: (text, where, nextFilters) => countEvents({ country, region: where, district: where === region ? district : "", query: text, filters: nextFilters }),
      suggest: (text) => searchSuggestion(country, text),
    }).catch(() => null),
    listRecommendedEvents({ country, ...hints }).catch(() => [] as FestivalEvent[]),
  ]);
  return { alternative, recommended };
}
async function context(country: CountryCode, params: ExplorerParams, routePath?: string, districtRoute = false) {
  const value = normalized(params);
  const plainView = !value.region && !value.district && !value.query && value.page === 1 && !value.eventId && value.sort === DEFAULT_SORT && !Object.keys(discoveryParams(value.filters)).length;
  const filterKey = JSON.stringify(value.filters);
  const [data, locale, t] = await Promise.all([plainView ? loadPlain(country, filterKey) : load(country, value.region, value.district, value.query, value.page, value.eventId, filterKey, value.sort), getLocale(), getTranslations()]);
  const region = data.regions.find((item) => item.code === value.region);
  if (routePath && !region) notFound();
  // A district is real when the 시·도 lists it; a district route without one is a 404, like a 시·도 route.
  const district = region && value.district && data.districts.some((item) => item.name === value.district) ? value.district : "";
  if (districtRoute && !district) notFound();
  // ?district= the 시·도 does not list (old link, typo): the same page without it, not an empty list under the 시·도's title.
  if (value.district && !district && !districtRoute && !data.initialEvent) {
    redirect(localizedPath(region && !value.query && country === "kr" ? regionPath(region.code) : countries[country].path, locale, {
      ...discoveryParams(value.filters), ...(region && (value.query || country !== "kr") ? { region: region.code } : {}),
      ...(value.query ? { q: value.query } : {}), ...viewParams(value.view, value.sort),
    }));
  }
  const path = !value.query && region && country === "kr" ? regionPath(region.code, district) : countries[country].path;
  const values = data.initialEvent ? { event: data.initialEvent.id } : { ...discoveryParams(value.filters), ...(value.region && path === countries[country].path ? { region: value.region, ...(district ? { district } : {}) } : {}), ...(value.page > 1 ? { page: value.page } : {}), ...(value.query ? { q: value.query } : {}) };
  const topic = pageTopic(value.filters, value.query);
  const place = region && district ? `${region.name} ${district}` : region?.name;
  const heading = explorerHeading(t, country, place, value.filters, value.query);
  const detail = data.initialEvent;
  const month = detail?.startDate?.slice(0, 7).replace("-", ".");
  const title = detail ? [detail.title, detail.region && !detail.title.includes(detail.region) ? detail.region : "",
    month && !detail.title.includes(month) ? month : ""].filter(Boolean).join(" · ")
    : heading + (value.page > 1 ? ` · ${t("{page}페이지", { page: value.page })}` : "");
  const description = data.initialEvent ? eventDescription(data.initialEvent)
    : topic ? t("{title} {count}개를 지도에서 확인하세요. 포스터, 일정, 장소를 한눈에 볼 수 있어요.", { title: heading, count: data.result.total.toLocaleString(locale) })
    : t("{place}의 축제와 행사를 지도에서 찾아보세요. 포스터, 일정, 장소와 행사 소개를 확인하고 가까운 행사를 발견하세요.", { place: place || t(countries[country].name) });
  return { ...value, district, data, locale, t, region, topic, path: data.initialEvent ? countries[country].path : path, values, title, description };
}
export async function explorerMetadata(country: CountryCode, params: ExplorerParams, routePath?: string, districtRoute = false) {
  const ctx = await context(country, params, routePath, districtRoute);
  const event = ctx.data.initialEvent;
  const expired = !!event?.endDate && event.endDate < todayInCountry(country);
  // A topic page ("대한민국 축제", "서울특별시 이번 주말 행사") is indexed when it has enough listings;
  // any other narrowing (two topics, search, tag, map area, custom dates) stays out of search.
  const narrowed = ctx.filters.when !== "all" || !!ctx.filters.bounds || !!ctx.filters.category || !!ctx.filters.tag || !!ctx.filters.theme;
  const indexableTopic = !!ctx.topic && topicInSeason(ctx.topic, todayInCountry(country)) && ctx.data.result.total >= TOPIC_MIN_EVENTS;
  // Event share card: our own 1200×630 card, except posters that may not be altered
  // (KOGL Type 3 TourAPI images, member uploads), which are shared as they are.
  const image = !event ? "/og" : event.poster && !isResizablePoster(event.poster) ? `/images/events/${event.id}` : `/og/event/${event.id}?lang=${ctx.locale}`;
  return pageMetadata({ title: ctx.title, description: ctx.description, path: ctx.path, locale: ctx.locale, values: ctx.values, noindex: event ? expired : ctx.view === "list" || !!params.swipe || ctx.sort !== DEFAULT_SORT || !!ctx.query || (narrowed && !indexableTopic) || !ctx.data.result.total || (!!params.region && !ctx.region) || (!!params.district && !ctx.district) || (!!ctx.district && ctx.data.result.total < TOPIC_MIN_EVENTS), image, imageSize: image.startsWith("/og") ? { width: 1200, height: 630 } : undefined });
}
export async function ExplorerPage({ country, params, routePath, districtRoute = false }: { country: CountryCode; params: ExplorerParams; routePath?: string; districtRoute?: boolean }) {
  const ctx = await context(country, params, routePath, districtRoute);
  const { data } = ctx;
  return <main id="main" className="country-entrance">
    <StructuredData value={data.initialEvent ? eventStructuredData(data.initialEvent, ctx.locale) : collectionStructuredData(ctx.title, ctx.path, data.result.events, ctx.locale, ctx.page, ctx.values)} />
    <StructuredData value={breadcrumbData(country, ctx.locale, data.initialEvent ? [
      { name: ctx.t("{country} 축제·행사 일정", { country: ctx.t(countries[country].name) }), path: "/festivals" + ctx.path },
      { name: data.initialEvent.title, path: localizedPath(ctx.path, ctx.locale, ctx.values) },
    ] : ctx.region && ctx.path.startsWith("/regions/") ? [{ name: ctx.region.name, path: regionPath(ctx.region.code) }, ...(ctx.district ? [{ name: ctx.district, path: ctx.path }] : [])] : [])} />
    <EventGuideProvider links={eventGuideLinks(country, ctx.locale)} destination={destinationGuide(country, ctx.locale)}>
    <Explorer country={country} regions={data.regions} key={country} filters={ctx.filters} events={data.result.events} initialEvent={data.initialEvent} mapPoints={data.mapPoints} total={data.result.total} initialRegion={data.initialEvent ? "" : ctx.region?.code || params.region || ""} districts={data.initialEvent ? [] : data.districts} initialDistrict={data.initialEvent ? "" : ctx.district} initialQuery={data.initialEvent ? "" : ctx.query} page={data.initialEvent ? 1 : ctx.page} initialView={data.initialEvent ? "map" : ctx.view} sort={data.initialEvent ? DEFAULT_SORT : ctx.sort} tagChips={data.tagChips} featured={data.featured} zeroResult={data.zeroResult} chipCounts={data.chipCounts} quickCounts={data.quickCounts} seasons={seasonThemesOn(todayInCountry(country))} weekendShort={data.weekendShort} areaSummary={data.areaSummary} nowPicks={data.nowPicks} hot={data.hot} recentComments={data.recentComments} majors={data.majors} relatedGuide={country === "kr" && ctx.locale === "ko" && !data.initialEvent && !routePath && ctx.page === 1 && !ctx.query && !ctx.region && !ctx.district && ctx.sort === DEFAULT_SORT ? <ShopGuideLink context="korea" /> : undefined} />
    </EventGuideProvider>
  </main>;
}
