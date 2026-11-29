// What an empty result page offers instead (.omc/plans/zero-result-suggestions.md).
// Pure: the caller passes the counting and "did you mean" lookups, so the order
// of the tries can be tested without a database.
import { emptyDiscoveryFilters, type DiscoveryFilters } from "./discovery-filters";
import { searchTarget, searchWords } from "./event-search";
import type { EventCategory } from "./event-categories";
import type { EventTag } from "./event-tags";
import type { FestivalEvent } from "./events";

/** One way out of an empty result, tried in this order; only the first that finds something is shown. */
export type ZeroResultAlternative =
  | { type: "unfiltered"; query: string; count: number }
  | { type: "partial"; word: string; count: number }
  | { type: "suggestion"; query: string };
/** Passed from the server to an empty result page. */
export type ZeroResult = { alternative: ZeroResultAlternative | null; recommended: FestivalEvent[] };

export type CountFn = (query: string, region: string, filters: DiscoveryFilters) => Promise<number>;

export function narrowsBeyondQuery(region: string, filters: DiscoveryFilters) {
  return !!(region || filters.when !== "all" || filters.bounds || filters.category || filters.tag || filters.theme);
}

/**
 * 1. Same words without the region and filters.
 * 2. With several words, the single word (filters kept) that finds the most.
 * 3. The closest published title, region or venue ("did you mean").
 * Without words there is nothing to relax: null.
 */
export async function pickAlternative({ query, region, filters, count, suggest }: {
  query: string; region: string; filters: DiscoveryFilters; count: CountFn; suggest: (query: string) => Promise<string | null>;
}): Promise<ZeroResultAlternative | null> {
  const text = query.trim();
  const words = searchWords(text);
  if (!words.length) return null;
  if (narrowsBeyondQuery(region, filters)) {
    const total = await count(text, "", emptyDiscoveryFilters);
    if (total > 0) return { type: "unfiltered", query: text, count: total };
  }
  if (words.length > 1) {
    const totals = await Promise.all(words.map((word) => count(word, region, filters)));
    let best = -1;
    totals.forEach((total, index) => { if (total > 0 && (best < 0 || total > totals[best])) best = index; });
    if (best >= 0) return { type: "partial", word: words[best], count: totals[best] };
  }
  const suggestion = (await suggest(text))?.trim();
  return suggestion && suggestion.toLowerCase() !== text.toLowerCase() ? { type: "suggestion", query: suggestion } : null;
}

/** Hints for the picks: the page's own filters first, else what the words stand for. */
export function recommendationHints(query: string, region: string, filters: DiscoveryFilters, regions: { code: string; name: string }[]) {
  const words = searchWords(query);
  let category: EventCategory | "" = filters.category;
  let tag: EventTag | "" = filters.tag;
  let regionCode = region;
  for (const word of words) {
    const target = searchTarget(word);
    if (!category && target?.category) category = target.category;
    if (!tag && target?.tag) tag = target.tag;
    if (!regionCode && [...word].length >= 2) regionCode = regions.find((item) => item.name.toLowerCase().includes(word) || word.includes(item.name.toLowerCase()))?.code || "";
  }
  return { region: regionCode, category, tag, words };
}
