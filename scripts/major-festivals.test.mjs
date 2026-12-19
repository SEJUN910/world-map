import assert from "node:assert/strict";
import { test } from "node:test";
import { eventRow, listProblems, nextEdition, pickImported, uuidFor, withImportedEditions } from "./major-festivals-lib.mjs";

const FR = [-5.5, 41.3, 9.8, 51.2];
const base = {
  id: "fr-nice-carnival", title: "니스 카니발 (Carnaval de Nice)", region: { name: "Provence-Alpes-Côte d'Azur", code: "fr-provence-alpes-cote-d-azur" },
  latitude: 43.6975, longitude: 7.2706, category: "festival", officialUrl: "https://www.nicecarnaval.com/", usualMonths: [2, 2],
  editions: [{ start: "2027-02-09", end: "2027-02-28", source: "https://www.nicecarnaval.com/" }],
};

test("a valid list has no problems; bad entries are named", () => {
  assert.deepEqual(listProblems({ country: "fr", festivals: [base] }, "fr", FR), []);
  const problems = listProblems({ country: "fr", festivals: [
    { ...base, id: "kr-wrong" },
    { ...base, id: "fr-far", latitude: 10 },
    { ...base, id: "fr-months", usualMonths: [13, 2] },
    { ...base, id: "fr-edition", editions: [{ start: "2027-03-01", end: "2027-02-01", source: "https://x.example/" }] },
    { ...base, id: "fr-image", image: { url: "https://example.com/a.jpg", license: "CC BY", credit: "x" } },
    { ...base, id: "fr-nice-carnival" }, { ...base },
  ] }, "fr", FR);
  for (const expected of ["kr-wrong: id must", "fr-far: coordinates", "fr-months: usualMonths", "fr-edition: edition", "fr-image: image", "fr-nice-carnival: duplicate id"])
    assert.ok(problems.some((problem) => problem.startsWith(expected)), expected);
});

test("next edition: announced dates first, then the usual months (approximate)", () => {
  assert.deepEqual(nextEdition(base, "2026-12-17"), { start: "2027-02-09", end: "2027-02-28", approximate: false, source: "https://www.nicecarnaval.com/" });
  // Still on during its last day; the day after, the announced edition has ended.
  assert.equal(nextEdition(base, "2027-02-28").approximate, false);
  assert.deepEqual(nextEdition(base, "2027-03-01"), { start: "2028-02-01", end: "2028-02-29", approximate: true, source: null });
  // Nothing announced: this year's window while it lasts.
  const lights = { ...base, usualMonths: [12, 12], editions: [] };
  assert.deepEqual(nextEdition(lights, "2026-12-17"), { start: "2026-12-01", end: "2026-12-31", approximate: true, source: null });
  assert.equal(nextEdition(lights, "2027-01-01").start, "2027-12-01");
});

test("usual months that wrap into the next year", () => {
  const winter = { ...base, usualMonths: [12, 1], editions: [] };
  assert.deepEqual(nextEdition(winter, "2026-06-01"), { start: "2026-12-01", end: "2027-01-31", approximate: true, source: null });
  assert.deepEqual(nextEdition(winter, "2027-01-15"), { start: "2026-12-01", end: "2027-01-31", approximate: true, source: null });
  // An announced edition that fills this window moves the approximate one to the next window.
  const announced = { ...winter, editions: [{ start: "2026-12-20", end: "2027-01-10", source: "https://x.example/" }] };
  assert.deepEqual(nextEdition(announced, "2027-01-15"), { start: "2027-12-01", end: "2028-01-31", approximate: true, source: null });
});

