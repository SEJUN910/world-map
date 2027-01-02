import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Response } from "miniflare";
import { fixtureWorker, ref } from "./fixture-worker.mjs";
const admin = "00000000-0000-4000-8000-000000000001";
const origin = "https://lukearound.com";
const image = "https://file.notion.so/local-test-only";
const blog = "a".repeat(32);
const product = "OfflineFixtureProduct";
const shop = "OfflineFixtureItem";
const festival = {id:"d7132e3d-492e-4d8f-986f-a76bcef5aa20",title:"Winter & Spring",region:"Seoul",region_code:"seoul",country_code:"kr",source_name:"fixture",start_date:"2099-01-20",end_date:"2099-01-21",date_approximate:false,venue:"Theatre",address:"Test street",description:"A winter concert.",event_status:"scheduled",publication_status:"published",category:"other",tags:[],longitude:127,latitude:37,updated_at:"2026-12-28T01:00:00Z"};
// All identifiers, credentials and service responses below are fictional.
const opts = {
  ADMIN_USER_ID: admin, ANALYTICS_WRITE_KEY: "local-placeholder-analytics",
  NOTION_TOKEN: "local-placeholder-notion", NOTION_BLOG_DATABASE_ID: blog,
  GEOAPIFY_API_KEY: "local-placeholder-geocode", GOOGLE_SITE_VERIFICATION: "offline-google", NAVER_SITE_VERIFICATION: "offline-naver"
};
const user = { id: admin, app_metadata: { provider: "google", role: "admin" }, user_metadata: { full_name: "Fixture" }, is_anonymous: false };
const counts = new Map();
const pending = [];
const guides = JSON.parse(readFileSync(new URL("../content/reading-guides.json", import.meta.url)));
const calendarRows = guides.flatMap(g => g.sections.flatMap(s => {
  if (!s.event) return [];
  const code = s.eventCountry || { korea: "kr", hongkong: "hk", taiwan: "tw" }[g.path.split("/")[2]];
  const [start, last] = s.pending ? ["2027.05.01"] : s.when.split(/–| · /);
  const end = last && !last.includes(":") ? start.slice(0, -last.length) + last : start;
  return [{ id: s.event, country_code: code, start_date: start.replaceAll(".", "-"), end_date: end.replaceAll(".", "-"),
    event_status: "scheduled", date_approximate: !!s.pending }];
}));
let guideReads = 0;
let calendarMode = "normal";
const json = data => new Response(JSON.stringify(data), { headers: { "content-type": "application/json" } });
// No network fallback. Miniflare directs every subrequest to this handler.
async function mock(req) {
  const url = new URL(req.url);
  const path = url.pathname;
  const kind = path.startsWith("/rest/v1/") ? path.split("/")[3] : url.host === "api.notion.com" ? "notion" : url.host === "api.geoapify.com" ? "geo" : path;
  counts.set(kind, (counts.get(kind) || 0) + 1);
  if (url.hostname === ref + ".supabase.co") {
    if (path === "/auth/v1/user")
      return json(user);
    if (path === "/auth/v1/token")
      return json({ access_token: "local-fixture", refresh_token: "local-refresh", token_type: "bearer", expires_in: 3600, user });
    if (req.method === "HEAD")
      return new Response(null, { headers: { "content-range": "*/0" } });
    if (path === "/rest/v1/rpc/record_analytics_v2") {
      const payload = await req.json();
      const valid = payload.p_key === opts.ANALYTICS_WRITE_KEY && payload.p_path === "/community";
      if (valid)
        counts.set("correctAnalytics", 1);
      return valid ? json(true) : new Response(null, { status: 403 });
    }
    if (path === "/rest/v1/shop_items")
      return json([{ id: "local-item", category: "book", status: "published", name: shop, note: "local", keyword: "test", tags: [], sort: 1 }]);
    if (path === "/rest/v1/shop_products")
      return json([{ item_key: "local-item", results: [{ id: "123", name: product, price: 15000, url: "https://link.coupang.com/a/local-only" }], pinned_product_id: null, fetched_at: "2026-12-22T00:00:00Z" }]);
    if (path === "/rest/v1/blog_posts")
      return json([{ notion_id: blog }]);
    if (path === "/rest/v1/events" && url.searchParams.get("publication_status") === "eq.published") {
      const select = url.searchParams.get("select") || "";
      if (url.searchParams.get("id") === "eq." + festival.id) return json([festival]);
      if(select.startsWith("id,title,country_code,region,region_code,venue,address,latitude") && url.searchParams.get("category")==="eq.festival"){
        const day=url.searchParams.get("start_date")?.slice(4);
        return json([{...festival,title:"Family weekend fixture 가족 행사",tags:["kids"],category:"festival",start_date:day,end_date:day,price_info:"무료",official_url:"https://example.com/test"}]);
      }
      if (select === "id,country_code,event_status,start_date,end_date,date_approximate" && url.searchParams.get("id")?.startsWith("in.(")) {
        guideReads++;
        if (calendarMode === "missing") return json([]);
        const rows = calendarRows.filter(r => url.searchParams.get("id").includes(r.id));
        return json(calendarMode === "normal" ? rows : rows.map((row, i) =>
          i === 0 ? { ...row, event_status: "cancelled" } : i === 1 ? { ...row, event_status: "postponed" }
          : i === 2 ? { ...row, start_date: "2027-02-13", end_date: "2027-02-14" } : row));
      }
      if (select.startsWith("id,country_code,region_code,region,updated_at") ||
          (select.startsWith("id,title,region,start_date") && url.searchParams.get("country_code") === "eq.kr" &&
          url.searchParams.get("or")?.includes("end_date.gte."))) return json([festival]);
    }
    if (path.startsWith("/rest/v1/"))
      return json([]);
  }
  if (url.host === "api.notion.com")
    return json({ properties: {}, cover: { type: "file", file: { url: image } } });
  if (url.host === "api.geoapify.com")
    return json({ results: [{ lat: 37.55, lon: 126.98, country_code: "kr", formatted: "MapFixture" }] });
  pending.push("unexpected request");
  return new Response(null, { status: 502 });
}
const mf = fixtureWorker(opts, mock);
let failures = 0, checks = 0;
function test(label, value) {
  checks++;
  console.log(value ? "OK" : "FAIL", label);
  if (!value) failures++;
}
async function local(path, init = {}) {
  const r = await mf.dispatchFetch(new URL(path, origin).href, { redirect: "manual", ...init });
  const body = await r.text();
  return { status: r.status, body, location: r.headers.get("location"), headers: r.headers };
}
try {
  const policy = await local("/robots.txt", { headers: { "user-agent": "GPTBot" } });
  const general = policy.body.split(/\n\n/)[0];
  test("public event crawl allowed, map variations excluded", policy.status === 200 &&
    general.includes("Allow: /") && !general.includes("event=") && general.includes("/*&bounds=") &&
    policy.body.includes("User-agent: GPTBot"));
  const denied = await local("/church/history", { headers: { "user-agent": "SemrushBot/7" } });
  test("unwanted crawler stopped before rendering", denied.status === 403 && denied.body === "");
  const seo = await local("/church/history");
  const seller = await local("/ads.txt");
  test("AdSense seller matches the verification metadata without loading ads", seller.status === 200 &&
    seller.body.trim() === "google.com, pub-6123419005308593, DIRECT, f08c47fec0942fa0" &&
    seo.body.includes('name="google-adsense-account" content="ca-pub-6123419005308593"') &&
    !seo.body.includes("pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"));
  test("SEO tags", seo.status === 200 && ["google-site-verification", "offline-google", "naver-site-verification", "offline-naver"].every(v => seo.body.includes(v)));
  test("server placeholders absent from public HTML", ![opts.NOTION_TOKEN, opts.ANALYTICS_WRITE_KEY, opts.GEOAPIFY_API_KEY].some(v => seo.body.includes(v)));
  const timeline = r => r.body.match(/<main id="main" class="church-home church-world">[\s\S]*?<\/main>/)?.[0] ?? "";
  const rowCount = r => (timeline(r).match(/<li class="church-world__item/g) ?? []).length;
  test("timeline renders all 80 rows and links in the initial HTML",
    rowCount(seo) === 80 && timeline(seo).includes("church-world__country") && timeline(seo).includes("page=2"));
  const english = await local("/church/history", { headers: { cookie: "festiva-language=en" } });
  const chinese = await local("/church/history?lang=zh-TW", { headers: { cookie: "festiva-language=en" } });
  test("language variants remain separate and explicit language wins",
    rowCount(english) === 80 && rowCount(chinese) === 80 &&
    timeline(english).includes("lang=en") && timeline(chinese).includes("lang=zh-TW") &&
    !timeline(english).includes("lang=zh-TW") && !timeline(chinese).includes("lang=en"));
  const second = await local("/church/history?page=2");
  const links = [
    ["korea", "ko", "여의도순복음교회", "yoido", "/church/korea?tab=churches&amp;at=37.53095,126.92332&amp;lang=ko"],
    ["japan", "en", "Ballagh", "yokohama-kaigan", "https://www.openstreetmap.org/?mlat=35.446941&amp;mlon=139.643861"],
    ["germany", "zh-TW", "萊比錫", "leipzig", "https://www.openstreetmap.org/?mlat=51.34026&amp;mlon=12.37856"],
  ];
  for (const [country, locale, query, id, destination] of links) {
    const results = await local("/church/history?lang=" + locale + "&q=" + encodeURIComponent(query));
    const path = "/church/" + country + "?lang=" + locale;
    const target = timeline(results).match(new RegExp('href="' + path.replace("?", "\\?") + '#(event-[a-z]{2}-' + id + ')"'))?.[1];
    // Use an explicit bypass so the subsequent cold-cache test remains meaningful.
    const article = await local(path, { headers: { "cache-control": "no-cache" } });
    const markup = article.body.split("<article")[1]?.split("</article>")[0] ?? "";
    test("filtered world timeline deep-links to mapped article " + country,
      !!target && markup.includes('id="' + target + '"') && markup.includes('href="#' + target + '"') &&
      markup.includes('href="' + destination) && markup.includes('id="history-contents"'));
  }
  const empty = await local("/church/history?q=offlineUniqueSearchString");
  const century = await local("/church/history?century=16");
  test("timeline pagination, search and century filters stay request-local",
    rowCount(second) > 0 && timeline(second) !== timeline(seo) &&
    rowCount(empty) === 0 && timeline(empty).includes("church-world__empty") &&
    rowCount(century) > 0 && (timeline(century).match(/<h2 class="church-world__century"/g) ?? []).length === 1 &&
    !timeline(century).includes("offlineUniqueSearchString"));
  const map = await local("/api/map-config");
  test("map config", map.status === 200 && !!JSON.parse(map.body).tiles);
  const geo = await local("/api/geocode", { method: "POST", headers: { "content-type": "application/json", origin }, body: JSON.stringify({ text: "Seoul", country: "kr" }) });
  test("address search", geo.status === 200 && counts.has("geo") && geo.body.includes("MapFixture"));
  const history = await local("/korea");
  test("map page", history.status === 200 && !history.body.includes('__next_error__') && counts.has("events"));
  for (const path of ["/france", "/korea", "/church/history"]) {
    const initial = await local(path);
    const repeat = await local(path);
    const filtered = await local(path + "?lang=en");
    test("anonymous snapshot and locale bypass " + path,
      repeat.headers.get("x-lukemap-cache") === "HIT" && repeat.body === initial.body &&
      !repeat.headers.has("set-cookie") && !filtered.headers.has("x-lukemap-cache") &&
      filtered.body.includes('<html lang="en"'));
  }
  const sitemap = await local("/sitemap.xml");
  for (const lang of ["ko", "en", "zh-TW"]) {
    for (const page of ["about", "contact", "privacy"]) {
      const path = "/" + page + "?lang=" + lang;
      const info = await local(path);
      test("localized information " + path, info.status === 200 && info.body.includes('href="mailto:sejun910@gmail.com') &&
        info.body.includes('<link rel="canonical" href="' + origin + path + '"') && info.body.includes('<html lang="' + lang + '"') &&
        sitemap.body.includes(origin + path) && !info.body.includes("adsbygoogle.js"));
    }
    const path = "/festivals/korea?lang=" + lang;
    const details = "/korea?event=" + festival.id + "&lang=" + lang;
    const encoded = details.replace("&", "&amp;");
    const first = await local(path);
    const repeat = await local(path);
    test("calendar to event " + lang, first.status === 200 && first.body.includes('href="' + encoded + '"') &&
      first.body.includes('class="calendar-filters"') && first.body.includes('class="trip-picks"') &&
      sitemap.body.includes(origin + encoded) && sitemap.body.includes(origin + path) &&
      !repeat.headers.has("set-cookie") && repeat.headers.get("x-lukemap-cache") === "HIT");
    const event = await local(details);
    test("event has canonical, structured data and calendar link " + lang, event.status === 200 &&
      event.body.includes('rel="canonical" href="' + origin + encoded + '"') && event.body.includes('href="' + path + '"') &&
      event.body.includes('"@type":"Event"') && event.body.includes('content="index, follow"') &&
      event.body.includes("2099.01") && !event.body.includes("__next_error__"));
  }
  const unknownCalendar = await local("/festivals/nonexistent?lang=ko");
  test("unknown calendar not cached", unknownCalendar.status === 404 && !unknownCalendar.headers.has("x-lukemap-cache"));
  const privateCalendar = await local("/festivals/korea?lang=ko", { headers: { cookie: "festiva-language=en" } });
  test("cookie bypasses calendar cache", !privateCalendar.headers.has("x-lukemap-cache"));
  const historyEntries = new Map();
  for (const block of sitemap.body.match(/<url>[\s\S]*?<\/url>/g) ?? []) {
    const url = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
    if (!url?.startsWith(origin + "/church")) continue;
    assert.ok(!historyEntries.has(url), "duplicate history URL");
    historyEntries.set(url, block);
  }
  const countries = JSON.parse(readFileSync(new URL("../content/church-history/countries.json", import.meta.url)));
  const stories = JSON.parse(readFileSync(new URL("../content/church-history/stories.json", import.meta.url)));
  const published = new Map([["/church", null], ["/church/history", null], ["/church/journeys", null], ["/church/people", null]]);
  const hkGuide = "/festivals/hongkong/concerts-2027?lang=en";
  calendarMode = "changes";
  const changed = await local(hkGuide, { headers: { "cache-control": "no-cache" } });
  test("guide detects cancellation, postponement and date replacement", changed.body.includes('data-schedule="cancelled"') &&
    changed.body.includes('data-schedule="postponed"') && changed.body.includes("2027.02.13–2027.02.14") &&
    !changed.body.includes("2027.01.14 · 14:15"));
  calendarMode = "missing";
  const missing = await local(hkGuide, { headers: { "cache-control": "no-cache" } });
  test("removed listing hides link and points to organiser", missing.body.includes("Check with organiser") &&
    !missing.body.includes('href="/hongkong?event=') && missing.body.includes('class="reading-guide__sources"'));
  calendarMode = "normal";
  for (const guide of guides) {
    if (guide.path.startsWith("/church/")) published.set(guide.path, guide.updated);
    for (const lang of ["ko", "en", "zh-TW"]) {
      const url = guide.path + "?lang=" + lang;
      const first = await local(url);
      const repeat = await local(url);
      const destinations = { jp: "japan", tw: "taiwan", kr: "korea" };
      const guideHtml = first.body.split("</article>")[0];
      if (guide.path.startsWith("/festivals/korea/")) {
        const nav = guideHtml.split('<nav class="festival-topics"')[1]?.split("</nav>")[0] ?? "";
        test("Korean topic navigation " + url, guides.filter(g => g.path.startsWith("/festivals/korea/"))
          .every(g => nav.split('href="' + g.path + '?lang=' + lang + '"').length === (g === guide ? 1 : 2)));
      }
      const pending = { "fireworks-2027": 4, "autumn-flowers-2027": 3, "winter-ice-2027": 0, "winter-lights-2027": 0 }[guide.path.split("/").at(-1)];
      if (pending !== undefined) {
        test("dates and citations " + url, guideHtml.split('class="guide-pending"').length === 1 + 2 * pending &&
          guide.sections.every(s => (s.pending ? !s.when : guideHtml.includes(typeof s.when === "string" ? s.when : s.when[lang])) &&
            Object.values(s.sources).some(url => guideHtml.includes('href="' + url.replaceAll("&", "&amp;") + '"'))));
      }
      if (guide.holyWeek) {
        const days = ["2027-03-21", "2027-04-25", "2027-03-26", "2027-04-30", "2027-03-28", "2027-05-02"];
        const dates = Array.from(guideHtml.matchAll(/<time datetime="(2027-[^"]+)"/gi), match => match[1]);
        test("Holy Week date pairs " + lang, dates.join() === days.join());
      }
      if (guide.path.endsWith("/twelve-disciples")) {
        test("twelve entries, contents and return links " + lang, guide.sections.length === 12 &&
          guideHtml.includes('id="guide-index"') && guideHtml.split('href="#guide-index"').length === 13 &&
          guide.sections.every((section, i) => guideHtml.includes('href="#stop-' + i + '"') &&
            guideHtml.includes(section.heading[lang]) && Object.keys(section.sources).length > 0));
      }
      if (guide.path.endsWith("/childrens-day-2027")) {
        test("Children's Day dates, prior venues and links " + lang,
          guideHtml.includes("2027.04.23–05.16") && guideHtml.includes(guide.sections[1].when[lang]) &&
          guideHtml.split('class="guide-pending"').length === 9 &&
          guideHtml.split("https://www.google.com/maps/search/").length === 8 &&
          guideHtml.includes('href="/festivals/korea/spring-2027?lang=' + lang + '"'));
      }
      if (guide.path.endsWith("/summer-water-2027")) {
        test("summer events distinguish announced, approximate and unconfirmed dates " + lang,
          guideHtml.includes("2027.07.24–07.25") && guideHtml.includes(guide.sections[1].when[lang]) &&
          guideHtml.includes(guide.sections[2].when[lang]) && guideHtml.split('class="guide-pending"').length === 9 &&
          guideHtml.split("https://www.google.com/maps/search/").length === 8 &&
          guideHtml.includes('href="/festivals/korea/childrens-day-2027?lang=' + lang + '"'));
      }
      if (guide.path.endsWith("/spring-2027")) {
        test("spring dates, tentative opening and map stops " + lang,
          guideHtml.includes("2027.02.26–03.21") && guideHtml.includes(guide.sections[4].when[lang]) &&
          guideHtml.split('class="guide-pending"').length === 9 &&
          guideHtml.split("https://www.google.com/maps/search/").length === 13 &&
          guideHtml.includes('href="/festivals/korea/cherry-blossoms-2027?lang=' + lang + '"'));
      }
      test("reading guide " + url, first.status === 200 && first.body.includes('href="' + origin + url + '"') &&
        sitemap.body.includes("<loc>" + origin + url + "</loc>") && first.body.includes('content="index, follow"') &&
        repeat.headers.get("x-lukemap-cache") === "HIT" && !repeat.headers.has("set-cookie") &&
        guide.sections.every((s, i) => first.body.includes('id="stop-' + i + '"') &&
          (!s.event || guideHtml.includes('href="/' + (s.eventCountry ? destinations[s.eventCountry] : guide.path.split("/")[2]) + "?event=" + s.event + "&amp;lang=" + lang)) &&
          (!s.places || s.places.every(p => guideHtml.includes(encodeURIComponent(p.ko)))) &&
          (!s.pending || guideHtml.includes({ ko: "2027 일정 미확인", en: "2027 dates unconfirmed", "zh-TW": "2027 日期待確認" }[lang]))));
    }
  }
  const mismatched = await local("/festivals/taiwan/concerts-2027?lang=en");
  const koreaMaps = await local("/church/journeys/korea?lang=en");
  test("all Korean guides remain reachable", guides.filter(g => g.path.startsWith("/church/"))
    .every(g => koreaMaps.body.includes('href="' + g.path + '?lang=en"')));
  test("a guide under the wrong country returns 404", mismatched.status === 404 && !mismatched.headers.has("x-lukemap-cache"));
  published.set("/church/journeys/paul", "2026-12-29");
  const journeys = JSON.parse(readFileSync(new URL("../content/church-history/journeys.json", import.meta.url)));
  for (const church of [true, false]) {
    const root = church ? "/church/journeys" : "/festivals";
    const entries = guides.filter(g => g.path.startsWith(root + "/")).map(g => g.path);
    if (church) entries.push(root + "/paul", ...journeys.map(j => root + "/" + j.slug));
    for (const lang of ["ko", "en", "zh-TW"]) {
      const url = root + "?lang=" + lang;
      const before = guideReads;
      const page = await local(url);
      const again = await local(url);
      test("one calendar read for festival listings only " + url, guideReads - before === (church ? 0 : 1));
      const body = page.body.split('class="guide-index__results"')[1]?.split("</main>")[0] ?? "";
      const list = Array.from(page.body.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g), m => JSON.parse(m[1]))
        .find(schema => schema["@type"] === "ItemList");
      test("guide directory sitemap and cache " + url, page.status === 200 &&
        page.body.includes('rel="canonical" href="' + origin + url + '"') && page.body.includes('content="index, follow"') &&
        sitemap.body.includes("<loc>" + origin + url + "</loc>") && again.headers.get("x-lukemap-cache") === "HIT" &&
        !again.headers.has("set-cookie"));
      test("directory links and structured data " + url, list?.numberOfItems === entries.length &&
        entries.every(path => body.includes('href="' + path + '?lang=' + lang + '"') &&
          list.itemListElement.some(item => item.url === origin + path + "?lang=" + lang)) &&
        guides.filter(g => g.path.startsWith(root + "/")).every(g => g.sections.every((s, i) =>
          body.includes('href="' + g.path + '?lang=' + lang + '#stop-' + i + '"'))) &&
        (!church || journeys.every(j => j.stops.every((s, i) =>
          body.includes('href="' + root + "/" + j.slug + '?lang=' + lang + '#map-' + (i+1) + '"')))));
    }
    const privateIndex = await local(root + "?lang=ko", { headers: { cookie: "festiva-language=en" } });
    test("private directory bypasses cache " + root, !privateIndex.headers.has("x-lukemap-cache"));
  }
  for (const journey of journeys) published.set("/church/journeys/" + journey.slug, journey.updated);
  const exodus = journeys.find(j => j.slug === "exodus");
  for (const [slug, ...terms] of [
    ["abraham", "아브람 우르", "Abraham Ur", "亞伯拉罕 吾珥"],
    ["jacob", "야곱 얍복강", "Jacob Jabbok", "雅各 雅博"],
    ["joseph", "창세기 요셉", "Joseph Egypt", "約瑟 埃及"],
    ["david", "다윗 골리앗", "David Goliath", "大衛 歌利亞"],
  ]) {
    const journey = journeys.find(j => j.slug === slug);
    for (const [i, lang] of ["ko", "en", "zh-TW"].entries()) {
      const path = "/church/journeys/" + slug + "?lang=" + lang;
      const search = await local("/church/history?q=" + encodeURIComponent(terms[i]) + "&lang=" + lang);
      const page = await local(path);
      const repeat = await local(path);
      const article = page.body.split("</article>")[0];
      if (slug === "abraham") {
        test("same-place map links " + lang, ["jacob", "joseph", "david"].every(name => {
          const other = journeys.find(j => j.slug === name);
          const hebron = other.stops.findIndex(s => s.geo === journey.stops.at(-1).geo);
          return hebron >= 0 && article.includes('href="/church/journeys/' + name + '?lang=' + lang + '#map-' + (hebron + 1) + '"');
        }));
      }
      test("map search, indexing and cache " + path, page.status === 200 && search.body.includes('href="' + path + '"') &&
        sitemap.body.includes("<loc>" + origin + path + "</loc>") && page.body.includes('href="' + origin + path + '"') &&
        page.body.includes('content="index, follow"') && repeat.headers.get("x-lukemap-cache") === "HIT");
      const books = { genesis: ["창세기", "Genesis", "創世記"], "1samuel": ["사무엘상", "1 Samuel", "撒母耳記上"],
        "2samuel": ["사무엘하", "2 Samuel", "撒母耳記下"] };
      test("chapters and proposed locations " + path, journey.stops.every((s, n) =>
        article.includes(books[s.source.split("/")[0]][i] + " " + s.ref) && article.includes('id="map-' + (n + 1) + '"') &&
        article.includes('href="https://bible.usccb.org/bible/' + s.source + '"') &&
        (s.geo ? article.includes('href="' + s.geo + '"') : article.includes("data-unplaced="))));
    }
  }
  for (const [lang, term, chapter] of [["ko", "모세 홍해", "출애굽기"], ["en", "Moses Sinai", "Exodus"], ["zh-TW", "摩西 聖經地圖", "出埃及記"]]) {
    const path = "/church/journeys/exodus?lang=" + lang;
    const search = await local("/church/history?q=" + encodeURIComponent(term) + "&lang=" + lang);
    const first = await local(path);
    const repeat = await local(path);
    const article = first.body.split("</article>")[0];
    test("Exodus map search and indexing " + lang, first.status === 200 && search.body.includes('href="' + path + '"') &&
      sitemap.body.includes("<loc>" + origin + path + "</loc>") && first.body.includes('href="' + origin + path + '"') &&
      first.body.includes('content="index, follow"') && repeat.headers.get("x-lukemap-cache") === "HIT");
    test("Exodus unplaced scenes and geography references " + lang, article.includes(chapter + " 12:37") &&
      !article.includes("openstreetmap.org/?mlat=") && article.split("data-unplaced=").length === 4 &&
      article.split("https://www.openbible.info/geo/ancient/").length === 5 &&
      exodus.stops.every((s, i) => article.includes('id="map-' + (i + 1) + '"') &&
        article.includes('href="https://bible.usccb.org/bible/' + s.source + '"') && article.includes(s.name[lang])));
  }
  const people = JSON.parse(readFileSync(new URL("../content/church-history/people.json", import.meta.url)));
  for (const lang of ["ko", "en", "zh-TW"]) {
    const path = "/church/people?lang=" + lang;
    const first = await local(path);
    const second = await local(path);
    test("people directory cached, indexed and fully linked " + lang, first.status === 200 &&
      first.body.includes('rel="canonical" href="' + origin + path + '"') && second.headers.get("x-lukemap-cache") === "HIT" &&
      first.body.includes('content="index, follow"') && people.every(p => {
        const href = 'href="/church/people/' + p.slug + '?lang=' + lang;
        return first.body.includes(href + '"') && p.events.every(key => first.body.includes(href + '#life-' + key + '"'));
      }));
    const luther = people.find(p => p.slug === "martin-luther");
    const bio = await local("/church/people/martin-luther?lang=" + lang);
    test("biography event anchors " + lang, luther.events.every(key => bio.body.includes('id="life-' + key + '"')));
  }
  for (const person of people) published.set("/church/people/" + person.slug, person.updated);
  for (const { iso, slug } of countries) {
    try {
      const file = JSON.parse(readFileSync(new URL("../content/church-history/" + iso + ".json", import.meta.url)));
      if (file.status !== "published") continue;
      published.set("/church/" + slug, file.updated);
      for (const story of stories.filter(entry => entry.country === iso)) {
        published.set("/church/history/" + iso + "-" + story.id, story.updated > file.updated ? story.updated : file.updated);
      }
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  const languages = ["ko", "en", "zh-TW"];
  test("sitemap includes each published translation and reciprocal alternates", sitemap.status === 200 &&
    historyEntries.size === published.size * languages.length && [...published].every(([path, updated]) =>
      languages.every(lang => {
        const base = origin + path + "?lang=";
        const block = historyEntries.get(base + lang);
        return block && (!updated || block.includes("<lastmod>" + updated)) &&
          [...languages, "x-default"].every(code =>
            block.includes('hreflang="' + code + '" href="' + base + (code === "x-default" ? "ko" : code) + '"'));
      })));
  const unlisted = await local("/church/history/kr-census?lang=ko");
  const unknownPerson = await local("/church/people/unlisted?lang=ko");
  test("unpublished biography is not cached", unknownPerson.status === 404 && !unknownPerson.headers.has("x-lukemap-cache"));
  for (const [lang, term] of [["ko", "고난주간"], ["en", "Easter 2027"], ["zh-TW", "復活節"]]) {
    const search = await local("/church/history?q=" + encodeURIComponent(term) + "&lang=" + lang);
    test("search finds Easter without duplicate results " + lang,
      search.body.split('href="/church/journeys/easter?lang=' + lang + '"').length === 2 &&
      search.body.includes('content="noindex'));
  }
  for (const [lang, term, hash] of [["ko", "바돌로매", "#stop-5"], ["ko", "야고보", ""],
    ["en", "Matthew", "#stop-7"], ["zh-TW", "多馬", "#stop-6"], ["ko", "열두 제자", ""]]) {
    const search = await local("/church/history?q=" + encodeURIComponent(term) + "&lang=" + lang);
    test("disciple search " + term, search.body.includes('href="/church/journeys/twelve-disciples?lang=' + lang + hash + '"'));
  }
  const personSearch = await local("/church/history?q=Son%20Yang-won&lang=ko");
  test("person search crosses languages and links to the Korean biography and events",
    personSearch.body.includes('href="/church/people/son-yang-won?lang=ko"') && personSearch.body.includes('#event-kr-korean-war'));
  const profile = await local("/church/people/martin-luther?lang=ko");
  for (const [lang, term, expected] of [["ko", "바울 전도여행", 3], ["en", "Ephesus", 2], ["zh-TW", "以弗所", 2]]) {
    const hit = await local("/church/history?lang=" + lang + "&q=" + encodeURIComponent(term));
    test("journey search " + lang, (hit.body.match(/href="\/church\/journeys\/paul-\d\?lang=/g) ?? []).length === expected &&
      hit.body.includes('href="/church/journeys/paul?lang=' + lang + '"') && !hit.body.includes('class="church-world__empty"'));
    const url = "/church/journeys/paul?lang=" + lang;
    const guide = await local(url);
    const cached = await local(url);
    test("comparison guide " + lang, guide.status === 200 && guide.body.includes('rel="canonical" href="' + origin + url + '"') &&
      cached.headers.get("x-lukemap-cache") === "HIT" && [1, 2, 3].every(n =>
        guide.body.includes('href="/church/journeys/paul-' + n + '?lang=' + lang + '#map-1"')) &&
      guide.body.includes('id="church-source-21"'));
  }
  test("no ad script or blank slot before activation", !profile.body.includes('class="adsbygoogle"') &&
    !profile.body.includes("pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"));
  test("unpublished event detail returns 404 and bypasses the guest cache",
    unlisted.status === 404 && !unlisted.headers.has("x-lukemap-cache"));
  for (const path of ["/church/korea?lang=ko", "/church/korea?lang=en", "/church/japan?lang=zh-TW",
    "/church/journeys/jesus?lang=ko", "/church/journeys/korea?lang=zh-TW", "/church/journeys/paul-3?lang=en",
    "/church/history/kr-pyongyang-revival?lang=ko", "/church/history/de-theses?lang=en", "/church/history/jp-doshisha?lang=zh-TW"]) {
    const initial = await local(path);
    const repeat = await local(path);
    test("anonymous article cache " + path,
      initial.headers.get("x-lukemap-cache") === "MISS" && repeat.headers.get("x-lukemap-cache") === "HIT" &&
      repeat.body === initial.body && repeat.body.includes('<link rel="canonical" href="' + origin + path + '"') &&
      repeat.body.includes('<article class="church-history"') && !repeat.headers.has("set-cookie") &&
      /no-store/.test(repeat.headers.get("cache-control")));
  }
  const view = await local("/community/shop?tab=all");
  test("public shop with fixture product", view.status === 200 && view.body.includes(product) && view.body.includes("https://link.coupang.com/a/local-only"));
  const post = await local("/api/analytics", { method: "POST", headers: { "content-type": "application/json", origin, "user-agent": "Mozilla/5.0" },
    body: JSON.stringify({ id: "11111111-1111-4111-8111-111111111111", kind: "page_view", path: "/community", country: null, referrer: "", eventId: null, locale: "ko" }) });
  test("mock shop analytics RPC", post.status === 204 && counts.has("correctAnalytics"));
  const photo = await local("/images/blog/c" + blog);
  test("published Notion cover redirect", photo.status === 302 && photo.location === image && counts.has("notion"));
  test("anonymous admin denied", (await local("/admin")).status === 404);
  test("external cron denied", (await local("/api/cron/shop/5")).status === 404);
  const cancel = await local("/auth/callback?error=cancelled");
  test("cancelled login", cancel.location === origin + "/auth/error?reason=cancelled");
  const cookieName = "sb-" + ref + "-auth-token";
  const login = await local("/auth/callback?code=offline&next=%2Fkorea", { headers: { cookie: cookieName + "-code-verifier=base64-" + Buffer.from(JSON.stringify("fixture".repeat(9))).toString("base64url") } });
  const cookie = login.headers.getSetCookie().map(t => t.split(";")[0]).filter(t => t.startsWith(cookieName + "=")).join("; ");
  test("mock OAuth session and return path", login.location === origin + "/korea" && !!cookie);
  if (cookie) {
    const member = await local("/church/history", { headers: { cookie } });
    const memberArticle = await local("/church/korea?lang=ko", { headers: { cookie } });
    const guestArticle = await local("/church/korea?lang=ko");
    test("authenticated article bypasses a warm guest cache",
      !memberArticle.headers.has("x-lukemap-cache") && memberArticle.body.includes(admin) &&
      guestArticle.headers.get("x-lukemap-cache") === "HIT" && !guestArticle.body.includes(admin));
    const guest = await local("/church/history");
    test("shared timeline data never reuses a signed-in page for a guest",
      !member.headers.has("x-lukemap-cache") && member.body.includes(admin) && !guest.body.includes(admin) &&
      timeline(guest) === timeline(seo) && /no-store/i.test(member.headers.get("cache-control") ?? ""));
    const flags = login.headers.getSetCookie().filter(v => v.startsWith(cookieName + "=")).map(v => v.split(";").slice(1).map(a => a.trim().split("=")[0].toLowerCase()));
    test("session cookie Secure flag", flags.length > 0 && flags.every(f => f.includes("secure")));
    test("session scope", login.headers.getSetCookie().filter(v => v.startsWith(cookieName)).every(v => /; Secure/i.test(v) && /; Path=\/(?:;|$)/i.test(v) && /; SameSite=Lax/i.test(v) && !/; Domain=/i.test(v)));
    const before = counts.get("/auth/v1/token");
    const expired = { access_token: "fixture", refresh_token: "old", expires_at: 1, expires_in: 1, user };
    const renewed = await local("/korea", { headers: {
        cookie: cookieName + "=base64-" + Buffer.from(JSON.stringify(expired)).toString("base64url"),
      } });
    test("expired session refreshed securely by proxy", renewed.status === 200 &&
      counts.get("/auth/v1/token") > before && renewed.headers.getSetCookie().some(line => line.startsWith(cookieName + "=") && /; Secure/i.test(line) && /; SameSite=Lax/i.test(line)));
    const panel = () => local("/admin?tab=shop", { headers: { cookie } });
    user.app_metadata.role = "member";
    test("correct ID without role denied", (await panel()).status === 404);
    user.app_metadata.role = "admin";
    user.id = "00000000-0000-4000-8000-000000000002";
    test("incorrect ID with role denied", (await panel()).status === 404);
    user.id = admin;
    const allowed = await panel();
    test("authorized admin", allowed.status === 200 && allowed.body.includes("adm-"));
    test("Cloudflare shop is read-only for manual collection",
      allowed.body.includes("수동 수집이 꺼져 있어요") && !allowed.body.includes('name="shopRequest"'));
  }
  // Acquisition surfaces must be public, crawlable, localized and lightweight.
  const playRoutes = ["/play", "/play/birthday-festivals", "/play/weekend-pick", "/play/country-quiz", "/play/bible-quiz", "/play/today-in-history", "/play/trip-finder"];
  for(const lang of ["ko","en","zh-TW"]){
    const home=await local("/?lang="+lang);
    test("home mobile and desktop link directly to travel test "+lang,home.status===200&&["home-play-entry","home-quiz-entry"].every(cls=>(home.body.match(/<a[^>]+>/g)||[]).some(tag=>new RegExp('class="[^"]*\\b'+cls+'\\b[^"]*"').test(tag)&&tag.includes('href="/play/trip-finder?lang='+lang+'"')))&&home.body.includes('href="/play?lang='+lang+'"'));
    const church=await local("/church/journeys?lang="+lang),festivalGuide=await local("/festivals?lang="+lang);
    test("history and quizzes remain reachable from relevant guide "+lang,church.status===200&&church.body.includes('/play/bible-quiz?lang='+lang)&&church.body.includes('/play/today-in-history?lang='+lang)&&festivalGuide.status===200&&festivalGuide.body.includes('/play/country-quiz?lang='+lang));
  }
  for(const lang of ["ko","en","zh-TW"]){
    const map=await local("/taiwan?lang="+lang);
    const entry=(map.body.match(/<a[^>]+>/g)||[]).find(tag=>tag.includes("lookkok-entry--map")&&tag.includes("country=tw")&&tag.includes("/play/trip-finder"));
    test("country map branded entry forwards only country "+lang,map.status===200&&!!entry&&entry.includes("lang="+lang)&&!entry.includes("lat=")&&!entry.includes("bounds="));
    const contextual=await local("/play/trip-finder?country=tw&lang="+lang,{headers:{"user-agent":"Googlebot"}});
    test("map handoff is noindex with plain canonical "+lang,contextual.status===200&&contextual.body.includes("noindex")&&contextual.body.includes(origin+"/play/trip-finder?lang="+lang)&&!sitemap.body.includes("trip-finder?country="));
  }
  const eventReadsBeforePlay = counts.get("events") || 0;
  for (const lang of ["ko", "en", "zh-TW"]) {
    for (const path of playRoutes) {
      const page = await local(path + "?lang=" + lang);
      const canonical = origin + path + "?lang=" + lang;
      test("play public page and canonical " + path + " " + lang,
        page.status === 200 && /<h1[ >]/.test(page.body) && page.body.includes('href="' + canonical + '"') &&
        sitemap.body.includes("<loc>" + canonical + "</loc>") &&
        ["ko", "en", "zh-TW"].every(code => page.body.includes(origin + path + "?lang=" + code)));
      if (path === "/play") {
        const main=page.body.match(/<main[ >][\s\S]*?<\/main>/)?.[0]??"";
        test("travel discovery links only travel tools "+lang,
          ["/play/trip-finder","/play/birthday-festivals","/play/weekend-pick","/play/travel-ideas","/play/family-weekend"].every(route=>main.includes('href="'+route+"?lang="+lang+'"')) &&
          ["/play/country-quiz","/play/bible-quiz","/play/today-in-history"].every(route=>!main.includes(route+"?lang="+lang)));
      }
    }
  }
  test("play initial renders don't fetch event pool", (counts.get("events") || 0) === eventReadsBeforePlay);
  // Social scrapers get a fully rendered card with absolute image URL and CTA.
  for (const lang of ["ko", "en", "zh-TW"]) {
    const path="/play/trip-finder/share/outdoors-art?lang="+lang;
    const page=await local(path,{headers:{"user-agent":"kakaotalk-scrap/1.0"}});
    const head=page.body.match(/<head[ >][\s\S]*?<\/head>/)?.[0]??"";
    test("share card crawler OG in head "+lang,page.status===200&&head.includes('property="og:image"')&&head.includes(origin+"/assets/play/trip-share/v2/"+lang+"/outdoors-art.jpg")&&head.includes('property="og:title"')&&head.includes("noindex")&&page.body.includes('/play/trip-finder?with=outdoors-art')&&page.body.includes('lang='+lang)&&!sitemap.body.includes("/play/trip-finder/share/"));
    // The intercepted synthetic worker intentionally has no ASSETS binding;
    // verify exact files are copied to the Worker asset directory instead.
    const cardPath="assets/play/trip-share/v2/"+lang+"/outdoors-art.jpg";
    const built=readFileSync(new URL("../dist-offline/client/"+cardPath,import.meta.url));
    const source=readFileSync(new URL("../public/"+cardPath,import.meta.url));
    test("share card copied to Worker assets "+lang,built.equals(source)&&built[0]===0xff&&built[1]===0xd8);
  }
  test("mood-only share page never queries event records",(counts.get("events")||0)===eventReadsBeforePlay);
  for (const lang of ["ko","en","zh-TW"]) {
    const hub=await local("/play?lang="+lang);
    for(const path of ["/play/travel-ideas","/play/family-weekend"]){
      const page=await local(path+"?lang="+lang);
      const canonical=origin+path+"?lang="+lang;
      test("indexed editorial guide with SSR event and crawlable links "+path+" "+lang,page.status===200&&page.body.includes("Family weekend fixture")&&page.body.includes("/play/trip-finder?lang="+lang)&&page.body.includes(festival.id)&&page.body.includes(canonical)&&sitemap.body.includes("<loc>"+canonical+"</loc>")&&hub.body.includes(path+"?lang="+lang));
    }
    const challenge=await local("/play/trip-finder?with=outdoors-art&lang="+lang,{headers:{"user-agent":"Googlebot"}});
    test("friend quiz query noindex, plain canonical "+lang,challenge.status===200&&challenge.body.includes("noindex")&&challenge.body.includes(origin+"/play/trip-finder?lang="+lang)&&!sitemap.body.includes("with=outdoors-art"));
  }
  const withEvent=await local("/play/trip-finder/share/outdoors-art?lang=ko&event="+festival.id,{headers:{"user-agent":"kakaotalk-scrap/1.0"}});
  test("public destination in share link",withEvent.status===200&&withEvent.body.includes("Winter &amp; Spring")&&withEvent.body.includes(festival.id)&&withEvent.body.includes("함께 공유된 추천 여행지"));
  const removed=await local("/play/trip-finder/share/outdoors-art?lang=ko&event=00000000-0000-4000-8000-000000000099");
  test("removed destination falls back to mood and invitation",removed.status===200&&removed.body.includes("공유된 행사는 현재 확인할 수 없어요")&&!removed.body.includes("Winter &amp; Spring"));
  test("unknown share mood returns 404",(await local("/play/trip-finder/share/unknown?lang=ko")).status===404);
  const oldGame=await local("/dart?lang=ko");
  test("retired dart redirects to the playground and leaves the sitemap",[301,308].includes(oldGame.status)&&oldGame.location.includes("/play?lang=ko")&&!sitemap.body.includes("/dart?lang="));
  const oldFeed=await local("/korea?lang=ko&swipe=1");
  test("country map no longer offers dart or swipe controls",oldFeed.status===200&&!oldFeed.body.includes('class="swipe-open"')&&!oldFeed.body.includes('class="dart-open"')&&!oldFeed.body.includes('class="poster-swipe"'));
  test("no unexpected destinations", pending.length === 0);
}
finally {
  await mf.dispose();
}
console.log("Total", checks, "passed", checks - failures, "failed", failures);
if (failures || checks < 27)
  process.exitCode = 1;
