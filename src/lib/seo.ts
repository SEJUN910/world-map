import type { Metadata } from "next";
import { locales, type Locale } from "./i18n";
import { siteUrl, searchIndexingEnabled } from "./site";
import { countries } from "./countries";
import { eventDate, eventPath, type FestivalEvent } from "./events";
import type { CountryCode } from "./countries";
import type { Translator } from "./i18n";
import { emptyDiscoveryFilters, type DiscoveryFilters } from "./discovery-filters";
import type { EventCategory } from "./event-categories";
import { EVENT_THEMES, isSeasonTheme, seasonThemesOn, YEAR_ROUND_THEMES, type EventTheme } from "./event-themes";

export function localizedPath(path: string, locale: Locale, values: Record<string, string | number | undefined> = {}) {
  const url = new URL(path, siteUrl);
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  url.searchParams.set("lang", locale);
  return `${url.pathname}${url.search}`;
}
export function absoluteUrl(path: string) { return new URL(path, siteUrl).href; }
export function localeAlternates(path: string, values: Record<string, string | number | undefined> = {}) {
  return Object.fromEntries([...locales.map((locale) => [locale, absoluteUrl(localizedPath(path, locale, values))]), ["x-default", absoluteUrl(localizedPath(path, "ko", values))]]);
}
// Next.js writes sitemap URLs into the XML as given, and our URLs carry "&" (?event=…&lang=…).
// An unescaped "&" makes the whole sitemap unreadable to search engines.
export function sitemapUrl(url: string) { return url.replace(/&(?!amp;)/g, "&amp;"); }
export function sitemapEntry(path: string, values: Record<string, string | number | undefined> = {}) {
  return { url: sitemapUrl(absoluteUrl(localizedPath(path, "ko", values))), alternates: { languages: Object.fromEntries(Object.entries(localeAlternates(path, values)).map(([language, url]) => [language, sitemapUrl(String(url))])) } };
}
// The service name: Korean on Korean pages, "LukeMap" elsewhere (formerly festiva).
export function brandName(locale: Locale) { return locale === "ko" ? "루크맵" : "LukeMap"; }
// The brand is added to titles unless it is already there.
const HAS_BRAND = /루크맵|lukemap|路克地圖/i;
export function pageMetadata({ title, description, path, locale, values = {}, noindex = false, image = "/og", imageSize, brand = brandName(locale) }: {
  title: string; description: string; path: string; locale: Locale; values?: Record<string, string | number | undefined>; noindex?: boolean; image?: string; imageSize?: { width: number; height: number };
  /** The site name in OG tags: LukeMap Church pages pass their own. */
  brand?: string;
}): Metadata {
  const url = absoluteUrl(localizedPath(path, locale, values));
  return { title: HAS_BRAND.test(title) ? { absolute: title } : title, description, alternates: { canonical: url, languages: localeAlternates(path, values) },
    robots: { index: searchIndexingEnabled && !noindex, follow: true, googleBot: { index: searchIndexingEnabled && !noindex, follow: true, "max-image-preview": "large" } },
    openGraph: { title: HAS_BRAND.test(title) ? title : `${title} | ${brand}`, description, url, siteName: brand, type: "website", locale: locale === "ko" ? "ko_KR" : locale === "en" ? "en_US" : "zh_TW", images: [{ url: absoluteUrl(image), alt: title, ...imageSize }] },
    twitter: { card: "summary_large_image", title, description, images: [absoluteUrl(image)] },
  };
}
// Page titles (translation keys) shared by the metadata and the page's <h1>.
export const COUNTRY_PAGE_TITLES = { kr: "한국의 축제와 동네 행사", tw: "대만의 축제와 행사", fr: "프랑스의 축제와 행사" } as const satisfies Record<CountryCode, string>;
export const REGION_PAGE_TITLE = "{region}의 축제와 행사";

