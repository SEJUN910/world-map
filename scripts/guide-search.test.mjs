import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const js = ts.transpileModule(read("src/lib/guide-search.ts"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { guideDates, filterGuides } = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));

test("date windows support split sessions and shortened ranges", () => {
  assert.deepEqual(guideDates("2027.03.12–14"), [["2027-03-12", "2027-03-14"]]);
  assert.deepEqual(guideDates("2027.01.14 · 14:15 / 19:15"), [["2027-01-14", "2027-01-14"]]);
  assert.deepEqual(guideDates("2027.02.20 · 2027.02.27"), [["2027-02-20", "2027-02-20"], ["2027-02-27", "2027-02-27"]]);
  assert.deepEqual(guideDates("2026.12.04–2027.03.14"), [["2026-12-04", "2027-03-14"]]);
  assert.deepEqual(guideDates("2027.01.30–03.07"), [["2027-01-30", "2027-03-07"]]);
});

test("ambiguous or invalid guide dates cannot match a specific day", () => {
  for (const when of ["", null, "2027.02.29", "2027.03.12–10", "2027.03.12–04.32", "2027.03.12 · 예정", { en: "August" }])
    assert.deepEqual(guideDates(when), []);
  for (const guide of JSON.parse(read("content/reading-guides.json")).filter(g => g.path.startsWith("/festivals/"))) {
    for (const section of guide.sections) {
      const precise = !section.pending && typeof section.when === "string";
      assert.equal(guideDates(section.when).length > 0, precise, guide.path + " " + section.heading.ko);
    }
  }
});

test("guide filter combines query, destination and date at section level", () => {
  const cards = [{ title: "벚꽃 축제", items: [
    { name: "핑시", group: "tw", dates: guideDates("2027.02.20 · 2027.02.27") },
    { name: "오키나와", group: "jp", dates: guideDates("2027.02.20–27") },
    { name: "여의도", group: "kr", dates: [], pending: true },
    { name: "태안", group: "kr", dates: [] },
  ] }];
  const names = filters => filterGuides(cards, { group: "", query: "", date: "", status: "", ...filters })
    .flatMap(card => card.items.map(item => item.name));
  assert.deepEqual(names({ date: "2027-02-21" }), ["오키나와"]);
  assert.deepEqual(names({ date: "2027-02-27", group: "tw" }), ["핑시"]);
  assert.deepEqual(names({ query: "벚꽃축제 핑시", group: "jp" }), []);
  assert.deepEqual(names({ query: "벚꽃축제 핑시", group: "tw" }), ["핑시"]);
  assert.deepEqual(names({ status: "pending" }), ["여의도"]);
  assert.deepEqual(names({ status: "tentative" }), ["태안"]);
  assert.deepEqual(names({ status: "dated" }), ["핑시", "오키나와"]);
});

test("place names in titles do not make unrelated places match", () => {
  const cards = [{ title: "서울·부산 겨울 빛축제", items: [
    { name: "서울빛초롱", group: "kr" }, { name: "부산 해운대", group: "kr" },
  ] }];
  const filter = query => filterGuides(cards, { group: "", query, date: "", status: "" })[0]?.items;
  assert.equal(filter("부산")[0].name, "부산 해운대");
  assert.equal(filter("겨울 부산").length, 1);
  assert.equal(filter("겨울").length, 2);
  assert.equal(filter("서울 부산"), undefined);
});
