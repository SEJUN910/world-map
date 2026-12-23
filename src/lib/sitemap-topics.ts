import type { CountryCode } from "./countries";
import { discoveryDateRange, emptyDiscoveryFilters } from "./discovery-filters";
import { EVENT_THEMES } from "./event-themes";
import type { PageTopic } from "./seo";
import type { Database } from "./supabase/database.types";

type Row = Pick<Database["public"]["Tables"]["events"]["Row"],
  "region_code" | "district" | "title" | "tags" | "category" | "date_approximate" | "start_date" | "end_date">;
type Target = { country: CountryCode; region: string; district?: string; topic: PageTopic | null };

// Reuse the sitemap scan instead of sending a separate database request for
// every country, region, district and topic. Only the threshold matters.
export function createTopicIndex(today: ReadonlyMap<CountryCode, string>) {
  const groups = new Map<string, Row[]>();
  function addTo(key: string, row: Row) {
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return {
    add(country: CountryCode, row: Row) {
      addTo(country, row);
      if (country !== "kr" || !row.region_code) return;
      addTo(JSON.stringify([country, row.region_code]), row);
      if (row.district) addTo(JSON.stringify([country, row.region_code, row.district]), row);
    },
    matches({ country, region, district, topic }: Target, minimum: number) {
      const key = region ? JSON.stringify(district ? [country, region, district] : [country, region]) : country;
      const rows = groups.get(key);
      if (!rows || rows.length < minimum) return false;
      if (!topic) return true;
      const weekend = topic.kind === "weekend"
        ? discoveryDateRange({ ...emptyDiscoveryFilters, when: "weekend" }, country, today.get(country)) : null;
      const theme = topic.kind === "theme" ? EVENT_THEMES[topic.value] : null;
      let count = 0;
      for (const row of rows) {
        if (topic.kind === "category" && row.category !== topic.value) continue;
        if (weekend && (row.date_approximate || !row.start_date || row.start_date > weekend.to ||
            (row.end_date ?? row.start_date) < weekend.from)) continue;
        if (theme) {
          const title = row.title.toLowerCase();
          if (!theme.tags.some(tag => row.tags.includes(tag)) &&
              !theme.words.some(word => title.includes(word.toLowerCase()))) continue;
        }
        if (++count >= minimum) return true;
      }
      return false;
    },
  };
}
