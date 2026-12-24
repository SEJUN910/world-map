import "server-only";
import { churchCountryPath, countryName, historyCountry, historyIsos, worldEvents } from "./church-history";
import type { Locale } from "./i18n";
import { localizedPath } from "./seo";

export const centuryOf = (year: number) => Math.floor((year - 1) / 100) + 1;

function buildTimeline(locale: Locale) {
  const events = worldEvents(locale);
  const centuries = new Set<number>();
  for (const event of events) {
    // A long-running event is discoverable in every century it crosses.
    const end = centuryOf(event.to ?? event.from);
    for (let first = centuryOf(event.from); first <= end; first++) centuries.add(first);
  }
  const countries = historyIsos().map(iso => ({
    iso, continent: historyCountry(iso)?.continent,
    link: { name: countryName(iso, locale), href: localizedPath(churchCountryPath(iso), locale) },
  })).sort((a, b) => a.link.name.localeCompare(b.link.name, locale));
  const byIso = new Map(countries.map(country => [country.iso, country]));
  return { events, centuries: [...centuries].sort((a, b) => a - b), countries, byIso };
}

// All inputs are published JSON bundled with this release. At most three
// language variants. Never retain a request, search text, account or results.
const timelines = new Map<Locale, ReturnType<typeof buildTimeline>>();
export function worldTimeline(locale: Locale) {
  let value = timelines.get(locale);
  if (!value) {
    value = buildTimeline(locale);
    timelines.set(locale, value);
  }
  return value;
}
