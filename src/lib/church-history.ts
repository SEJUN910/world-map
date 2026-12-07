// Church history pages (content/church-history/<country>.<locale>.json). Drafts are written
// from public sources and published by the operator (status "published"); a draft shows
// only with ?preview=1 (noindex).
import type { Locale } from "./i18n";
import type { ChurchCountry } from "./churches";
import krKo from "../../content/church-history/kr.ko.json";
import krEn from "../../content/church-history/kr.en.json";
import krZh from "../../content/church-history/kr.zh-TW.json";
import twKo from "../../content/church-history/tw.ko.json";
import twEn from "../../content/church-history/tw.en.json";
import twZh from "../../content/church-history/tw.zh-TW.json";
import frKo from "../../content/church-history/fr.ko.json";
import frEn from "../../content/church-history/fr.en.json";
import frZh from "../../content/church-history/fr.zh-TW.json";

export type HistorySource = { id: number; title: string; publisher: string; url: string; accessed: string };
export type ChurchHistory = {
  country: ChurchCountry; locale: Locale; status: "draft" | "published"; updated: string;
  title: string; summary: string; overview: string[];
  timeline: { year: string; title: string; text: string; sources: number[] }[];
  issues: { title: string; asOf: string; text: string; sources: number[] }[];
  sources: HistorySource[];
};

const FILES: Record<ChurchCountry, Record<Locale, unknown>> = {
  kr: { ko: krKo, en: krEn, "zh-TW": krZh },
  tw: { ko: twKo, en: twEn, "zh-TW": twZh },
  fr: { ko: frKo, en: frEn, "zh-TW": frZh },
};

/** Only https links from the file are kept (the page renders them as links). */
function clean(value: unknown): ChurchHistory | null {
  const file = value as ChurchHistory | null;
  if (!file || typeof file.title !== "string" || !Array.isArray(file.timeline) || !Array.isArray(file.sources)) return null;
  return { ...file, status: file.status === "published" ? "published" : "draft", sources: file.sources.filter((source) => /^https?:\/\//.test(source.url)) };
}

/**
 * The history for a country in the reader's language (Korean only when that language's file
 * is missing or broken). Drafts only with `preview`.
 */
export function churchHistory(country: ChurchCountry, locale: Locale, preview = false): ChurchHistory | null {
  const file = clean(FILES[country][locale]) ?? clean(FILES[country].ko);
  if (!file) return null;
  if (file.status !== "published" && !preview) return null;
  return file;
}
/** Every language published: only then is the page listed in the sitemap (its language alternates all exist). */
export function historyPublished(country: ChurchCountry) {
  return Object.values(FILES[country]).every((file) => clean(file)?.status === "published");
}
