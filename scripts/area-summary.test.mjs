import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import ts from "typescript";
const compile = (source) => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`;
const file = (name) => readFile(new URL(`../src/lib/${name}.ts`, import.meta.url), "utf8");
const eventTags = compile(await file("event-tags"));
const eventThemes = compile(await file("event-themes"));
const { buildAreaSummary, matchesTheme, MAX_AREA_CHIPS } = await import(compile((await file("area-summary")).replace('"./event-tags"', JSON.stringify(eventTags)).replace('"./event-themes"', JSON.stringify(eventThemes))));

const today = "2026-12-01";
let n = 0;
const point = (title, category, tags = [], startDate = "2026-12-05", endDate = startDate) => ({ id: `e${++n}`, title, category, tags, startDate, endDate });
const key = (group) => group.kind === "theme" ? `theme:${group.theme}` : group.kind === "tag" ? `tag:${group.category}/${group.tag}` : `category:${group.category}`;

test("theme matching follows the filter: a tag, or a word in the title (any case)", () => {
  assert.equal(matchesTheme("christmas", { title: "Marché de NOËL", tags: [] }), true);
  assert.equal(matchesTheme("night", { title: "Expo", tags: ["night"] }), true);
  assert.equal(matchesTheme("kids", { title: "재즈 공연", tags: [] }), false);
});

test("groups: in-season first, then by size; at least 2 and fewer than all; tags under their main category", () => {
  const points = [
    point("크리스마스 캐럴", "performance", ["musical"]),
    point("오즈의 크리스마스", "performance", ["musical"]),
    point("뮤지컬 A", "performance", ["musical"]),
    point("콘서트 A", "performance", ["concert"]),
    point("콘서트 B", "performance", ["concert"]),
    point("콘서트 C", "performance", ["concert", "kids"]),
    point("사진전", "exhibition", ["photo"]),
    point("회화전", "exhibition", ["painting"]),
    point("어린이 미술전", "exhibition", ["kids"]),
    point("빛축제", "festival", ["night"]),
  ];
  const groups = buildAreaSummary(points, ["christmas", "yearend"], today);
  assert.deepEqual(groups.map((group) => [key(group), group.count]), [
    ["theme:christmas", 2],
    ["category:performance", 6],
    ["theme:date", 6], // musical, photo, painting, night tags
    ["category:exhibition", 3],
    ["tag:performance/concert", 3],
    ["tag:performance/musical", 3],
    ["theme:kids", 2],
  ]);
  // kids is on one performance and one exhibition: as a theme it covers both; the tag
  // group (one per category) has 1 and is dropped. yearend has no events.
  assert.ok(groups.every((group) => group.count >= 2 && group.count < points.length));
  assert.ok(groups.length <= MAX_AREA_CHIPS);
});

test("a group with the same events as an earlier one is dropped; previews only for the first three", () => {
  const points = [point("a", "festival", ["food"]), point("b", "festival", ["food"]), point("c", "exhibition", ["photo"]), point("d", "exhibition", ["photo"]), point("e", "exhibition")];
  const groups = buildAreaSummary(points, [], today);
  // festival == tag food (same two events): only the category stays.
  assert.deepEqual(groups.map(key), ["category:exhibition", "category:festival", "tag:exhibition/photo"]);
  assert.deepEqual(groups.map((group) => group.preview.length), [3, 2, 2]);
});

test("preview: on now (ending soonest) first, then upcoming (starting soonest); ended and undated skipped", () => {
  const points = [
    point("later", "festival", [], "2026-12-20"),
    point("soon", "festival", [], "2026-12-03"),
    point("long run", "festival", [], "2026-10-01", "2027-02-01"),
    point("ends this week", "festival", [], "2026-11-20", "2026-12-04"),
    point("ended", "festival", [], "2026-11-01", "2026-11-30"),
    point("undated", "festival", [], null, null),
    point("other", "exhibition"),
  ];
  const [festival] = buildAreaSummary(points, [], today);
  assert.equal(festival.count, 6);
  const title = (id) => points.find((p) => p.id === id).title;
  assert.deepEqual(festival.preview.map(title), ["ends this week", "long run", "soon"]);
});

test("nothing to group: a single category and no tags", () => {
  assert.deepEqual(buildAreaSummary([point("a", "festival"), point("b", "festival")], [], today), []);
  assert.deepEqual(buildAreaSummary([], ["christmas"], today), []);
});
