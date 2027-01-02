import type { MetadataRoute } from "next";
import { createTopicIndex } from "@/lib/sitemap-topics";
import { publicClient } from "@/lib/event-repository";
import { discoveryParams } from "@/lib/discovery-filters";
import { todayInCountry } from "@/lib/events";
import { COUNTRY_CODES, COUNTRY_PATHS, countries, isCountryCode } from "@/lib/countries";
import { regionPath, sitemapEntry, sitemapTopics, topicFilters, TOPIC_MIN_EVENTS, type PageTopic } from "@/lib/seo";
import type { CountryCode } from "@/lib/countries";
import { CHURCH_HOME } from "@/lib/churches";
import journeys from "../../content/church-history/journeys.json";
import readingGuides from "../../content/reading-guides.json";
import { paulGuide } from "@/lib/journey-index";
import { churchCountryPath, historyUpdated, historyIsos, historyStories, historyPeople } from "@/lib/church-history";
import { locales } from "@/lib/i18n";
import { PLAY_PATHS } from "@/lib/analytics-path";
import { TRAVEL_GUIDE_PATHS } from "@/lib/travel-guides";
import { blogPosts } from "@/lib/blog-data";
import { postPath } from "@/lib/blog";
import { SHOP_GUIDES, guideItemPath, guidePath, reviewedGuidePicks } from "@/lib/shop-guides";
import { shopItems, shopRows } from "@/lib/shop-data";
// topic null = the plain district page; counted the same way as the page itself.
type TopicTarget = { country: CountryCode; region: string; district?: string; path: string; topic: PageTopic | null };
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = ["/", ...COUNTRY_PATHS, "/community", "/community/shop"].map(path => sitemapEntry(path));
  const calendars = new Set<string>();
  // Each translation has its own canonical URL. Repeat the same reciprocal
  // alternates on every entry, without creating a duplicate x-default <loc>.
  function addTranslations(path: string, lastModified?: string) {
    const { alternates } = sitemapEntry(path);
    for (const locale of locales) {
      entries.push({ url: alternates.languages[locale], alternates, lastModified });
    }
  }
  addTranslations(CHURCH_HOME);
  addTranslations("/church/history");
  addTranslations("/church/journeys");
  addTranslations("/church/people");
  addTranslations("/festivals");
  for (const path of [...PLAY_PATHS,...TRAVEL_GUIDE_PATHS]) addTranslations(path);
  addTranslations(paulGuide.path, paulGuide.updated);
  for (const guide of readingGuides) addTranslations(guide.path, guide.updated);
  for (const journey of journeys) addTranslations("/church/journeys/" + journey.slug, journey.updated);
  for (const iso of historyIsos()) addTranslations(churchCountryPath(iso), historyUpdated(iso));
  for (const story of historyStories()) addTranslations(story.path, story.updated);
  for (const person of historyPeople) addTranslations(person.path, person.updated);
  // 룩픽 블로그: the list once there is a post, and every post.
  // Avoid caching an incomplete sitemap during a shop or blog outage.
  const posts = await blogPosts();
  if (posts.length) entries.push(sitemapEntry("/community/blog"), ...posts.map((post) => ({ url: sitemapEntry(postPath(post)).url, lastModified: post.editedAt })) /* Korean only: no language alternates */);
  const [items, rows] = await Promise.all([shopItems(), shopRows()]);
  for (const guide of SHOP_GUIDES) {
    entries.push({ url: sitemapEntry(guidePath(guide.slug)).url });
    for (const section of guide.sections) {
      const [pick] = reviewedGuidePicks(section.itemIds, items, rows);
      if (pick?.item.note) entries.push({ url: sitemapEntry(guideItemPath(pick.item.id)).url });
    }
  }
  const client = publicClient();
  const today = new Map(COUNTRY_CODES.map(code => [code, todayInCountry(code)]));
  const topics = createTopicIndex(today);
  const regions = new Map<string,string>();
  const regionCodes = new Set<string>();
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client.from("events").select("id,country_code,region_code,region,updated_at,district,source_name,category,title,tags,start_date,end_date,date_approximate")
      .eq("publication_status","published")
      .or(["source_name.is.null", "end_date.is.null", ...COUNTRY_CODES.map((code) => `and(country_code.eq.${code},end_date.gte.${todayInCountry(code)})`)].join(","))
      .order("id").range(offset,offset+999);
    if (error) throw Error("Could not generate sitemap");
    for (const event of data || []) {
      const country = isCountryCode(event.country_code) ? event.country_code : "kr";
      const current = event.end_date !== null && event.end_date >= today.get(country)!;
      // Imported listings need an active end date for topic counts. Detail URLs
      // include undated listings, but never past events (including local ones).
      if (event.source_name === null || current) topics.add(country, event);
      if (event.end_date !== null && !current) continue;
      const path = countries[country].path;
      calendars.add("/festivals" + path);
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
  for (const target of targets) {
    if (topics.matches(target, TOPIC_MIN_EVENTS)) {
      entries.push(sitemapEntry(target.path, target.topic ? discoveryParams(topicFilters(target.topic)) : {}));
    }
  }
  for (const path of ["/about", "/privacy", "/contact", ...calendars]) entries.push(sitemapEntry(path));
  if (entries.length > 50000) throw Error("Sitemap requires partitioning");
  return entries;
}
