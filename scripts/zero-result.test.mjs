import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import ts from "typescript";
const compile = source => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`;
const file = name => readFile(new URL(`../src/lib/${name}.ts`, import.meta.url), "utf8");
const countries = compile(await file("countries"));
const eventTags = compile(await file("event-tags"));
const eventCategories = compile(await file("event-categories"));
const eventThemes = compile(await file("event-themes"));
const events = compile((await file("events")).replace('"./countries"', JSON.stringify(countries)));
const discovery = compile((await file("discovery-filters")).replace('"./event-categories"', JSON.stringify(eventCategories)).replace('"./event-tags"', JSON.stringify(eventTags)).replace('"./event-themes"', JSON.stringify(eventThemes)).replace('"./events"', JSON.stringify(events)));
const search = compile((await file("event-search")).replace('"./event-tags"', JSON.stringify(eventTags)).replace('"./event-categories"', JSON.stringify(eventCategories)).replace('"./i18n/messages"', JSON.stringify(compile(await file("i18n/messages")))));
const { pickAlternative, recommendationHints, narrowsBeyondQuery } = await import(compile((await file("zero-result")).replace('"./discovery-filters"', JSON.stringify(discovery)).replace('"./event-search"', JSON.stringify(search))));
const { emptyDiscoveryFilters } = await import(discovery);

// A fake catalogue: counts by (query, region, has filters).
function counter(table) {
  const calls = [];
  const count = async (query, region, filters) => {
    calls.push([query, region, narrowsBeyondQuery("", filters)]);
    return table[`${query}|${region}|${narrowsBeyondQuery("", filters) ? "f" : ""}`] ?? 0;
  };
  return { count, calls };
}
const festival = { ...emptyDiscoveryFilters, category: "festival" };
const never = async () => { throw new Error("should not be asked"); };

test("filters are dropped first when the words alone find something", async () => {
  const { count } = counter({ "서울 재즈||": 12 });
  assert.deepEqual(await pickAlternative({ query: "서울 재즈", region: "seoul", filters: festival, count, suggest: never }), { type: "unfiltered", query: "서울 재즈", count: 12 });
});

test("then the single word that finds the most, filters kept", async () => {
  const { count, calls } = counter({ "재즈|seoul|f": 5, "서울|seoul|f": 2 });
  assert.deepEqual(await pickAlternative({ query: "서울 재즈", region: "seoul", filters: festival, count, suggest: never }), { type: "partial", word: "재즈", count: 5 });
  assert.deepEqual(calls[0], ["서울 재즈", "", false], "tried without filters first");
});

test("then a close spelling; never the query itself", async () => {
  const { count } = counter({});
  assert.deepEqual(await pickAlternative({ query: "불꼿축제", region: "", filters: emptyDiscoveryFilters, count, suggest: async () => "불꽃축제" }), { type: "suggestion", query: "불꽃축제" });
  assert.equal(await pickAlternative({ query: "Lantern", region: "", filters: emptyDiscoveryFilters, count, suggest: async () => "lantern" }), null);
  assert.equal(await pickAlternative({ query: "zzz", region: "", filters: emptyDiscoveryFilters, count, suggest: async () => null }), null);
});

test("one word without filters skips straight to the spelling; no words means nothing to relax", async () => {
  const { count, calls } = counter({});
  await pickAlternative({ query: "불꼿", region: "", filters: emptyDiscoveryFilters, count, suggest: async () => null });
  assert.equal(calls.length, 0);
  assert.equal(await pickAlternative({ query: "  ", region: "seoul", filters: festival, count: never, suggest: never }), null);
});

test("pick hints: the page's filters first, else what the words stand for", () => {
  const regions = [{ code: "seoul", name: "서울특별시" }, { code: "busan", name: "부산광역시" }];
  assert.deepEqual(recommendationHints("부산 뮤지컬", "", emptyDiscoveryFilters, regions), { region: "busan", category: "", tag: "musical", words: ["부산", "뮤지컬"] });
  assert.deepEqual(recommendationHints("공연", "seoul", festival, regions), { region: "seoul", category: "festival", tag: "", words: ["공연"] });
  assert.equal(recommendationHints("시", "", emptyDiscoveryFilters, regions).region, "", "one letter never picks a region");
});