// ---- Topic pages (.omc/plans/search-and-share.md): a country or region narrowed by exactly one
// category, theme or "this weekend" gets its own title, <h1> and description, and may be indexed.
export type PageTopic = { kind: "category"; value: Exclude<EventCategory, "other"> } | { kind: "theme"; value: EventTheme } | { kind: "weekend" };
/** The page's single topic, or null when it has none, several, or anything else narrows it. */
export function pageTopic(filters: DiscoveryFilters, query = ""): PageTopic | null {
  if (query || filters.bounds || filters.tag || filters.category === "other" || (filters.when !== "all" && filters.when !== "weekend")) return null;
  const topics: PageTopic[] = [
    ...(filters.category ? [{ kind: "category", value: filters.category } as const] : []),
    ...(filters.theme ? [{ kind: "theme", value: filters.theme } as const] : []),
    ...(filters.when === "weekend" ? [{ kind: "weekend" } as const] : []),
  ];
  return topics.length === 1 ? topics[0] : null;
}
/** Season themes are only worth indexing while they are on (christmas: 11-20 to 12-25). */
export function topicInSeason(topic: PageTopic, today: string) {
  return topic.kind !== "theme" || !isSeasonTheme(topic.value) || seasonThemesOn(today).includes(topic.value);
}
const CATEGORY_TOPIC_TITLES = { festival: "{place} 축제", exhibition: "{place} 전시", performance: "{place} 공연" } as const;
export function topicTitle(t: Translator, place: string, topic: PageTopic) {
  if (topic.kind === "category") return t(CATEGORY_TOPIC_TITLES[topic.value], { place });
  if (topic.kind === "weekend") return t("{place} 이번 주말 행사", { place });
  return t("{place} {theme} 행사", { place, theme: t(EVENT_THEMES[topic.value].label) });
}
/** The country or region page's <title> and <h1>: "대한민국 축제", "서울특별시의 축제와 행사". */
export function explorerHeading(t: Translator, country: CountryCode, regionName: string | undefined, filters: DiscoveryFilters, query = "") {
  const topic = pageTopic(filters, query);
  if (topic) return topicTitle(t, regionName || t(countries[country].name), topic);
  return regionName ? t(REGION_PAGE_TITLE, { region: regionName }) : t(COUNTRY_PAGE_TITLES[country]);
}
/** Topics listed in the sitemap: categories, year-round and in-season themes, this weekend. */
export function sitemapTopics(today: string, withThemes: boolean): PageTopic[] {
  return [
    ...(["festival", "exhibition", "performance"] as const).map((value) => ({ kind: "category", value }) as const),
    ...(withThemes ? [...YEAR_ROUND_THEMES, ...seasonThemesOn(today)].map((value) => ({ kind: "theme", value }) as const) : []),
    { kind: "weekend" } as const,
  ];
}
export function topicFilters(topic: PageTopic): DiscoveryFilters {
  return { ...emptyDiscoveryFilters, ...(topic.kind === "category" ? { category: topic.value } : topic.kind === "theme" ? { theme: topic.value } : { when: "weekend" }) };
}
/** Pages with fewer listings than this stay out of search results and the sitemap. */
export const TOPIC_MIN_EVENTS = 3;

/** Search snippet: when and where first ("2026.12.23 — 2026.12.25 · 청주한국공예관 · 충청북도"), then the description. */
export function eventDescription(event: Pick<FestivalEvent, "title" | "description" | "venue" | "region" | "address" | "startDate" | "endDate">, max = 160) {
  const clean = (value: string | null | undefined) => (value || "").replace(/\s+/g, " ").trim();
  const place = [...new Set([clean(event.venue), clean(event.region)].filter(Boolean))];
  const lead = [event.startDate ? eventDate(event) : "", ...place].filter(Boolean).join(" · ");
  const about = clean(event.description) || clean(event.address);
  const text = [lead, about].filter(Boolean).join(". ") || clean(event.title);
  const chars = Array.from(text);
  return chars.length > max ? `${chars.slice(0, max - 1).join("").trimEnd()}…` : text;
}
export function eventStructuredData(event: FestivalEvent, locale: Locale) {
  if (!event.startDate || !event.address) return null;
  const url = absoluteUrl(localizedPath(eventPath(event), locale));
  return { "@context": "https://schema.org", "@type": "Event", "@id": `${url}#event`, name: event.title, description: event.description, url,
    startDate: event.startDate, ...(event.endDate ? { endDate: event.endDate } : {}),
    eventStatus: `https://schema.org/${event.eventStatus === "cancelled" ? "EventCancelled" : event.eventStatus === "postponed" ? "EventPostponed" : "EventScheduled"}`,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    image: absoluteUrl(`/images/events/${event.id}`),
    location: { "@type": "Place", name: event.venue || event.address, address: { "@type": "PostalAddress", streetAddress: event.address || undefined, addressRegion: event.region || undefined, addressCountry: countries[event.countryCode || "kr"].iso }, geo: { "@type": "GeoCoordinates", latitude: event.latitude, longitude: event.longitude } },
  };
}
export function collectionStructuredData(title: string, path: string, events: FestivalEvent[], locale: Locale, page = 1, values: Record<string, string | number | undefined> = {}) {
  return { "@context": "https://schema.org", "@type": "CollectionPage", name: title, url: absoluteUrl(localizedPath(path, locale, { ...values, page: page > 1 ? page : undefined })),
    mainEntity: { "@type": "ItemList", itemListElement: events.map((event, index) => ({ "@type": "ListItem", position: (page - 1) * 24 + index + 1, name: event.title, url: absoluteUrl(localizedPath(eventPath(event), locale)) })) },
  };
}
/** "/regions/서울특별시", or with a district "/regions/서울특별시/종로구" (.omc/plans/district-pages.md). */
export function regionPath(region: string, district = "") {
  return `/regions/${encodeURIComponent(region)}${district ? `/${encodeURIComponent(district)}` : ""}`;
}
/** 루크맵 › SOUTH KOREA › then the 시·도 and 시·군·구 pages, when the page is one of them. */
export function breadcrumbData(country: keyof typeof countries, locale: Locale, places: { name: string; path: string }[] = []) {
  const items = [{ name: brandName(locale), path: "/" }, { name: countries[country].english, path: countries[country].path }, ...places];
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: absoluteUrl(localizedPath(item.path, locale)) })) };
}
export function serializeJsonLd(value: unknown) { return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029"); }
