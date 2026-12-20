import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import ts from "typescript";
const compile = (source) => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`;
const lib = await import(compile(await readFile(new URL("../src/lib/church-picks.ts", import.meta.url), "utf8")));
const { items } = JSON.parse(await readFile(new URL("../data/church-picks/picks.json", import.meta.url), "utf8"));
const affiliates = JSON.parse(await readFile(new URL("../data/church-picks/affiliates.json", import.meta.url), "utf8"));
const ymd = (date) => date.toISOString().slice(0, 10);

test("Easter and Thanksgiving fall on the right days", () => {
  assert.equal(ymd(lib.easter(2026)), "2026-04-05");
  assert.equal(ymd(lib.easter(2027)), "2027-03-28");
  assert.equal(ymd(lib.easter(2028)), "2028-04-16");
  assert.equal(ymd(lib.easter(2038)), "2038-04-25");
  assert.equal(ymd(lib.thanksgiving(2026, "amazon")), "2026-11-26");
  assert.equal(ymd(lib.thanksgiving(2026, "coupang")), "2026-11-15");
  assert.equal(ymd(lib.thanksgiving(2027, "coupang")), "2027-11-21");
});

test("the seasons cover every day of a year once, in order", () => {
  for (const market of lib.MARKETS) for (const year of [2026, 2027, 2028, 2035]) {
    const ranges = lib.seasonRanges(year, market);
    assert.deepEqual(ranges.map((range) => range.season), [...lib.SEASONS]);
    assert.equal(ymd(ranges[0].start), `${year - 1}-12-26`);
    assert.equal(ymd(ranges.at(-1).end), `${year}-12-25`);
    for (let index = 1; index < ranges.length; index++) {
      assert.equal(ranges[index].start - ranges[index - 1].end, 86_400_000, `${market} ${year} ${ranges[index].season}`);
      assert.ok(ranges[index].end >= ranges[index].start);
    }
  }
});

test("the page starts at today's season and lists all seven", () => {
  const at = (iso, market = "coupang") => lib.seasonsFrom(new Date(iso), market);
  assert.equal(at("2026-12-20T04:00:00Z")[0].season, "advent-christmas");
  assert.equal(at("2026-12-20T04:00:00Z")[1].season, "new-year");
  assert.equal(at("2026-12-26T01:00:00Z")[0].season, "new-year");
  assert.equal(ymd(at("2026-12-26T01:00:00Z")[0].end), "2027-01-26");
  assert.equal(at("2027-03-01T00:00:00Z")[0].season, "lent-easter");
  assert.equal(at("2027-07-10T00:00:00Z")[0].season, "summer");
  assert.equal(at("2026-11-20T00:00:00Z", "coupang")[0].season, "advent-christmas");
  assert.equal(at("2026-11-20T00:00:00Z", "amazon")[0].season, "thanksgiving");
  // Seoul has passed midnight on Dec 26, New York has not.
  assert.equal(at("2026-12-25T16:00:00Z", "coupang")[0].season, "new-year");
  assert.equal(at("2026-12-25T16:00:00Z", "amazon")[0].season, "advent-christmas");
  for (const iso of ["2026-01-01T00:00:00Z", "2026-06-15T00:00:00Z", "2026-12-25T10:00:00Z"]) {
    const list = at(iso);
    assert.equal(list.length, 7);
    assert.equal(new Set(list.map((range) => range.season)).size, 7);
  }
});

test("visitors get their country's shop, then their language's", () => {
  assert.equal(lib.marketFor("KR", "en"), "coupang");
  assert.equal(lib.marketFor("US", "ko"), "amazon");
  assert.equal(lib.marketFor("TW", "ko"), "shopee");
  assert.equal(lib.marketFor("JP", "ko"), "coupang");
  assert.equal(lib.marketFor(null, "zh-TW"), "shopee");
  assert.equal(lib.marketFor("DE", "en"), "amazon");
});

test("links: only the programs' own tracking links count as sponsored", () => {
  const item = { id: "x", season: "summer", name: {}, note: {}, query: { coupang: "단체 티셔츠", amazon: "youth group t-shirts", shopee: "團體 T恤" } };
  assert.deepEqual(lib.offerFor(item, "coupang", { amazonTag: null }), { market: "coupang", url: "https://www.coupang.com/np/search?q=%EB%8B%A8%EC%B2%B4%20%ED%8B%B0%EC%85%94%EC%B8%A0", sponsored: false });
  assert.equal(lib.offerFor(item, "amazon", { amazonTag: null }).sponsored, false);
  assert.deepEqual(lib.offerFor(item, "amazon", { amazonTag: "lukemap-20" }), { market: "amazon", url: "https://www.amazon.com/s?k=youth%20group%20t-shirts&tag=lukemap-20", sponsored: true });
  const linked = { ...item, links: { coupang: "https://link.coupang.com/a/abc123", shopee: "https://evil.example/x" } };
  assert.equal(lib.offerFor(linked, "coupang", { amazonTag: null }).sponsored, true);
  assert.equal(lib.offerFor(linked, "shopee", { amazonTag: null }).url, "https://shopee.tw/search?keyword=%E5%9C%98%E9%AB%94%20T%E6%81%A4");
  assert.equal(lib.isAllowedLink("amazon", "http://www.amazon.com/x"), false);
  assert.equal(lib.isAllowedLink("amazon", "https://www.amazon.com.evil.example/x"), false);
  assert.equal(lib.isAllowedLink("coupang", "https://link.coupang.com/a/abc"), true);
});

test("the hand-picked list is complete in every language and shop", () => {
  assert.equal(new Set(items.map((item) => item.id)).size, items.length);
  for (const season of lib.SEASONS) assert.ok(items.filter((item) => item.season === season).length >= 4, season);
  for (const item of items) {
    assert.match(item.id, /^[a-z0-9-]+$/);
    assert.ok(lib.isSeason(item.season), item.id);
    for (const field of ["name", "note"]) for (const locale of ["ko", "en", "zh-TW"]) assert.ok(item[field][locale]?.trim(), `${item.id} ${field} ${locale}`);
    for (const market of lib.MARKETS) {
      assert.ok(item.query[market]?.trim(), `${item.id} ${market}`);
      if (item.links?.[market] !== undefined) assert.ok(lib.isAllowedLink(market, item.links[market]), `${item.id} ${market} link`);
    }
  }
  assert.ok(affiliates.amazonTag === null || /^[\w-]{1,40}$/.test(affiliates.amazonTag));
});

test("every shop has its disclosure in every language", () => {
  for (const market of lib.MARKETS) for (const locale of ["ko", "en", "zh-TW"]) assert.ok(lib.DISCLOSURES[market][locale].trim());
  assert.match(lib.DISCLOSURES.amazon.en, /^As an Amazon Associate I earn from qualifying purchases\.$/);
  assert.match(lib.DISCLOSURES.coupang.ko, /쿠팡 파트너스 활동의 일환으로/);
});
