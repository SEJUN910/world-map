// Protestant history by country (.omc/plans/church-history-world.md). One file per country,
// content/church-history/<iso>.json, every language inside (shape: content/church-history/README.md);
// scripts/church-history-check.mjs checks them and lists the ones that pass in church-history-files.ts.
import COUNTRY_LIST from "../../content/church-history/countries.json";
import STORIES from "../../content/church-history/stories.json";
import PEOPLE from "../../content/church-history/people.json";
import { HISTORY_FILES } from "./church-history-files";
import { countryMap } from "./journey-index";
import { CHURCH_COUNTRIES, type ChurchCountry } from "./churches";
import type { Locale } from "./i18n";
import { isContinent, isHistoryTag, type ChurchHistory, type Continent, type HistoryEvent } from "./church-history-meta";
export * from "./church-history-meta";

export type HistoryCountry = { iso: string; continent: Continent; slug: string };
const COUNTRIES = (COUNTRY_LIST as HistoryCountry[]).filter((country) => isContinent(country.continent));
const BY_ISO = new Map(COUNTRIES.map((country) => [country.iso, country]));
const BY_SLUG = new Map(COUNTRIES.map((country) => [country.slug, country]));
export function historyCountryBySlug(slug: string) { return BY_SLUG.get(slug) ?? null; }
export function historyCountry(iso: string) { return BY_ISO.get(iso) ?? null; }
/** The page of a country: /church/korea, /church/united-states. */
export function churchCountryPath(iso: string) { return `/church/${BY_ISO.get(iso)?.slug ?? iso}`; }
export function hasChurchMap(iso: string): iso is ChurchCountry { return (CHURCH_COUNTRIES as readonly string[]).includes(iso); }

const NAME_OVERRIDES: Record<string, Record<Locale, string>> = {
  kr: { ko: "한국", en: "South Korea", "zh-TW": "韓國" },
  tw: { ko: "대만", en: "Taiwan", "zh-TW": "臺灣" },
};
const displayNames = new Map<Locale, Intl.DisplayNames>();
/** A country's name in the reader's language. */
export function countryName(iso: string, locale: Locale) {
  if (NAME_OVERRIDES[iso]) return NAME_OVERRIDES[iso][locale];
  let names = displayNames.get(locale);
  if (!names) { names = new Intl.DisplayNames([locale], { type: "region" }); displayNames.set(locale, names); }
  return names.of(iso.toUpperCase()) ?? iso.toUpperCase();
}

type Localized<T> = Record<Locale, T>;
type RawImage = { file: string; alt: Localized<string>; src?: string; page?: string; author?: string; license?: string; licenseUrl?: string; width?: number; height?: number };
type RawFile = {
  country: string; status: string; updated: string; firstYear: number | null;
  title: Localized<string>; summary: Localized<string>; overview: Localized<string[]>;
  events: { id?: string; place?: { name: Localized<string>; latitude: number; longitude: number }; year: string; from: number; to?: number; tags: string[]; title: Localized<string>; text: Localized<string>; sources: number[]; image?: RawImage }[];
  issues: { asOf: string; tags: string[]; title: Localized<string>; text: Localized<string>; sources: number[] }[];
  sources: { id: number; title: string | Localized<string>; publisher: string | Localized<string>; url: string; accessed: string }[];
};

// Photo links go to the file's page on Commons and an https license page only.
const COMMONS_PAGE = /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/;
const pick = <T,>(value: Localized<T> | T, locale: Locale): T =>
  value && typeof value === "object" && !Array.isArray(value) && "ko" in (value as object) ? ((value as Localized<T>)[locale] ?? (value as Localized<T>).ko) : (value as T);
const tags = (list: string[]) => list.filter(isHistoryTag);

