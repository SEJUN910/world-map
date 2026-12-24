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

// The picks the migration seeds, read back from its insert (one row per line).
const seedSql = await read("supabase/migrations/202612200003_community.sql");
const seed = [...seedSql.matchAll(/^\s*\('([a-z0-9-]+)', '([^']+)', '([^']*)', '([^']+)', '([a-z]+)', array\[([^\]]*)\]::text\[\], (?:'([a-z-]+)'|null), (true|false), (\d+)\)/gm)]
  .map((match) => shop.itemFrom({ id: match[1], name: match[2], note: match[3], keyword: match[4], category: match[5], tags: [...match[6].matchAll(/'([^']+)'/g)].map((tag) => tag[1]), season: match[7] ?? null, featured: match[8] === "true", status: "published", coupang_link: null, sort: Number(match[9]) }));
const item = (values) => ({ id: "x", name: "이름", note: "", keyword: "검색어", category: "church", tags: [], season: null, featured: false, status: "published", coupang_link: null, sort: 0, ...values });

test("the seeded picks are complete and valid", () => {
  assert.equal(seed.length, 42);
  assert.ok(seed.every(Boolean));
  assert.equal(new Set(seed.map((pick) => pick.id)).size, 42);
  for (const season of shop.SEASONS) assert.ok(seed.filter((pick) => pick.season === season).length >= 4, season);
  for (const season of shop.SEASONS) assert.ok(seed.some((pick) => pick.season === season && pick.featured), season);
  assert.ok(seed.every((pick) => pick.tags.length <= 8 && pick.keyword.length >= 2 && pick.name.length <= 80));
  assert.equal(shop.buyLink(seed[0], null), null);
  assert.equal(shop.buyLink({ ...seed[0], coupang_link: "https://link.coupang.com/a/b" }, null), "https://link.coupang.com/a/b");
});

test("database rows and the admin form are checked", () => {
  assert.equal(shop.itemFrom({ ...item(), id: "Bad Id" }), null);
  assert.equal(shop.itemFrom({ ...item(), category: "toys" }), null);
  assert.equal(shop.itemFrom({ ...item(), coupang_link: "https://www.coupang.com/vp/products/1" }).coupang_link, null);
  assert.equal(shop.itemFrom({ ...item(), season: "winter" }).season, null);
  assert.deepEqual(shop.parseTags("#유치부, 성탄  유치부,,아주아주아주아주아주아주아주아주긴태그이름입니다"), ["유치부", "성탄"]);
  const form = (values) => ({ get: (name) => values[name] ?? null });
  const good = { name: " 대림절 초 ", keyword: "대림절 초", category: "church", season: "advent-christmas", tags: "성탄, 예배", featured: "on", coupang_link: "" };
  assert.deepEqual(shop.itemInput(form(good), () => "item-abc"), { id: "item-abc", name: "대림절 초", note: "", keyword: "대림절 초", category: "church", tags: ["성탄", "예배"], season: "advent-christmas", featured: true, status: "published", coupang_link: null });
  assert.equal(shop.itemInput(form({ ...good, id: "advent-candles", status: "hidden" }), () => "x").status, "hidden");
  assert.equal(shop.itemInput(form({ ...good, keyword: "초" }), () => "x"), null);
  assert.equal(shop.itemInput(form({ ...good, category: "toys" }), () => "x"), null);
  assert.equal(shop.itemInput(form({ ...good, season: "winter" }), () => "x"), null);
  assert.equal(shop.itemInput(form({ ...good, coupang_link: "https://evil.example/x" }), () => "x"), null);
  assert.equal(shop.itemInput(form({ ...good, id: "../x" }), () => "x"), null);
});

test("browsing: tabs, season, category, tag and search", () => {
  const picks = [
    item({ id: "a", name: "대림절 초", featured: true, season: "advent-christmas", category: "church", tags: ["성탄"], sort: 2 }),
    item({ id: "b", name: "색칠 공부", season: "advent-christmas", category: "class", tags: ["유치부", "성탄"], sort: 1 }),
    item({ id: "c", name: "부활절 달걀", season: "lent-easter", category: "craft", tags: ["유치부"], sort: 3 }),
    item({ id: "d", name: "숨긴 것", featured: true, status: "hidden", sort: 0 }),
  ];
  const ids = (search, name) => shop.filterItems(picks, shop.readBrowse(search, "advent-christmas"), name).map((pick) => pick.id);
  assert.deepEqual(shop.readBrowse({}, "summer"), { tab: "picks", category: null, tag: null, season: null, query: "" });
  assert.equal(shop.readBrowse({ tab: "season" }, "summer").season, "summer");
  assert.equal(shop.readBrowse({ tab: "nope", cat: "toys" }, "summer").tab, "picks");
  assert.deepEqual(ids({}), ["a"]);
  assert.deepEqual(ids({ tab: "season" }), ["b", "a"]);
  assert.deepEqual(ids({ tab: "season", season: "lent-easter" }), ["c"]);
  assert.deepEqual(ids({ tab: "all" }), ["b", "a", "c"]);
  assert.deepEqual(ids({ tab: "all", cat: "class" }), ["b"]);
  assert.deepEqual(ids({ tag: "유치부" }), ["b", "c"]);
  assert.deepEqual(ids({ q: "달걀" }), ["c"]);
  assert.deepEqual(ids({ q: "향초" }, (pick) => pick.id === "a" ? "향초 세트" : undefined), ["a"]);
  assert.deepEqual(shop.topTags(picks), ["성탄", "유치부"]);
  const order = shop.refreshOrder(picks, new Date("2026-12-20T04:00:00Z"));
  assert.deepEqual(order.first.map((pick) => pick.key), ["a", "b"]);
  assert.deepEqual(order.rest.map((pick) => pick.key), ["c"]);
});

test("only Coupang partner links and Coupang images are kept", () => {
  assert.equal(shop.isPartnerLink("https://link.coupang.com/re/AFFSDP?lptag=AF123"), true);
  assert.equal(shop.isPartnerLink("https://www.coupang.com/vp/products/1"), false);
  assert.equal(shop.isPartnerLink("http://link.coupang.com/a/b"), false);
  assert.equal(shop.isPartnerLink("https://link.coupang.com.evil.example/a"), false);
  assert.equal(shop.isProductImage("https://thumbnail6.coupangcdn.com/thumbnails/remote/512x512ex/image/x.jpg"), true);
  assert.equal(shop.isProductImage("https://evil.example/coupangcdn.com.jpg"), false);
  assert.equal(shop.isProductImage("https://ads-partners.coupang.com/image1/abc.jpg"), true);
  assert.equal(shop.isProductImage("https://coupang.com.evil.example/a.jpg"), false);
  assert.equal(shop.isProductImage("https://evilcoupang.com/a.jpg"), false);
  assert.equal(shop.productImage("http://thumbnail7.coupangcdn.com/a.jpg"), "https://thumbnail7.coupangcdn.com/a.jpg");
  assert.equal(shop.productImage("http://evil.example/a.jpg"), null);
  const good = { id: "123", name: "대림절 초", price: 12900, image: "https://thumbnail1.coupangcdn.com/a.jpg", url: "https://link.coupang.com/re/AFFSDP?x=1", rocket: true, freeShipping: false };
  const other = { ...good, id: "456", name: "다른 초" };
  assert.equal(shop.chosenProduct({ item_key: "a/b", results: [good, other], pinned_product_id: null, fetched_at: null }).id, "123");
  assert.equal(shop.chosenProduct({ item_key: "a/b", results: [good, other], pinned_product_id: "456", fetched_at: null }).id, "456");
  assert.equal(shop.chosenProduct({ item_key: "a/b", results: [good], pinned_product_id: "999", fetched_at: null }), null);
  assert.equal(shop.chosenProduct({ item_key: "a/b", results: [{ ...good, url: "https://evil.example" }], pinned_product_id: null, fetched_at: null }), null);
  assert.equal(shop.productFrom({ ...good, image: "https://evil.example/x.jpg" }).image, null);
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

test("every community page counts as /community", () => {
  assert.equal(analyticsPath("/community"), "/community");
  assert.equal(analyticsPath("/community/shop"), "/community");
  assert.equal(analyticsPath("/community/blog"), "/community");
  assert.equal(analyticsPath("/church/picks"), "/church");
});

test("신상 lists the newest picks first", () => {
  const pick = (id, created, sort) => ({ id, name: id, note: "", keyword: id, category: "life", tags: [], season: null, featured: false, status: "published", coupang_link: null, sort, created });
  const picks = [pick("old", "2026-12-01T00:00:00Z", 0), pick("new", "2026-12-20T00:00:00Z", 1), pick("mid", "2026-12-10T00:00:00Z", 2)];
  assert.equal(shop.readBrowse({ tab: "new" }, "summer").tab, "new");
  assert.deepEqual(shop.filterItems(picks, shop.readBrowse({ tab: "new" }, "summer")).map((item) => item.id), ["new", "mid", "old"]);
  assert.equal(shop.itemFrom({ id: "a", name: "A", keyword: "ab", category: "life", created_at: "2026-12-20T00:00:00Z" }).created, "2026-12-20T00:00:00Z");
});

test("picks without a fetched product stay off the public pages", () => {
  const pick = (id) => ({ id, name: id, note: "", keyword: id, category: "life", tags: [], season: null, featured: true, status: "published", coupang_link: null, sort: 0 });
  const product = { id: "1", name: "상품", price: 1000, image: null, url: "https://link.coupang.com/re/AFFSDP?x=1", rocket: false, freeShipping: false };
  const rows = { has: { item_key: "has", results: [product], pinned_product_id: null, fetched_at: null }, empty: { item_key: "empty", results: [], pinned_product_id: null, fetched_at: null } };
  assert.deepEqual(shop.readyItems([pick("has"), pick("empty"), pick("none")], rows).map((item) => item.id), ["has"]);
  assert.deepEqual(shop.readyItems([{ ...pick("has"), status: "hidden" }], rows), []);
});

test("editorial guide links accept only available reviewed products; hidden or stale pins stay hidden", async () => {
  const guides = await import(compile((await read("src/lib/shop-guides.ts")).replace('"./shop"', JSON.stringify(shopUrl))));
  assert.equal(guides.surfaceGuide("korea").slug, "winter-family-outing");
  assert.equal(guides.surfaceGuide("history").slug, "church-history-reading-kit");
  assert.equal(guides.shopGuide("not-a-guide"), undefined);
  assert.equal(guides.productGuide("kids-waterproof-ski-gloves").guide.slug, "winter-family-outing");
  assert.equal(guides.productGuide("unknown"), null);
  const partner = { id: "123", name: "확인한 상품", url: "https://link.coupang.com/a/pick" };
  const items = [item({ id: "hidden", status: "hidden" }), item({ id: "unpinned" }), item({ id: "stale" }), item({ id: "approved" }), item({ id: "another" })];
  const row = (id, pinned_product_id) => ({ item_key: id, results: [partner], pinned_product_id, fetched_at: null });
  const rows = { hidden: row("hidden", "123"), unpinned: row("unpinned", null), stale: row("stale", "555"), approved: row("approved", "123"), another: row("another", "123") };
  const ids = ["hidden", "unpinned", "stale", "approved", "approved", "another"];
  assert.deepEqual(guides.reviewedGuidePicks(ids, items, rows).map(({ item }) => item.id), ["approved"]);
  assert.deepEqual(guides.reviewedGuidePicks(ids, items, rows, 3).map(({ item }) => item.id), ["approved", "another"]);
});

test("AI imports accept bounded editorial drafts, dedupe and reject publication fields or links", async () => {
  const { parseDraftBatch } = await import(compile((await read("src/lib/shop-draft-import.ts")).replace('"./shop"', JSON.stringify(shopUrl))));
  const first = { name: "방한 장갑", keyword: "아동 방한 장갑", note: "손목 조임과 안감 두께를 확인하세요.", category: "life", tags: ["겨울"] };
  const input = (items) => parseDraftBatch(JSON.stringify(items));
  assert.deepEqual(input([first, { ...first, keyword: "아동  방한 장갑" }]), [first]);
  assert.equal(input([{ ...first, status: "published" }]), null);
  assert.equal(input([{ ...first, note: "구매는 https://link.coupang.com/a/ 에서" }]), null);
  assert.equal(input([{ ...first, category: "unknown" }]), null);
  assert.equal(input(Array(11).fill(first)), null);
});

test("draft theme scopes collection to exact tags, with no published candidates or fuzzy matches", async () => {
  const { readShopTheme, hiddenShopThemeItems, hiddenShopThemes } = await import(compile(await read("src/lib/shop-themes.ts")));
  const theme = "겨울방학기차놀이";
  const items = [
    item({ id: "test-1", status: "hidden", tags: [theme, theme] }),
    item({ id: "test-2", status: "hidden", tags: [theme + "2"] }),
    item({ id: "test-3", status: "published", tags: [theme] }),
    item({ id: "test-4", status: "hidden", tags: [] }),
    item({ id: "test-5", status: "hidden", tags: [theme, "역할놀이"] }),
  ];
  assert.deepEqual(hiddenShopThemeItems(items, theme).map((row) => row.id), ["test-1", "test-5"]);
  assert.equal(hiddenShopThemeItems(items, "없는테마").length, 0);
  assert.equal(hiddenShopThemeItems(items, null).length, 4);
  assert.deepEqual(hiddenShopThemes(items, "빈테마")[0], [theme, 2]);
  assert.ok(hiddenShopThemes(items, "빈테마").some(([tag, count]) => tag === "빈테마" && count === 0));
  for (const bad of [null, [], ",", " ", "하나,둘", "줄\n바꿈", "a".repeat(21)]) assert.equal(readShopTheme(bad), null);
  assert.equal(readShopTheme(theme), theme);
});

test("a themed refresh sends only matching hidden searches to the private store", async () => {
  const themeUrl = compile(await read("src/lib/shop-themes.ts"));
  const src = (await read("src/lib/shop-refresh.ts"))
    .replace('import "server-only";', "")
    .replace('"next/cache"', JSON.stringify(compile("export const revalidateTag = () => {throw Error('draft must not revalidate public shop')};")))
    .replace('"./event-repository"', JSON.stringify(compile("export const publicClient = () => {throw Error('draft must not use the public client')};")))
    .replace('"./coupang"', JSON.stringify(compile("export class CoupangStop extends Error {}\nexport const searchProducts = async (keyword) => ({ products: [{ keyword }], landingUrl: null });")))
    .replace('"./shop"', JSON.stringify(shopUrl))
    .replace('"./shop-themes"', JSON.stringify(themeUrl));
  const { refreshShop } = await import(compile(src));
  const privateData = [
    item({ id: "winter-train", keyword: "기차 책", status: "hidden", tags: ["기차놀이"] }),
    item({ id: "winter-boots", keyword: "겨울 부츠", status: "hidden", tags: ["겨울야외"] }),
    item({ id: "public-train", keyword: "레일 세트", status: "published", tags: ["기차놀이"] }),
  ];
  const calls = [];
  let claimStatus = "claimed";
  const draftClient = {
    from: (table) => table === "shop_products"
      ? { select: async () => ({ data: [], error: null }) }
      : { select: () => ({ eq: async (column, value) => { assert.equal(column, "status"); assert.equal(value, "hidden"); return { data: privateData, error: null }; } }) },
    rpc: async (name, args) => {
      calls.push({ name, args });
      const data = name === "claim_shop_run" ? { id: "test", status: claimStatus, budget: 10 } : { status: "success" };
      return { error: null, data };
    },
  };
  const names = ["ANALYTICS_WRITE_KEY", "COUPANG_ACCESS_KEY", "COUPANG_SECRET_KEY"];
  const previous = names.map((name) => process.env[name]);
  for (const name of names) process.env[name] = "test-fixture";
  try {
    const result = await refreshShop(new Date("2026-12-22T00:00:00Z"), { manual: true, client: draftClient, drafts: true, requestId: "test", draftTheme: "기차놀이" });
    assert.equal(result.searched, 1);
    assert.equal(result.items, 1);
    assert.deepEqual(calls.map(call => call.name), ["claim_shop_run", "finish_shop_run"]);
    assert.equal(calls[0].args.p_source, "admin_hidden");
    assert.deepEqual(calls[1].args.p_rows.map(row => row.key), ["winter-train"]);
    const empty = await refreshShop(new Date("2026-12-22T00:00:00Z"), { manual: true, client: draftClient, drafts: true, requestId: "test", draftTheme: "없는테마" });
    assert.equal(empty.searched, 0);
    assert.equal(calls[3].args.p_outcome, "no_target");
    assert.deepEqual(calls[3].args.p_rows, []);
    for (claimStatus of ["busy", "duplicate", "wrong_slot"]) {
      const refused = await refreshShop(new Date(), { manual: true, client: draftClient, drafts: true, requestId: "retry" });
      assert.deepEqual(refused, { ok: false, reason: claimStatus });
    }
    assert.equal(calls.filter(call => call.name === "finish_shop_run").length, 2);
  } finally {
    names.forEach((name, i) => { if (previous[i] === undefined) delete process.env[name]; else process.env[name] = previous[i]; });
  }
});
