// Church history tags, continents and the shapes the pages receive: no data, so client
// components can import it without pulling every country's file into the browser.
import type { Locale } from "./i18n";

export const HISTORY_TAGS = ["reformation", "mission", "bible", "founding", "split_union", "revival", "persecution", "social", "politics", "statistics"] as const;
export type HistoryTag = (typeof HISTORY_TAGS)[number];
/** Translation keys. */
export const HISTORY_TAG_LABELS: Record<HistoryTag, string> = {
  reformation: "종교개혁", mission: "선교 시작", bible: "성경 번역", founding: "교회·교단 설립", split_union: "분열·연합",
  revival: "부흥", persecution: "박해·순교", social: "교육·의료·사회", politics: "정치·법", statistics: "통계",
};
export function isHistoryTag(value: unknown): value is HistoryTag { return typeof value === "string" && (HISTORY_TAGS as readonly string[]).includes(value); }

export const CONTINENTS = ["asia", "europe", "africa", "north_america", "south_america", "oceania"] as const;
export type Continent = (typeof CONTINENTS)[number];
/** Translation keys. */
export const CONTINENT_LABELS: Record<Continent, string> = {
  asia: "아시아", europe: "유럽", africa: "아프리카", north_america: "북중미", south_america: "남미", oceania: "오세아니아",
};
export function isContinent(value: unknown): value is Continent { return typeof value === "string" && (CONTINENTS as readonly string[]).includes(value); }

export type HistorySource = { id: number; title: string; publisher: string; url: string; accessed: string };
export type HistoryImage = { src: string; page: string; author: string; license: string; licenseUrl: string | null; alt: string; width: number | null; height: number | null };
export type HistoryPlace = { name: string; latitude: number; longitude: number };
export type HistoryEvent = { anchor: string; people?: { path: string; name: string }[]; storyPath: string | null; place: HistoryPlace | null; year: string; from: number; to: number | null; tags: HistoryTag[]; title: string; text: string; sources: number[]; image: HistoryImage | null };
export type HistoryIssue = { asOf: string; tags: HistoryTag[]; title: string; text: string; sources: number[] };
/** One country's history in one language. */
export type ChurchHistory = {
  journey?: { path: string; hash: string; place: string; name: string; text: string };
  country: string; locale: Locale; status: "draft" | "published"; updated: string; firstYear: number | null;
  title: string; summary: string; overview: string[]; events: HistoryEvent[]; issues: HistoryIssue[]; sources: HistorySource[];
};

