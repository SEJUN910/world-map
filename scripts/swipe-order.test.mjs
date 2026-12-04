import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import ts from "typescript";
const source = await readFile(new URL("../src/lib/swipe-order.ts", import.meta.url), "utf8");
const { orderDeck, shuffle, spread } = await import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`);

// Seoul-like: mostly performances, a few festivals; regions in blocks, as a database returns them.
const deck = Array.from({ length: 60 }, (_, i) => ({ id: `e${i}`, category: i % 6 === 0 ? "festival" : i % 3 === 0 ? "exhibition" : "performance", region: ["서울특별시", "부산광역시", "경기도"][Math.floor(i / 5) % 3] }));
const longestRun = (ids, key) => {
  let best = 0, run = 0, last = null;
  for (const id of ids) { const value = deck.find((item) => item.id === id)[key]; run = value === last ? run + 1 : 1; last = value; best = Math.max(best, run); }
  return best;
};

test("same seed → same order; another day → another order", () => {
  const a = orderDeck(deck, { seed: "2026-12-04|kr" });
  assert.deepEqual(orderDeck(deck, { seed: "2026-12-04|kr" }), a);
  assert.notDeepEqual(orderDeck(deck, { seed: "2026-12-05|kr" }), a);
  assert.deepEqual([...a].sort(), deck.map((item) => item.id).sort(), "every event once");
});

test("no more than two of a category in a row while others remain", () => {
  const ids = orderDeck(deck, { seed: "s1" });
  // 40 performances vs 20 others: a perfect spread is possible (P P X P P X ...).
  assert.ok(longestRun(ids, "category") <= 2, `run ${longestRun(ids, "category")}`);
});

test("country deck also spreads 시·도", () => {
  const ids = orderDeck(deck, { seed: "s2", byRegion: true });
  assert.ok(longestRun(ids, "region") <= 2, `region run ${longestRun(ids, "region")}`);
  assert.ok(longestRun(ids, "category") <= 2);
});

test("HOT events land in the first ten", () => {
  for (let n = 0; n < 50; n++) {
    const hot = [`e${n}`, `e${59 - n}`, "e30", "e31", "e7"];
    const ids = orderDeck(deck, { seed: `hot${n}`, hot });
    for (const id of hot) assert.ok(ids.indexOf(id) < 10, `${id} at ${ids.indexOf(id)} (seed hot${n})`);
    assert.ok(longestRun(ids, "category") <= 2, `run ${longestRun(ids, "category")} (seed hot${n})`);
  }
  const hot = ["e59", "e58", "e57"];
  const ids = orderDeck(deck, { seed: "s3", hot });
  for (const id of hot) assert.ok(ids.indexOf(id) < 10, `${id} at ${ids.indexOf(id)}`);
  assert.equal(new Set(ids).size, deck.length);
});

test("HOT ids outside the deck are ignored", () => {
  const ids = orderDeck(deck.slice(0, 5), { seed: "s4", hot: ["nope", "e1"] });
  assert.deepEqual([...ids].sort(), ["e0", "e1", "e2", "e3", "e4"]);
});

test("seen posters go to the end", () => {
  const seen = new Set(["e0", "e1", "e2", "e3"]);
  const ids = orderDeck(deck, { seed: "s5", seen, hot: ["e1"] });
  assert.deepEqual(new Set(ids.slice(-4)), seen);
});

test("spread falls back when one category is all that is left", () => {
  const only = [{ id: "a", category: "x", region: "r" }, { id: "b", category: "x", region: "r" }, { id: "c", category: "x", region: "r" }];
  assert.deepEqual(spread(only, true).map((item) => item.id), ["a", "b", "c"]);
  assert.deepEqual(orderDeck([], { seed: "s" }), []);
});

test("a full country deck orders quickly", () => {
  const big = Array.from({ length: 1000 }, (_, i) => ({ id: `b${i}`, category: ["performance", "performance", "performance", "exhibition", "festival"][i % 5], region: `r${i % 17}` }));
  const started = performance.now();
  const ids = orderDeck(big, { seed: "big", byRegion: true });
  assert.equal(ids.length, 1000);
  assert.ok(performance.now() - started < 1500, `${Math.round(performance.now() - started)}ms`);
});

test("shuffle keeps every item", () => {
  assert.deepEqual(shuffle([1, 2, 3, 4, 5], "x").sort(), [1, 2, 3, 4, 5]);
});