function localize(file: RawFile, locale: Locale): ChurchHistory {
  // Assign before filtering or sorting so every language and both timelines agree.
  const years = new Map<number, number>();
  const anchor = (event: RawFile["events"][number]) => {
    const occurrence = (years.get(event.from) ?? 0) + 1;
    years.set(event.from, occurrence);
    const id = event.id ?? (occurrence === 1 ? event.from : event.from + "-" + occurrence);
    const key = file.country + "-" + id;
    const links = peopleByEvent.get(key);
    return { anchor: "event-" + key, people: links?.map(p => ({ name: p.name[locale], path: p.path })),
      storyPath: file.status === "published" ? stories.get(key)?.path ?? null : null };
  };
  return {
    country: file.country, locale, status: file.status === "published" ? "published" : "draft", updated: file.updated, firstYear: file.firstYear ?? null,
    journey: file.status === "published" ? countryMap(file.country, locale) : undefined,
    title: pick(file.title, locale), summary: pick(file.summary, locale), overview: pick(file.overview, locale),
    events: file.events.map((event) => ({
      ...anchor(event),
      place: event.place ? { name: pick(event.place.name, locale), latitude: event.place.latitude, longitude: event.place.longitude } : null,
      year: event.year, from: event.from, to: event.to ?? null, tags: tags(event.tags), title: pick(event.title, locale), text: pick(event.text, locale), sources: event.sources,
      // Only credited Commons photos are shown.
      image: event.image?.src && event.image.page && event.image.author && event.image.license && /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(event.image.src) && COMMONS_PAGE.test(event.image.page)
        ? { src: event.image.src, page: event.image.page, author: event.image.author, license: event.image.license, licenseUrl: event.image.licenseUrl && /^https:\/\//.test(event.image.licenseUrl) ? event.image.licenseUrl : null, alt: pick(event.image.alt, locale), width: event.image.width ?? null, height: event.image.height ?? null }
        : null,
    })),
    issues: file.issues.map((issue) => ({ asOf: issue.asOf, tags: tags(issue.tags), title: pick(issue.title, locale), text: pick(issue.text, locale), sources: issue.sources })),
    // Only https links (the page renders them as links).
    sources: file.sources.filter((source) => /^https:\/\//.test(source.url)).map((source) => ({ id: source.id, title: pick(source.title, locale), publisher: pick(source.publisher, locale), url: source.url, accessed: source.accessed })),
  };
}

const raw = (iso: string) => {
  const file = HISTORY_FILES[iso] as RawFile | undefined;
  return file && file.country === iso && Array.isArray(file.events) ? file : null;
};

/** A country's history in the reader's language; drafts only with `preview`. */
export function churchHistory(iso: string, locale: Locale, preview = false): ChurchHistory | null {
  const file = raw(iso);
  if (!file || (file.status !== "published" && !preview)) return null;
  return localize(file, locale);
}
/** Published: shown, and listed in the sitemap. */
export function historyPublished(iso: string) { return raw(iso)?.status === "published"; }

// The sitemap needs only the date, not all localized events, images and sources.
export function historyUpdated(iso: string) {
  const file = raw(iso);
  return file?.status === "published" ? file.updated : undefined;
}

/** Countries with a published history, in list order. */
export function historyIsos() { return COUNTRIES.map((country) => country.iso).filter(historyPublished); }

// Only curated features get a URL. Never derive a public page from an arbitrary
// timeline row, a translated title, an array index or an unpublished history.
const stories = new Map(STORIES.flatMap(story => {
  const file = raw(story.country);
  // Legacy timelines already use the year as their anchor. Only accept unique matches.
  if (file?.status !== "published" || !BY_ISO.has(story.country) ||
      file.events.filter(e => (e.id ?? String(e.from)) === story.id).length !== 1) return [];
  const slug = story.country + "-" + story.id;
  return [[slug, { ...story, path: "/church/history/" + slug, updated: story.updated && story.updated > file.updated ? story.updated : file.updated }] as const];
}));
export function historyStories() { return [...stories.values()]; }

export const historyPeople = PEOPLE.map(person => ({
  ...person, path: "/church/people/" + person.slug,
})).sort((a, b) => a.years.localeCompare(b.years));
const peopleByEvent = new Map<string, typeof historyPeople>();
for (const person of historyPeople) {
  for (const key of person.events) {
    const list = peopleByEvent.get(key) ?? [];
    list.push(person);
    peopleByEvent.set(key, list);
  }
}

export function historyPerson(slug: string, locale: Locale) {
  const person = historyPeople.find(entry => entry.slug === slug);
  if (!person) return null;
  const events = person.events.flatMap(key => {
    const iso = key.slice(0, 2);
    const history = churchHistory(iso, locale);
    const event = history?.events.find(item => item.anchor === "event-" + key);
    if (!history || !event) return [];
    return [{ iso, country: countryName(iso, locale), event,
      sources: history.sources.filter(s => event.sources.includes(s.id)) }];
  });
  if (!events.length) return null;
  const sources = new Map(events.flatMap(e => e.sources.map(s => [s.url, s.title + " · " + s.publisher] as const)));
  sources.delete(person.source.url);
  return {
    ...person, name: person.name[locale], lead: person.lead[locale], body: person.body[locale], events,
    related: historyPeople.filter(entry => person.related.includes(entry.slug)),
    sources: [person.source, ...Array.from(sources, ([url, title]) => ({ url, title }))],
  };
}

function storyLink(slug: string, locale: Locale) {
  const story = stories.get(slug);
  if (!story) return null;
  const event = raw(story.country)?.events.find(item => (item.id ?? String(item.from)) === story.id);
  return event ? { path: story.path, country: countryName(story.country, locale), title: pick(event.title, locale), year: event.year } : null;
}

export function historyStory(slug: string, locale: Locale) {
  const story = stories.get(slug);
  if (!story) return null;
  const history = churchHistory(story.country, locale);
  const event = history?.events.find(item => item.storyPath === story.path);
  if (!history || !event) return null;
  const ids = new Set([...event.sources, ...story.refs]);
  return {
    path: story.path, iso: story.country, country: countryName(story.country, locale),
    updated: story.updated, event, lead: story.lead[locale], people: story.people[locale],
    context: story.context[locale], impact: story.impact[locale], map: story.map,
    sources: [...history.sources.filter(s => ids.has(s.id)), ...(peopleByEvent.get(slug) ?? []).flatMap((p, i) =>
      history.sources.some(s => ids.has(s.id) && s.url === p.source.url) ? [] :
        [{ id: "bio-" + i, title: p.source.title, publisher: p.name[locale], url: p.source.url }])],
    related: story.related.map(key => storyLink(key, locale)).filter(link => link !== null),
  };
}

export type WorldEvent = HistoryEvent & { country: string };
/** Every published event in the reader's language, oldest first. */
export function worldEvents(locale: Locale): WorldEvent[] {
  return historyIsos().flatMap((iso) => churchHistory(iso, locale)!.events.map((event) => ({ ...event, country: iso })))
    .sort((a, b) => a.from - b.from || (a.to ?? a.from) - (b.to ?? b.from) || a.country.localeCompare(b.country));
}