test("own row: stable id, marked as a major festival, approximate flag carried", () => {
  const row = eventRow(base, nextEdition(base, "2027-03-01"), { country: "fr", timezone: "Europe/Paris", syncedAt: "2027-03-01T00:00:00Z" });
  assert.equal(row.id, uuidFor("fr-nice-carnival"));
  assert.match(row.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(row.source_name, "major_festival");
  assert.equal(row.source_id, row.major_festival);
  assert.equal(row.date_approximate, true);
  assert.equal(row.source_url, base.officialUrl);
  assert.equal(row.source_image_url, null);
  // district is a generated column (computed from the address); writing it fails.
  assert.ok(!("district" in row));
});

test("imported event: title pattern and overlapping dates, earliest first", () => {
  const mud = { ...base, id: "kr-boryeong-mud", usualMonths: [7, 8], editions: [], match: { sources: ["tourapi"], title: "보령\\s*머드" } };
  const edition = nextEdition(mud, "2027-03-01");
  const rows = [
    { id: "b", title: "보령머드축제", source_name: "tourapi", start_date: "2027-07-20", end_date: "2027-08-05" },
    { id: "a", title: "제30회 보령 머드 축제", source_name: "tourapi", start_date: "2027-07-18", end_date: "2027-08-03" },
    { id: "c", title: "보령머드축제", source_name: "kcisa_culture", start_date: "2027-07-18", end_date: "2027-08-03" },
    { id: "d", title: "보령머드축제", source_name: "tourapi", start_date: "2026-07-18", end_date: "2026-08-03" },
    { id: "e", title: "머드 체험전", source_name: "tourapi", start_date: "2027-07-18", end_date: "2027-08-03" },
  ];
  assert.equal(pickImported(mud, edition, rows)?.id, "a");
  assert.equal(pickImported({ ...mud, match: undefined }, edition, rows), null);
  assert.equal(pickImported(mud, { start: "2027-10-01", end: "2027-10-31" }, rows), null);
});

test("imported editions: an ended one moves the window on; a picked one is not picked twice", () => {
  const mud = { ...base, id: "kr-boryeong-mud", usualMonths: [7, 8], editions: [], match: { sources: ["tourapi"], title: "보령\\s*머드" } };
  const rows = [{ id: "a", title: "보령머드축제", source_name: "tourapi", start_date: "2027-07-18", end_date: "2027-08-03" }];
  // While it runs, the imported event is the edition and stands for it.
  const during = withImportedEditions(mud, rows);
  assert.deepEqual(nextEdition(during, "2027-07-20"), { start: "2027-07-18", end: "2027-08-03", approximate: false, source: null });
  assert.equal(pickImported(during, nextEdition(during, "2027-07-20"), rows, "2027-07-20")?.id, "a");
  // After it ends, this year's window is done: next year's usual months, not "2027.07 — 08" again.
  assert.deepEqual(nextEdition(during, "2027-08-10"), { start: "2028-07-01", end: "2028-08-31", approximate: true, source: null });
  assert.equal(pickImported(during, { start: "2027-07-01", end: "2027-08-31" }, rows, "2027-08-10"), null);
  // Without a match pattern nothing is added.
  assert.equal(withImportedEditions({ ...mud, match: undefined }, rows).editions.length, 0);
  // Another festival already took the row.
  assert.equal(pickImported(during, nextEdition(during, "2027-07-20"), rows, "2027-07-20", new Set(["a"])), null);
});

test("the shipped lists (data/major-festivals) have no problems", async () => {
  const { readFile, readdir } = await import("node:fs/promises");
  const ts = (await import("typescript")).default;
  const source = await readFile(new URL("../src/lib/countries.ts", import.meta.url), "utf8");
  const { countries } = await import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`);
  const dir = new URL("../data/major-festivals/", import.meta.url);
  const files = (await readdir(dir)).filter((name) => /^[a-z]{2}\.json$/.test(name));
  assert.ok(files.length >= 5);
  for (const file of files) {
    const country = file.slice(0, 2);
    assert.ok(countries[country], `${file}: not a supported country`);
    const list = JSON.parse(await readFile(new URL(file, dir), "utf8"));
    assert.deepEqual(listProblems(list, country, countries[country].bounds, countries[country].timezones ?? []), [], file);
  }
});

test("keepMemberDates keeps a member's dates for this edition only", async () => {
  const { keepMemberDates } = await import("./major-festivals-lib.mjs");
  const usual = { id: "a", start_date: "2027-01-01", end_date: "2027-02-28", date_approximate: true };
  const announced = { id: "b", start_date: "2027-03-01", end_date: "2027-03-05", date_approximate: false };
  const [kept, listed, old] = keepMemberDates([usual, announced, { ...usual, id: "c" }], [
    { id: "a", start_date: "2027-01-10", end_date: "2027-01-12" },
    { id: "b", start_date: "2027-03-02", end_date: "2027-03-04" },
    { id: "c", start_date: "2026-01-10", end_date: "2026-01-12" },
  ]);
  assert.deepEqual([kept.start_date, kept.end_date, kept.date_approximate], ["2027-01-10", "2027-01-12", false]);
  assert.equal(listed, announced);
  assert.equal(old.start_date, "2027-01-01");
  assert.equal(old.date_approximate, true);
});

test("a festival in a country with several time zones keeps its own", async () => {
  const { eventRow, listProblems, nextEdition } = await import("./major-festivals-lib.mjs");
  const festival = { id: "us-x", title: "X", region: { name: "Texas", code: "us-texas" }, latitude: 30, longitude: -97, category: "festival", officialUrl: "https://example.org/x", usualMonths: [3, 3], timezone: "America/Chicago" };
  const bounds = [-125, 24.4, -66.9, 49.5];
  assert.deepEqual(listProblems({ country: "us", festivals: [festival] }, "us", bounds, ["America/New_York", "America/Chicago"]), []);
  assert.equal(listProblems({ country: "us", festivals: [festival] }, "us", bounds).length, 1);
  const row = eventRow(festival, nextEdition(festival, "2026-12-19"), { country: "us", timezone: "America/New_York", syncedAt: "2026-12-19T00:00:00Z" });
  assert.equal(row.timezone, "America/Chicago");
});
