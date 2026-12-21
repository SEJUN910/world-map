import type { MetadataRoute } from "next";
import { unstable_cache } from "next/cache";
import { countEvents, publicClient } from "@/lib/event-repository";
import { discoveryParams, emptyDiscoveryFilters } from "@/lib/discovery-filters";
import { todayInCountry } from "@/lib/events";
import { COUNTRY_CODES, COUNTRY_PATHS, countries, isCountryCode } from "@/lib/countries";
import { regionPath, sitemapEntry, sitemapTopics, topicFilters, TOPIC_MIN_EVENTS, type PageTopic } from "@/lib/seo";
import type { CountryCode } from "@/lib/countries";
import { CHURCH_HOME } from "@/lib/churches";
import { churchCountryPath, churchHistory, historyIsos } from "@/lib/church-history";
import { blogPosts } from "@/lib/blog-data";
import { postPath } from "@/lib/blog";
import { SHOP_GUIDES, guideItemPath, guidePath, reviewedGuidePicks } from "@/lib/shop-guides";
import { shopItems, shopRows } from "@/lib/shop-data";
// topic null = the plain district page; counted the same way as the page itself.
type TopicTarget = { country: CountryCode; region: string; district?: string; path: string; topic: PageTopic | null };
// One failed count leaves only that page out (-1), not every topic page.
async function countTargets(targets: TopicTarget[]) {
  const counts: number[] = [];
  let failed = false;
  for (let i = 0; i < targets.length; i += 12) {
    const settled = await Promise.allSettled(targets.slice(i, i + 12).map(({ country, region, district, topic }) => countEvents({ country, region, district, filters: topic ? topicFilters(topic) : emptyDiscoveryFilters })));
    for (const result of settled) { failed ||= result.status === "rejected"; counts.push(result.status === "fulfilled" ? result.value : -1); }
  }
  return { counts, failed };
}
// A few hundred counts, so they are kept for an hour instead of rerun on every sitemap request.
// A run with a failed count throws, so it is not cached; the sitemap then uses that run's partial counts.
const topicCounts = unstable_cache(async (targets: TopicTarget[]) => {
  const { counts, failed } = await countTargets(targets);
  if (failed) throw Object.assign(new Error("Some sitemap topic counts failed"), { counts });
  return counts;
}, ["sitemap-topic-counts"], { revalidate: 3600 });
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // LukeMap Church: its home, the world timeline, and each country with a published history (the indexed page).
  const churchPages = [CHURCH_HOME, "/church/history", ...historyIsos().map(churchCountryPath)];
  // A country's history page says when its file was last updated.
  const churchUpdated = new Map(historyIsos().map((iso) => [churchCountryPath(iso), churchHistory(iso, "ko")?.updated]));
  const entries: MetadataRoute.Sitemap = ["/", ...COUNTRY_PATHS, "/dart", ...churchPages, "/community", "/community/shop"].map((path) => {
    const updated = churchUpdated.get(path);
    return updated ? { ...sitemapEntry(path), lastModified: updated } : sitemapEntry(path);
  });
  // 룩픽 블로그: the list once there is a post, and every post.
  const posts = await blogPosts().catch(() => []);
  if (posts.length) entries.push(sitemapEntry("/community/blog"), ...posts.map((post) => ({ url: sitemapEntry(postPath(post)).url, lastModified: post.editedAt })) /* Korean only: no language alternates */);
  const [items, rows] = await Promise.all([shopItems().catch(() => []), shopRows().catch(() => ({}))]);
  for (const guide of SHOP_GUIDES) {
    entries.push({ url: sitemapEntry(guidePath(guide.slug)).url });
    for (const section of guide.sections) {
      const [pick] = reviewedGuidePicks(section.itemIds, items, rows);
      if (pick?.item.note) entries.push({ url: sitemapEntry(guideItemPath(pick.item.id)).url });
    }
  }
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
        const path = regionPath(event.region_code);
        if (!regions.has(path) || regions.get(path)! < event.updated_at) regions.set(path,event.updated_at);
        regionCodes.add(event.region_code);
      }
    }
    if (!data || data.length < 1000) break;
  }
  for (const [path,lastModified] of regions) entries.push({ ...sitemapEntry(path), lastModified });
  const { data: districtRows, error: districtError } = await client.from("event_districts").select("region_code,district,listed").eq("country_code", "kr").gte("listed", TOPIC_MIN_EVENTS).order("region_code").order("district");
  if (districtError) console.error("Sitemap districts failed", districtError);
  const districts = (districtRows || []).flatMap((row) => row.region_code && row.district ? [{ region: row.region_code, district: row.district }] : []);
  // Topic pages ("대한민국 축제", "서울특별시 이번 주말 행사") with enough listings; see .omc/plans/search-and-share.md.
  const targets: TopicTarget[] = [
    ...COUNTRY_CODES.flatMap((country) => sitemapTopics(todayInCountry(country), true).map((topic) => ({ country, region: "", path: countries[country].path, topic }))),
    ...[...regionCodes].sort().flatMap((region) => sitemapTopics(todayInCountry("kr"), false).map((topic) => ({ country: "kr" as const, region, path: regionPath(region), topic }))),
    // District pages and their topics (.omc/plans/district-pages.md), for districts with enough events.
    ...districts.flatMap(({ region, district }) => [null, ...sitemapTopics(todayInCountry("kr"), false)].map((topic) => ({ country: "kr" as const, region, district, path: regionPath(region, district), topic }))),
  ];
  const counts = await topicCounts(targets).catch((error: { counts?: number[] }) => { console.error("Sitemap topic counts failed", error); return error?.counts || []; });
  targets.forEach(({ path, topic }, i) => { if (counts[i] >= TOPIC_MIN_EVENTS) entries.push(sitemapEntry(path, topic ? discoveryParams(topicFilters(topic)) : {})); });
  if (entries.length > 50000) throw Error("Sitemap requires partitioning");
  return entries;
}
