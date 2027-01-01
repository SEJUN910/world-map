import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
const js = ts.transpileModule(readFileSync(new URL("../src/lib/play-festivals.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { validDate, nextOccurrence, upcomingWeekend, overlapsDates, safeEventLink, pickIndex } =
  await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));

test("earliest birthday including a next real leap day without birth year", () => {
  assert.equal(nextOccurrence(1, 1, "2027-01-01"), "2027-01-01");
  assert.equal(nextOccurrence(12, 31, "2027-01-01"), "2027-12-31");
  assert.equal(nextOccurrence(1, 1, "2027-01-02"), "2028-01-01");
  assert.equal(nextOccurrence(2, 29, "2027-01-02"), "2028-02-29");
  assert.equal(nextOccurrence(2, 29, "2099-01-02"), "2104-02-29");
  assert.equal(nextOccurrence(4, 31, "2027-01-01"), null);
  assert.equal(validDate("2027-02-29"), false);
});
test("weekends honor Saturday and Sunday's remaining days and month/year boundary", () => {
  assert.deepEqual(upcomingWeekend("2026-12-31"), { from:"2027-01-02", to:"2027-01-03" });
  assert.deepEqual(upcomingWeekend("2027-01-02"), { from:"2027-01-02", to:"2027-01-03" });
  assert.deepEqual(upcomingWeekend("2027-01-03"), { from:"2027-01-03", to:"2027-01-03" });
  assert.deepEqual(upcomingWeekend("2027-01-04"), { from:"2027-01-09", to:"2027-01-10" });
});
test("inclusive overlap handles one day, spanning, no overlap and discrete days", () => {
  assert.equal(overlapsDates("2027-01-14","2027-01-14","2027-01-08","2027-01-24"), true);
  assert.equal(overlapsDates("2027-01-14","2027-01-14","2027-01-14",null), true);
  assert.equal(overlapsDates("2027-01-24","2027-01-24","2027-01-08","2027-01-24"), true);
  assert.equal(overlapsDates("2027-01-25","2027-01-25","2027-01-08","2027-01-24"), false);
  assert.equal(overlapsDates("2027-02-21","2027-02-21","2027-02-20","2027-02-27",["2027-02-20","2027-02-27"]), false);
  assert.equal(overlapsDates("2027-02-27","2027-02-27","2027-02-20","2027-02-27",["2027-02-20","2027-02-27"]), true);
});
test("safe links and empty random pools", () => {
  assert.equal(safeEventLink("javascript:alert(1)"), null);
  assert.equal(safeEventLink("https://example.com/path"), "https://example.com/path");
  assert.equal(pickIndex(0), null);
  assert.equal(pickIndex(3, () => .999), 2);
});
