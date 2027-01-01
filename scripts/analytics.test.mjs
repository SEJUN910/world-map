import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const compile = (source) => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`;
const countriesModule = compile(await readFile(new URL("../src/lib/countries.ts", import.meta.url), "utf8"));
const withCountries = (code) => code.replace('"./countries"', JSON.stringify(countriesModule));
const pathModule = compile(withCountries(await readFile(new URL("../src/lib/analytics-path.ts", import.meta.url), "utf8")));
const source = await readFile(new URL("../src/lib/analytics.ts", import.meta.url), "utf8");
const { analyticsInput, analyticsPath, isLocalHost, normalizeSearchQuery, deviceFromUserAgent, visitorCountryFromHeader, analyticsRetentionDays } = await import(compile(withCountries(source).replaceAll('"./analytics-path"', JSON.stringify(pathModule)).replace('"zod"', JSON.stringify(pathToFileURL(require.resolve("zod")).href))));
const { publicTraffic } = await import(compile(await readFile(new URL("../src/lib/traffic.ts", import.meta.url), "utf8")));

test("public traffic exposes only three valid counters, preserving genuine zero totals", () => {
  assert.deepEqual(publicTraffic({todayVisitors:0,pageViews:0,eventViews:0,visitor_hash:"private",referrers:[]}),{todayVisitors:0,pageViews:0,eventViews:0});
  for (const value of [null, {}, {todayVisitors:-1,pageViews:0,eventViews:0}, {todayVisitors:1,pageViews:"2",eventViews:0}, {todayVisitors:1,pageViews:2,eventViews:NaN}]) assert.equal(publicTraffic(value),null);
});
test("analytics allowlists public routes and bounded non-sensitive payloads", () => {
  assert.equal(analyticsPath("/admin/analytics"), null); assert.equal(analyticsPath("/me/events"), null);
  assert.equal(analyticsPath("/regions/taipei"), "/regions");
  assert.equal(analyticsPath("/france"), "/france"); assert.equal(analyticsPath("/francex"), null);
  assert.equal(analyticsPath("/dart"), "/dart"); assert.equal(analyticsPath("/dart/x"), null);
  assert.equal(analyticsPath("/church"), "/church"); assert.equal(analyticsPath("/church/korea"), "/church"); assert.equal(analyticsPath("/church/history"), "/church"); assert.equal(analyticsPath("/churches"), null);
  assert.equal(isLocalHost("127.0.0.1:3011"), true); assert.equal(isLocalHost("localhost.evil.com"), false);
  const valid = { id: crypto.randomUUID(), kind: "page_view", eventId: null, path: "/taiwan", country: "tw", locale: "en", referrer: "example.com" };
  assert.equal(analyticsInput.safeParse(valid).success, true);
  assert.equal(analyticsInput.safeParse({ ...valid, path: "/france", country: "fr" }).success, true);
  assert.equal(analyticsInput.safeParse({ ...valid, path: "/church", country: null }).success, true);
  assert.equal(analyticsInput.safeParse({ ...valid, path: "/japan", country: "jp" }).success, true);
  assert.equal(analyticsInput.safeParse({ ...valid, country: "zz" }).success, false);
  assert.equal(analyticsInput.safeParse({ ...valid, path: analyticsPath("/community/shop"), country: null }).success, true);
  for (const override of [{ eventId: crypto.randomUUID() }, { kind: "event_view" }, { path: "/admin" }, { locale: "x" }, { referrer: "https://example.com/?secret=x" }, { userIp: "127.0.0.1" }]) assert.equal(analyticsInput.safeParse({ ...valid, ...override }).success, false);
});
test("client avoids refresh/language/reopen inflation and honors tracking opt-out", async () => {
  const calls = [];
  Object.defineProperty(globalThis, "navigator", { value: { doNotTrack: "0" }, configurable: true });
  globalThis.document = { visibilityState: "visible", referrer: "https://example.com/private?q=secret" };
  globalThis.location = { pathname: "/taiwan", host: "festiva.test" };
  globalThis.fetch = async (_url, options) => { calls.push(JSON.parse(options.body)); return { ok: true }; };
  const source = await readFile(new URL("../src/lib/analytics-client.ts", import.meta.url), "utf8");
  const { sendAnalytics, leaveAnalyticsPage, sendFilter, sendSearch, sendOutbound } = await import(compile(withCountries(source).replaceAll('"./analytics-path"', JSON.stringify(pathModule))));
  for (const agent of ["Mozilla/5.0 meta-webindexer/1.1", "Meta-ExternalAgent/1.1", "seranking-backlinks"]) {
    navigator.userAgent = agent;
    sendAnalytics("page_view", "ko");
    sendAnalytics("event_view", "ko", crypto.randomUUID());
    sendFilter("ko", "when", "today");
    sendSearch("ko", "festival", 1);
    sendOutbound("ko", crypto.randomUUID(), "official");
  }
  await new Promise(setImmediate);
  assert.equal(calls.length, 0);
  navigator.userAgent = "Mozilla/5.0";
  sendAnalytics("page_view", "ko"); sendAnalytics("page_view", "en");
  const id = crypto.randomUUID(); sendAnalytics("event_view", "en", id); sendAnalytics("event_view", "zh-TW", id);
  await new Promise(setImmediate);
  assert.equal(calls.length, 2); assert.equal(calls[0].referrer, "example.com"); assert.equal(calls[1].eventId, id);
  leaveAnalyticsPage(); sendAnalytics("page_view", "en"); await new Promise(setImmediate); assert.equal(calls.length, 3);
  navigator.doNotTrack = "1"; leaveAnalyticsPage(); sendAnalytics("page_view", "en"); await new Promise(setImmediate); assert.equal(calls.length, 3);
});
test("new analytics kinds have strict shapes", () => {
  const base = { id: crypto.randomUUID(), path: "/korea", country: "kr", locale: "ko", referrer: "" };
  const ok = (value) => analyticsInput.safeParse({ ...base, ...value }).success;
  assert.equal(ok({ kind: "search", eventId: null, query: "불꽃축제", resultCount: 0 }), true);
  assert.equal(ok({ kind: "search", eventId: null, query: "", resultCount: 1 }), false);
  assert.equal(ok({ kind: "search", eventId: null, query: "x", resultCount: -1 }), false);
  assert.equal(ok({ kind: "search", eventId: null, query: "x" }), false);
  assert.equal(ok({ kind: "filter", eventId: null, filterKey: "category", filterValue: "festival" }), true);
  assert.equal(ok({ kind: "filter", eventId: null, filterKey: "region", filterValue: "seoul" }), false);
  assert.equal(ok({ kind: "filter", eventId: null, filterKey: "tag", filterValue: "Bad Value" }), false);
  const eventId = crypto.randomUUID();
  assert.equal(ok({ kind: "outbound", eventId, linkType: "directions", linkService: "naver" }), true);
  assert.equal(ok({ kind: "outbound", eventId, linkType: "official", linkService: null }), true);
  assert.equal(ok({ kind: "outbound", eventId: null, linkType: "official", linkService: null }), false);
  assert.equal(ok({ kind: "outbound", eventId, linkType: "ads", linkService: null }), false);
  // Fields of another kind (or client-supplied country/device) are rejected.
  assert.equal(ok({ kind: "page_view", eventId: null, query: "x" }), false);
  assert.equal(ok({ kind: "page_view", eventId: null, visitorCountry: "KR" }), false);
  assert.equal(ok({ kind: "page_view", eventId: null, device: "mobile" }), false);
});
test("search queries are normalized and personal-looking ones dropped", () => {
  assert.equal(normalizeSearchQuery("  Seoul   LANTERN  "), "seoul lantern");
  assert.equal(normalizeSearchQuery("서울 빛초롱"), "서울 빛초롱");
  assert.equal(normalizeSearchQuery("２０２６ 축제"), "2026 축제");
  assert.equal(normalizeSearchQuery("2026-12-25"), "2026-12-25");
  assert.equal(Array.from(normalizeSearchQuery("가".repeat(100))).length, 60);
  for (const value of ["   ", "me@example.com", "010-1234-5678", "+82 10 1234 5678", "https://example.com", "www.example.com", "1234567"]) assert.equal(normalizeSearchQuery(value), null, value);
});
test("device class, visitor country and retention are derived safely", () => {
  assert.equal(deviceFromUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148"), "mobile");
  assert.equal(deviceFromUserAgent("Mozilla/5.0 (Linux; Android 15; SM-S928N) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36"), "mobile");
  assert.equal(deviceFromUserAgent("Mozilla/5.0 (Linux; Android 15; SM-X910) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"), "tablet");
  assert.equal(deviceFromUserAgent("Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)"), "tablet");
  assert.equal(deviceFromUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36"), "desktop");
  assert.equal(deviceFromUserAgent(null), null);
  assert.equal(visitorCountryFromHeader("KR"), "KR"); assert.equal(visitorCountryFromHeader("us"), "US");
  for (const value of [null, "", "XX", "KOR", "K1"]) assert.equal(visitorCountryFromHeader(value), null);
  assert.equal(analyticsRetentionDays(undefined), 90); assert.equal(analyticsRetentionDays("45"), 45);
  for (const value of ["29", "366", "abc", "60.5"]) assert.equal(analyticsRetentionDays(value), 90);
});
test("client sends each search, filter value and link once and honors opt-out", async () => {
  const calls = [];
  Object.defineProperty(globalThis, "navigator", { value: { doNotTrack: "0" }, configurable: true });
  globalThis.document = { visibilityState: "visible", referrer: "" };
  globalThis.location = { pathname: "/korea", host: "festiva.test" };
  globalThis.fetch = async (_url, options) => { calls.push(JSON.parse(options.body)); return { ok: true }; };
  const source = await readFile(new URL("../src/lib/analytics-client.ts", import.meta.url), "utf8");
  const { sendSearch, sendFilter, sendOutbound } = await import(compile(withCountries(source).replaceAll('"./analytics-path"', JSON.stringify(pathModule)) + "\n// fresh module state"));
  sendSearch("ko", "축제", 3); sendSearch("ko", "축제", 3); sendSearch("ko", "  ", 3);
  sendFilter("ko", "category", "festival"); sendFilter("ko", "category", "festival"); sendFilter("ko", "tag", "Not Valid");
  const id = crypto.randomUUID();
  sendOutbound("ko", id, "directions", "naver"); sendOutbound("ko", id, "directions", "naver"); sendOutbound("ko", id, "directions", "kakao");
  await new Promise(setImmediate);
  assert.deepEqual(calls.map((c) => c.kind), ["search", "filter", "outbound", "outbound"]);
  assert.equal(calls[0].query, "축제"); assert.equal(calls[0].resultCount, 3); assert.equal(calls[0].country, "kr");
  assert.equal(calls[1].filterValue, "festival"); assert.equal(calls[2].linkService, "naver");
  for (const call of calls) assert.equal(analyticsInput.safeParse(call).success, true, JSON.stringify(call));
  for (let i = 0; i < 60; i++) sendFilter("ko", "tag", `t${i}`);
  await new Promise(setImmediate);
  assert.equal(calls.filter((c) => c.kind === "filter").length, 50);
  navigator.doNotTrack = "1"; sendSearch("ko", "other", 1); sendOutbound("ko", id, "official");
  await new Promise(setImmediate); assert.equal(calls.length, 4 + 49);
  navigator.doNotTrack = "0"; location.pathname = "/me/saved"; sendSearch("ko", "elsewhere", 1);
  await new Promise(setImmediate); assert.equal(calls.length, 4 + 49);
});

test("only event views may be marked as opened from an empty result's pick", () => {
  const base = { id: crypto.randomUUID(), path: "/korea", country: "kr", locale: "ko", referrer: "" };
  const view = { ...base, kind: "event_view", eventId: crypto.randomUUID() };
  assert.equal(analyticsInput.safeParse({ ...view, via: "suggestion" }).success, true);
  assert.equal(analyticsInput.safeParse(view).success, true);
  assert.equal(analyticsInput.safeParse({ ...view, via: "other" }).success, false);
  assert.equal(analyticsInput.safeParse({ ...base, kind: "page_view", eventId: null, via: "suggestion" }).success, false);
});

test("event views may also come from the now / popular strips", () => {
  const view = { id: crypto.randomUUID(), path: "/korea", country: "kr", locale: "ko", referrer: "", kind: "event_view", eventId: crypto.randomUUID() };
  for (const via of ["now", "popular", "suggestion", "swipe", "dart"]) assert.equal(analyticsInput.safeParse({ ...view, via }).success, true, via);
  assert.equal(analyticsInput.safeParse({ ...view, via: "ads" }).success, false);
});

test("play analytics tracks only exact public pages and allowlisted anonymous actions", async () => {
  const { playSignal, validPlaySignal, PLAY_PATHS } = await import(pathModule);
  for (const path of PLAY_PATHS) assert.equal(analyticsPath(path), path);
  assert.equal(analyticsPath("/play/private"), null);
  assert.equal(analyticsPath("/festivals/korea/winter-ice-2027"), "/festivals");
  const path = "/play/birthday-festivals";
  assert.equal(playSignal(path, "start", ""), "birthday-festivals-start");
  assert.equal(playSignal(path, null, "/korea"), "birthday-festivals-festival");
  assert.equal(playSignal(path, null, "/church/journeys/paul"), "birthday-festivals-church");
  assert.equal(playSignal(path, null, "/admin"), null);
  assert.equal(playSignal(path, null, "/play"), null);
  assert.equal(validPlaySignal(path, "birthday-festivals-start"), true);
  assert.equal(validPlaySignal(path, "birthday-1990-01-01"), false);
  const payload = { id: crypto.randomUUID(), kind: "filter", eventId: null, path, country: null, locale: "ko", referrer: "", filterKey: "play", filterValue: "birthday-festivals-start" };
  assert.equal(analyticsInput.safeParse(payload).success, true);
  assert.equal(analyticsInput.safeParse({...payload, filterValue:"birthday-1990-01-01"}).success, false);
  assert.equal(analyticsInput.safeParse({...payload, path:"/korea"}).success, false);
});

test("trip finder permits only fixed anonymous completion and directions signals", async () => {
  const { playSignal, validPlaySignal }=await import(pathModule);
  const path="/play/trip-finder";
  assert.equal(playSignal(path,"directions",""),"trip-finder-directions");
  assert.equal(playSignal(path,null,"/korea"),"trip-finder-festival");
  assert.equal(validPlaySignal(path,"trip-finder-complete"),true);
  assert.equal(validPlaySignal(path,"trip-finder-directions"),true);
  assert.equal(validPlaySignal(path,"trip-finder-free"),false);
  assert.equal(validPlaySignal("/play/country-quiz","country-quiz-complete"),false);
});
