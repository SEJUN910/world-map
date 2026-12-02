import type { MetadataRoute } from "next";
import { unstable_cache } from "next/cache";
import { countEvents, publicClient } from "@/lib/event-repository";
import { discoveryParams } from "@/lib/discovery-filters";
import { todayInCountry } from "@/lib/events";
import { COUNTRY_CODES, COUNTRY_PATHS, countries, isCountryCode } from "@/lib/countries";
import { sitemapEntry, sitemapTopics, topicFilters, TOPIC_MIN_EVENTS, type PageTopic } from "@/lib/seo";
import type { CountryCode } from "@/lib/countries";
type TopicTarget = { country: CountryCode; region: string; path: string; topic: PageTopic };
// About a hundred counts, so they are kept for an hour instead of rerun on every sitemap request.
// A failed count leaves that page out this time (and is not cached).
const topicCounts = unstable_cache(async (targets: TopicTarget[]) => {
  const counts: number[] = [];
  for (let i = 0; i < targets.length; i += 8) {
    counts.push(...await Promise.all(targets.slice(i, i + 8).map(({ country, region, topic }) => countEvents({ country, region, filters: topicFilters(topic) }))));
  }
  return counts;
}, ["sitemap-topic-counts"], { revalidate: 3600 });
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = ["/", ...COUNTRY_PATHS].map((path) => sitemapEntry(path));
  const client = publicClient();
  const regions = new Map<string,string>();
  const regionCodes = new Set<string>();
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client.from("events").select("id,country_code,region_code,region,updated_at")
      .eq("publication_status","published")
      .or(["end_date.is.null", ...COUNTRY_CODES.map((code) => `and(country_code.eq.${code},end_date.gte.${todayInCountry(code)})`)].join(","))
      .order("id").range(offset,offset+999);
    if (error) throw Error("Could not generate sitemap");
    for (const event of data || []) {
      const path = countries[isCountryCode(event.country_code) ? event.country_code : "kr"].path;
      entries.push({ ...sitemapEntry(path, { event: event.id }), lastModified: event.updated_at });
      if (event.country_code === "kr" && event.region.trim()) {
        const regionPath = `/regions/${encodeURIComponent(event.region_code)}`;
        if (!regions.has(regionPath) || regions.get(regionPath)! < event.updated_at) regions.set(regionPath,event.updated_at);
        regionCodes.add(event.region_code);
      }
    }
    if (!data || data.length < 1000) break;
  }
  for (const [path,lastModified] of regions) entries.push({ ...sitemapEntry(path), lastModified });
  // Topic pages ("대한민국 축제", "서울특별시 이번 주말 행사") with enough listings; see .omc/plans/search-and-share.md.
  const targets: TopicTarget[] = [
    ...COUNTRY_CODES.flatMap((country) => sitemapTopics(todayInCountry(country), true).map((topic) => ({ country, region: "", path: countries[country].path, topic }))),
    ...[...regionCodes].sort().flatMap((region) => sitemapTopics(todayInCountry("kr"), false).map((topic) => ({ country: "kr" as const, region, path: `/regions/${encodeURIComponent(region)}`, topic }))),
  ];
  const counts = await topicCounts(targets).catch((error) => { console.error("Sitemap topic counts failed", error); return [] as number[]; });
  targets.forEach(({ path, topic }, i) => { if (counts[i] >= TOPIC_MIN_EVENTS) entries.push(sitemapEntry(path, discoveryParams(topicFilters(topic)))); });
  if (entries.length > 50000) throw Error("Sitemap requires partitioning");
  return entries;
}
