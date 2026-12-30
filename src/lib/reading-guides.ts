import content from "../../content/reading-guides.json";
import { countryByPath, isCountryCode, type CountryCode } from "./countries";
import type { Locale } from "./i18n";
import { localizedPath } from "./seo";
import { todayInCountry } from "./events";
import { guideDates } from "./guide-search";

export type Copy = Record<Locale, string>;
export type GuideSection = {
  heading: Copy; summary: Copy; when: string | Copy; pending?: boolean;
  sources: Record<string, string | undefined>; event?: string; eventCountry?: string;
  places?: Copy[]; links?: { name: Copy; path: string }[];
};
export type Guide = {
  path: string; updated: string; title: Copy; intro: Copy; tip: Copy; alsoIn?: string[];
  peopleIndex?: boolean; aliases?: string[];
  holyWeek?: { name: Copy; western: string; orthodox: string }[];
  sections: GuideSection[];
};
export const guides: Guide[] = content;

export function guideCountry(guide: Guide, section: GuideSection) {
  return isCountryCode(section.eventCountry) ? section.eventCountry : countryByPath("/" + guide.path.split("/")[2]);
}

export function guideDateLabel(section: GuideSection, locale: Locale) {
  return section.pending
    ? { ko: "2027 일정 미확인", en: "2027 dates unconfirmed", "zh-TW": "2027 日期待確認" }[locale]
    : typeof section.when === "string" ? section.when : section.when[locale];
}

const festivals = guides.filter(g => g.path.startsWith("/festivals/"));
export function destinationGuide(country: CountryCode, locale: Locale) {
  if (country !== "hk" && country !== "tw") return null;
  const today = todayInCountry(country);
  const guide = festivals.find(g => g.sections.some(s =>
    guideCountry(g, s) === country && !s.pending && guideDates(s.when).some(([, end]) => end >= today)));
  return guide ? { title: guide.title[locale], href: localizedPath(guide.path, locale) } : null;
}

export function eventGuideLinks(country: CountryCode, locale: Locale) {
  // Send only the small reverse index for this map, never the articles.
  return festivals.flatMap(guide => guide.sections.flatMap((section, index) =>
    section.event && guideCountry(guide, section) === country
      ? [{ id: section.event, title: guide.title[locale], href: localizedPath(guide.path, locale) + "#stop-" + index }]
      : []));
}
