import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { createHmac } from "node:crypto";
import ts from "typescript";
const compile = (source) => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`;
const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const shopUrl = compile(await read("src/lib/shop.ts"));
const shop = await import(shopUrl);
const coupang = await import(compile((await read("src/lib/coupang.ts")).replace('"./shop"', JSON.stringify(shopUrl))));
const countries = compile(await read("src/lib/countries.ts"));
const { analyticsPath } = await import(compile((await read("src/lib/analytics-path.ts")).replace('"./countries"', JSON.stringify(countries))));
const church = JSON.parse(await read("data/shop/church-seasons.json"));
const ymd = (date) => date.toISOString().slice(0, 10);

test("Easter and Korean Thanksgiving Sunday", () => {
  assert.equal(ymd(shop.easter(2026)), "2026-04-05");
  assert.equal(ymd(shop.easter(2027)), "2027-03-28");
  assert.equal(ymd(shop.easter(2038)), "2038-04-25");
  assert.equal(ymd(shop.thanksgiving(2026)), "2026-11-15");
  assert.equal(ymd(shop.thanksgiving(2027)), "2027-11-21");
  assert.equal(ymd(shop.thanksgiving(2025)), "2025-11-16");
});

test("the seasons cover every day once and start from today's (Seoul)", () => {
  for (const year of [2026, 2027, 2035]) {
    const ranges = shop.seasonRanges(year);
    assert.deepEqual(ranges.map((range) => range.season), [...shop.SEASONS]);
    for (let index = 1; index < ranges.length; index++) assert.equal(ranges[index].start - ranges[index - 1].end, 86_400_000);
  }
  assert.equal(shop.seasonsFrom(new Date("2026-12-20T04:00:00Z"))[0].season, "advent-christmas");
  assert.equal(shop.seasonsFrom(new Date("2026-12-25T16:00:00Z"))[0].season, "new-year");
  assert.equal(shop.seasonsFrom(new Date("2026-11-20T00:00:00Z"))[0].season, "advent-christmas");
  assert.equal(shop.seasonsFrom(new Date("2027-07-01T00:00:00Z"))[0].season, "summer");
  assert.equal(shop.seasonsFrom(new Date("2026-06-15T00:00:00Z")).length, 7);
});

test("the church collection file is complete", () => {
  assert.deepEqual(shop.collectionProblems(church), []);
  for (const season of shop.SEASONS) assert.ok(church.items.filter((item) => item.section === season).length >= 4, season);
  assert.deepEqual(shop.collectionProblems({ ...church, items: [...church.items, { ...church.items[0] }] }).length > 0, true);
  assert.ok(shop.collectionProblems({ ...church, items: [{ ...church.items[0], links: { coupang: "https://www.coupang.com/np/search?q=x" } }] }).some((problem) => problem.includes("link")));
});

test("only Coupang partner links and Coupang images are kept", () => {
  assert.equal(shop.isPartnerLink("https://link.coupang.com/re/AFFSDP?lptag=AF123"), true);
  assert.equal(shop.isPartnerLink("https://www.coupang.com/vp/products/1"), false);
  assert.equal(shop.isPartnerLink("http://link.coupang.com/a/b"), false);
  assert.equal(shop.isPartnerLink("https://link.coupang.com.evil.example/a"), false);
  assert.equal(shop.isProductImage("https://thumbnail6.coupangcdn.com/thumbnails/remote/512x512ex/image/x.jpg"), true);
  assert.equal(shop.isProductImage("https://evil.example/coupangcdn.com.jpg"), false);
  const good = { id: "123", name: "대림절 초", price: 12900, image: "https://thumbnail1.coupangcdn.com/a.jpg", url: "https://link.coupang.com/re/AFFSDP?x=1", rocket: true, freeShipping: false };
  const other = { ...good, id: "456", name: "다른 초" };
  assert.equal(shop.chosenProduct({ item_key: "a/b", results: [good, other], pinned_product_id: null, fetched_at: null }).id, "123");
  assert.equal(shop.chosenProduct({ item_key: "a/b", results: [good, other], pinned_product_id: "456", fetched_at: null }).id, "456");
  assert.equal(shop.chosenProduct({ item_key: "a/b", results: [good], pinned_product_id: "999", fetched_at: null }).id, "123");
  assert.equal(shop.chosenProduct({ item_key: "a/b", results: [{ ...good, url: "https://evil.example" }], pinned_product_id: null, fetched_at: null }), null);
  assert.equal(shop.productFrom({ ...good, image: "https://evil.example/x.jpg" }).image, null);
  assert.equal(shop.buyLink(church.items[0], null), null);
});

test("Coupang request signing and answers", () => {
  assert.equal(coupang.signedDate(new Date("2026-12-20T05:07:09.123Z")), "261220T050709Z");
  const now = new Date("2026-12-20T05:07:09Z");
  const query = coupang.searchQuery("대림절 초");
  assert.equal(query, "keyword=%EB%8C%80%EB%A6%BC%EC%A0%88+%EC%B4%88&limit=10&subId=lukeshop&imageSize=512x512");
  const header = coupang.authorization("GET", coupang.SEARCH_PATH, query, "ak", "sk", now);
  const expected = createHmac("sha256", "sk").update(`261220T050709ZGET${coupang.SEARCH_PATH}${query}`).digest("hex");
  assert.equal(header, `CEA algorithm=HmacSHA256, access-key=ak, signed-date=261220T050709Z, signature=${expected}`);
  const parsed = coupang.parseSearch({ rCode: "0", rMessage: "", data: { landingUrl: "https://link.coupang.com/re/AFFSRP?x", productData: [
    { productId: 77, productName: "강림절 초 세트", productPrice: 15900, productImage: "https://thumbnail7.coupangcdn.com/x.jpg", productUrl: "https://link.coupang.com/re/AFFSDP?y", isRocket: true, isFreeShipping: true },
    { productId: 78, productName: "bad", productPrice: 1, productImage: "x", productUrl: "https://www.coupang.com/vp/products/78" },
  ] } });
  assert.deepEqual(parsed.products, [{ id: "77", name: "강림절 초 세트", price: 15900, image: "https://thumbnail7.coupangcdn.com/x.jpg", url: "https://link.coupang.com/re/AFFSDP?y", rocket: true, freeShipping: true }]);
  assert.equal(parsed.landingUrl, "https://link.coupang.com/re/AFFSRP?x");
  assert.throws(() => coupang.parseSearch({ rCode: "400", rMessage: "bad" }), /Coupang 400/);
});

test("every shop page counts as /shop", () => {
  assert.equal(analyticsPath("/shop"), "/shop");
  assert.equal(analyticsPath("/shop/church-seasons"), "/shop");
  assert.equal(analyticsPath("/church/picks"), "/church");
});
