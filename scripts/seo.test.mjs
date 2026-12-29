import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import ts from "typescript";
const compile = (source) => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`;
const file = (name) => readFile(new URL(`../src/lib/${name}.ts`, import.meta.url), "utf8");
const countries = compile(await file("countries"));
const messages = compile(await file("i18n/messages"));
const i18n = compile((await file("i18n/index")).replace('"./messages"', JSON.stringify(messages)));
const events = compile((await file("events")).replace('"./countries"', JSON.stringify(countries)));
process.env.NEXT_PUBLIC_SITE_URL = "https://festiva.test";
process.env.VERCEL_ENV = "production";
const site = compile(await file("site"));
const { resolveSiteUrl } = await import(site);
const eventTags = compile(await file("event-tags"));
const eventThemes = compile(await file("event-themes"));
const eventCategories = compile(await file("event-categories"));
let filtersSource = await file("discovery-filters");
for (const [name, value] of [["./events",events],["./event-categories",eventCategories],["./event-tags",eventTags],["./event-themes",eventThemes]]) filtersSource = filtersSource.replace(JSON.stringify(name), JSON.stringify(value));
const discoveryFilters = compile(filtersSource);
const { normalizeDiscoveryFilters } = await import(discoveryFilters);
const { createTopicIndex } = await import(compile((await file("sitemap-topics"))
  .replace('"./discovery-filters"', JSON.stringify(discoveryFilters))
  .replace('"./event-themes"', JSON.stringify(eventThemes))));
test("sitemap thresholds isolate districts, count each theme once and exclude approximate weekends", () => {
  const index = createTopicIndex(new Map([["kr", "2026-12-23"]]));
  const row = { region_code: "11", district: "A", tags: ["kids"], title: "FAMILLE",
    category: "festival", start_date: "2026-12-26", end_date: null, date_approximate: false };
  index.add("kr", row);
  index.add("kr", { ...row, date_approximate: true });
  index.add("kr", { ...row, district: "B", tags: [], start_date: "2026-12-18", end_date: "2026-12-26" });
  const target = { country: "kr", region: "11", topic: null };
  assert.equal(index.matches(target, 3), true);
  assert.equal(index.matches({ ...target, district: "A" }, 3), false);
  assert.equal(index.matches({ ...target, country: "fr", region: "" }, 1), false);
  assert.equal(index.matches({ ...target, topic: { kind: "category", value: "festival" } }, 3), true);
  const weekend = { ...target, topic: { kind: "weekend" } };
  assert.equal(index.matches(weekend, 2), true);
  assert.equal(index.matches(weekend, 3), false);
  const kids = { ...target, region: "", topic: { kind: "theme", value: "kids" } };
  assert.equal(index.matches(kids, 3), true);
  assert.equal(index.matches(kids, 4), false);
});
const { translate } = await import(i18n);
let source = await file("seo");
for (const [name, value] of [["./i18n",i18n],["./site",site],["./countries",countries],["./events",events],["./discovery-filters",discoveryFilters],["./event-themes",eventThemes]]) source = source.replace(JSON.stringify(name), JSON.stringify(value));
const { pageMetadata, localizedPath, eventStructuredData, serializeJsonLd, collectionStructuredData, sitemapEntry, sitemapUrl, eventDescription, pageTopic, explorerHeading, topicInSeason, sitemapTopics, topicFilters, regionPath, breadcrumbData, eventPrices, organizerName } = await import(compile(source));
test("canonical language/event/page URLs stay distinct and share reciprocal alternates", () => {
  const metadata = pageMetadata({ title:"Events",description:"Explore",path:"/korea",locale:"en",values:{page:2} });
  assert.equal(metadata.alternates.canonical,"https://festiva.test/korea?page=2&lang=en");
  assert.equal(metadata.alternates.languages["zh-TW"],"https://festiva.test/korea?page=2&lang=zh-TW");
  assert.equal(metadata.robots.index,true);
  assert.equal(pageMetadata({title:"Search",description:"Search",path:"/korea",locale:"ko",noindex:true}).robots.index,false);
  assert.equal(localizedPath("/taiwan?event=abc","zh-TW"),"/taiwan?event=abc&lang=zh-TW");
});
test("structured event data is honest, stable and safe inside script tags", () => {
  const event={id:"e",title:"<script>title</script>",description:"Description",countryCode:"tw",address:"Taipei, Taiwan",venue:"City Hall",region:"Taipei",latitude:25,longitude:121,startDate:"2026-12-31",endDate:"2027-01-01",eventStatus:"scheduled",poster:"https://expired.example/?token=secret"};
  const data=eventStructuredData(event,"en");
  const nights = eventStructuredData({ ...event, id: "16e39386-4728-4232-a890-d3bc0c2370c8", startDate: "2027-02-20", endDate: "2027-02-27" }, "en");
  assert.deepEqual(nights.map(n => [n.startDate, n.endDate]), [["2027-02-20","2027-02-20"],["2027-02-27","2027-02-27"]]);
  assert.equal(data.url,"https://festiva.test/taiwan?event=e&lang=en");
  assert.equal(data.image,"https://festiva.test/images/events/e");assert.equal(data.offers,undefined);assert.equal(data.organizer,undefined);
  assert.equal(eventStructuredData({...event,startDate:null},"en"),null);
  assert.equal(eventStructuredData({...event,address:""},"en"),null);
  assert.ok(!serializeJsonLd(data).includes("</script>")); assert.equal(JSON.parse(serializeJsonLd(data)).name,event.title);
  const list=collectionStructuredData("Events","/korea",[event],"en",2);
  assert.equal(list.mainEntity.itemListElement[0].position,25);assert.equal(list.mainEntity.itemListElement[0]["@type"],"ListItem");
});
test("production canonical origins never inherit preview hosts or localhost configuration", () => {
  assert.equal(resolveSiteUrl("http://localhost:3000","festiva.vercel.app"),"https://festiva.vercel.app");
  assert.equal(resolveSiteUrl("https://festiva.test/path?q=x","other.vercel.app"),"https://festiva.test");
  assert.equal(resolveSiteUrl("javascript:alert(1)"),"http://localhost:3000");
});
test("sitemap URLs are escaped for XML, once", () => {
  const entry = sitemapEntry("/korea", { event: "abc" });
  assert.equal(entry.url, "https://festiva.test/korea?event=abc&amp;lang=ko");
  assert.equal(entry.alternates.languages["zh-TW"], "https://festiva.test/korea?event=abc&amp;lang=zh-TW");
  assert.equal(entry.alternates.languages["x-default"], "https://festiva.test/korea?event=abc&amp;lang=ko");
  assert.equal(sitemapEntry("/").url, "https://festiva.test/?lang=ko");
  assert.equal(sitemapUrl("a?x=1&amp;y=2"), "a?x=1&amp;y=2");
  for (const value of [entry.url, ...Object.values(entry.alternates.languages)]) assert.ok(!/&(?!amp;)/.test(value), value);
});
test("titles get the brand unless they already name it", () => {
  assert.equal(pageMetadata({ title: "Festivals and local events in South Korea", description: "d", path: "/korea", locale: "en" }).title, "Festivals and local events in South Korea");
  assert.deepEqual(pageMetadata({ title: "루크맵 — 지도로 만나는 우리 동네 행사", description: "d", path: "/", locale: "ko" }).title, { absolute: "루크맵 — 지도로 만나는 우리 동네 행사" });
  assert.deepEqual(pageMetadata({ title: "LukeMap — Discover events on the globe", description: "d", path: "/", locale: "en" }).title, { absolute: "LukeMap — Discover events on the globe" });
  const ko = pageMetadata({ title: "한국의 축제와 동네 행사", description: "d", path: "/korea", locale: "ko" });
  assert.equal(ko.openGraph.siteName, "루크맵"); assert.equal(ko.openGraph.title, "한국의 축제와 동네 행사 | 루크맵");
  assert.equal(pageMetadata({ title: "Events", description: "d", path: "/korea", locale: "zh-TW" }).openGraph.siteName, "LukeMap");
  assert.equal(pageMetadata({ title: "Festival Paris", description: "d", path: "/france", locale: "en" }).title, "Festival Paris");
});
test("event snippets lead with when and where, then the description, within 160 characters", () => {
  const event = { title: "러브액츄얼리", description: "관람료: 전석무료   문의: 054-955-3832", venue: "청주한국공예관", region: "충청북도", address: "충북 청주시", startDate: "2026-12-23", endDate: "2026-12-25" };
  assert.equal(eventDescription(event), "2026.12.23 — 2026.12.25 · 청주한국공예관 · 충청북도. 관람료: 전석무료 문의: 054-955-3832");
  assert.equal(eventDescription({ ...event, venue: "충청북도", endDate: "2026-12-23" }), "2026.12.23 · 충청북도. 관람료: 전석무료 문의: 054-955-3832");
  assert.equal(eventDescription({ ...event, startDate: null, venue: "", region: "", description: "" }), "충북 청주시");
  assert.equal(eventDescription({ title: "Only a title" }), "Only a title");
  const long = eventDescription({ ...event, description: "가".repeat(400) });
  assert.equal(Array.from(long).length, 160); assert.ok(long.endsWith("…"));
});

test("topic pages: exactly one category, theme or weekend, with nothing else narrowing", () => {
  const f = (values) => normalizeDiscoveryFilters(values);
  assert.deepEqual(pageTopic(f({ category: "festival" })), { kind: "category", value: "festival" });
  assert.deepEqual(pageTopic(f({ theme: "kids" })), { kind: "theme", value: "kids" });
  assert.deepEqual(pageTopic(f({ when: "weekend" })), { kind: "weekend" });
  assert.equal(pageTopic(f({})), null);
  assert.equal(pageTopic(f({ category: "other" })), null);
  assert.equal(pageTopic(f({ category: "festival", theme: "kids" })), null);
  assert.equal(pageTopic(f({ category: "festival", when: "weekend" })), null);
  assert.equal(pageTopic(f({ category: "festival", tag: "food" })), null);
  assert.equal(pageTopic(f({ when: "today" })), null);
  assert.equal(pageTopic(f({ theme: "kids", when: "month" })), null);
  assert.equal(pageTopic(f({ category: "festival", bounds: "126,37,127,38" })), null);
  assert.equal(pageTopic(f({ category: "festival" }), "불꽃"), null);
});
test("topic titles name the place and topic in each language; plain pages keep their titles", () => {
  const ko = (key, values) => translate("ko", key, values), en = (key, values) => translate("en", key, values), zh = (key, values) => translate("zh-TW", key, values);
  const f = (values) => normalizeDiscoveryFilters(values);
  assert.equal(explorerHeading(ko, "kr", undefined, f({ category: "festival" })), "대한민국 축제");
  assert.equal(explorerHeading(ko, "kr", "서울특별시", f({ when: "weekend" })), "서울특별시 이번 주말 행사");
  assert.equal(explorerHeading(ko, "kr", undefined, f({ theme: "christmas" })), "대한민국 크리스마스 행사");
  assert.equal(explorerHeading(en, "fr", undefined, f({ category: "exhibition" })), "Exhibitions in France");
  assert.equal(explorerHeading(en, "kr", undefined, f({ theme: "kids" })), "With kids: events in South Korea");
  assert.equal(explorerHeading(zh, "tw", undefined, f({ category: "performance" })), "台灣表演");
  assert.equal(explorerHeading(ko, "kr", undefined, f({})), "한국의 축제와 동네 행사");
  assert.equal(explorerHeading(ko, "kr", "부산광역시", f({ category: "festival", theme: "kids" })), "부산광역시의 축제와 행사");
});
test("season topics count only in their window; sitemap topics follow the season", () => {
  assert.equal(topicInSeason({ kind: "theme", value: "christmas" }, "2026-12-02"), true);
  assert.equal(topicInSeason({ kind: "theme", value: "christmas" }, "2026-06-01"), false);
  assert.equal(topicInSeason({ kind: "theme", value: "kids" }, "2026-06-01"), true);
  assert.equal(topicInSeason({ kind: "weekend" }, "2026-06-01"), true);
  const december = sitemapTopics("2026-12-02", true).map((topic) => topic.value || topic.kind);
  assert.ok(december.includes("christmas") && december.includes("yearend") && !december.includes("spring"));
  assert.deepEqual(sitemapTopics("2026-12-02", false).map((topic) => topic.value || topic.kind), ["festival", "exhibition", "performance", "weekend"]);
  assert.equal(topicFilters({ kind: "weekend" }).when, "weekend");
  assert.equal(topicFilters({ kind: "category", value: "festival" }).category, "festival");
});

test("district pages: encoded paths under the 시·도, place names in headings, four-level breadcrumbs", () => {
  assert.equal(regionPath("서울특별시"), "/regions/%EC%84%9C%EC%9A%B8%ED%8A%B9%EB%B3%84%EC%8B%9C");
  assert.equal(regionPath("대구광역시", "중구"), "/regions/%EB%8C%80%EA%B5%AC%EA%B4%91%EC%97%AD%EC%8B%9C/%EC%A4%91%EA%B5%AC");
  assert.notEqual(regionPath("서울특별시", "중구"), regionPath("대구광역시", "중구"));
  const ko = (key, values) => translate("ko", key, values);
  const f = (values) => normalizeDiscoveryFilters(values);
  assert.equal(explorerHeading(ko, "kr", "서울특별시 종로구", f({})), "서울특별시 종로구의 축제와 행사");
  assert.equal(explorerHeading(ko, "kr", "서울특별시 종로구", f({ category: "performance" })), "서울특별시 종로구 공연");
  const crumbs = breadcrumbData("kr", "ko", [{ name: "서울특별시", path: regionPath("서울특별시") }, { name: "종로구", path: regionPath("서울특별시", "종로구") }]);
  assert.deepEqual(crumbs.itemListElement.map((item) => item.name), ["루크맵", "SOUTH KOREA", "서울특별시", "종로구"]);
  assert.equal(crumbs.itemListElement[3].item, "https://festiva.test/regions/%EC%84%9C%EC%9A%B8%ED%8A%B9%EB%B3%84%EC%8B%9C/%EC%A2%85%EB%A1%9C%EA%B5%AC?lang=ko");
  assert.equal(breadcrumbData("kr", "ko").itemListElement.length, 2);
});

test("organizer and offers come only from what the feed states", () => {
  const base = { id:"11111111-1111-4111-8111-111111111111", countryCode:"kr", title:"강릉 단오제", description:"", startDate:"2027-06-01", endDate:"2027-06-08", address:"강원특별자치도 강릉시 단오장길 1", venue:"단오장", region:"강원특별자치도", latitude:37.75, longitude:128.9, officialUrl:"https://www.danojefestival.or.kr/" };
  const plain = eventStructuredData(base, "ko");
  assert.equal(plain.organizer, undefined);
  assert.equal(plain.offers, undefined);
  assert.equal(plain.performer, undefined);
  const full = eventStructuredData({ ...base, organizer:"강릉시, (재)강릉단오제위원회 033-641-1593", priceInfo:"성인 5,000원 / 청소년 3천원 / 7세 이하 무료" }, "ko");
  assert.deepEqual(full.organizer, { "@type":"Organization", name:"강릉시, (재)강릉단오제위원회" });
  assert.deepEqual(full.offers.map((offer) => offer.price), [0, 3000, 5000]);
  assert.ok(full.offers.every((offer) => offer.priceCurrency === "KRW" && offer.url === "https://www.danojefestival.or.kr/"));
  const free = eventStructuredData({ ...base, officialUrl:"", priceInfo:"무료" }, "ko");
  assert.deepEqual(free.offers, { "@type":"Offer", price:0, priceCurrency:"KRW", url:free.url });
});
test("prices need their currency next to them", () => {
  assert.deepEqual(eventPrices("1만원", "KRW"), [10000]);
  assert.deepEqual(eventPrices("1만 5천원 (현장 2만원)", "KRW"), [15000, 20000]);
  assert.deepEqual(eventPrices("무료 (사전 예약)", "KRW"), [0]);
  assert.deepEqual(eventPrices("무료(일부 체험 유료)", "KRW"), []);
  assert.deepEqual(eventPrices("무료 주차, 입장료 8,000원", "KRW"), [8000]);
  assert.deepEqual(eventPrices("2027년 5월 3일 10시, 만 7세 이상", "KRW"), []);
  assert.deepEqual(eventPrices("유료", "KRW"), []);
  assert.deepEqual(eventPrices("-", "KRW"), []);
  assert.deepEqual(eventPrices("gratuit — Entrée libre", "EUR"), [0]);
  assert.deepEqual(eventPrices("payant — Plein tarif : 12,50 €, réduit 8 €", "EUR"), [8, 12.5]);
  assert.deepEqual(eventPrices("$280, $220, $160", "HKD"), [160, 220, 280]);
  assert.deepEqual(eventPrices("Free admission", "HKD"), [0]);
  assert.deepEqual(eventPrices("免費", "TWD"), [0]);
  assert.deepEqual(eventPrices("全票 NT$1,200、優待票 600元", "TWD"), [600, 1200]);
  assert.deepEqual(eventPrices("100 baht", "THB"), []);
  assert.equal(organizerName(" - "), "");
  assert.equal(organizerName("<b>Leisure and Cultural Services Department</b>"), "Leisure and Cultural Services Department");
});
