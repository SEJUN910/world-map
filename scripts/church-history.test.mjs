import test from "node:test";
import { audit } from "./history-audit.mjs";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { CONTINENTS, TAGS, freeLicense, historyProblems, uncreditedImages } from "./church-history-lib.mjs";

test("journeys have unique paths, translated stops and existing destinations", () => {
  const load = name => JSON.parse(readFileSync(new URL("../content/church-history/" + name + ".json", import.meta.url)));
  const stories = new Set(load("stories").map(s => s.country + "-" + s.id));
  const journeys = load("journeys");
  assert.equal(new Set(journeys.map(j => j.slug)).size, journeys.length);
  for (const j of journeys) {
    assert.ok(j.stops.length >= 3);
    for (const stop of j.stops) {
      if (stop.lng === null || stop.lat === null) {
        assert.ok(["exodus", "abraham", "joseph"].includes(j.slug));
        assert.deepEqual([stop.lng, stop.lat], [null, null]);
        assert.ok(!stop.geo);
      } else {
        assert.ok(Number.isFinite(stop.lng) && Math.abs(stop.lng) <= 180);
        assert.ok(Number.isFinite(stop.lat) && Math.abs(stop.lat) <= 90);
        if (["exodus", "abraham", "jacob", "joseph", "david"].includes(j.slug)) {
          assert.match(stop.geo, /^https:\/\/www\.openbible\.info\/geo\/ancient\/[a-z0-9]+(?:\/[a-z-]+)?$/);
        }
      }
      if (j.stops[0].source.includes("/")) {
        assert.match(stop.source, /^(acts|mark|luke|exodus|numbers|deuteronomy|genesis|1samuel|2samuel)\/\d+$/);
        assert.equal(stop.source.split("/")[1], stop.ref.split(":")[0]);
      } else assert.ok(stories.has(stop.source), stop.source);
      for (const lang of ["ko", "en", "zh-TW"]) {
        for (const field of [j.name, j.intro, stop.name, stop.text]) assert.ok(field[lang]?.trim());
      }
    }
  }
});

test("Exodus only plots the four proposed sites in narrative order", () => {
  const routes = JSON.parse(readFileSync(new URL("../content/church-history/journeys.json", import.meta.url)));
  const stops = routes.find(j => j.slug === "exodus").stops;
  assert.deepEqual(stops.map(s => s.lng === null ? null : s.source),
    ["exodus/12", null, null, "exodus/19", "numbers/20", null, "deuteronomy/34"]);
  assert.equal(stops[1].noteSource, "exodus/15");
});

const text = (value) => ({ ko: value, en: value, "zh-TW": value });
test("curated people and articles link to published, sourced events in three languages", () => {
  const report = audit();
  assert.deepEqual(report.failures, []);
  assert.ok(report.profiles >= 50 && report.stories >= 50);
  const profiles = JSON.parse(readFileSync(new URL("../content/church-history/people.json", import.meta.url)));
  const person = profiles[0];
  person.events = ["zz-fake"];
  person.related = [person.slug];
  person.source.url = "javascript:void(0)";
  person.body.en = "";
  const { failures } = audit(profiles);
  for (const issue of ["event ", "related ", "citation or place ", person.slug + "/body/en"]) {
    assert.ok(failures.some(f => f.startsWith(issue)), issue);
  }
});
const file = (change = {}) => ({
  country: "us", status: "published", updated: "2026-12-08", firstYear: 1607,
  title: text("t"), summary: text("s"), overview: { ko: ["p"], en: ["p"], "zh-TW": ["p"] },
  events: [
    { year: "1607", from: 1607, tags: ["founding"], title: text("Jamestown"), text: text("…"), sources: [1] },
    { year: "1734–1743", from: 1734, to: 1743, tags: ["revival"], title: text("Great Awakening"), text: text("…"), sources: [1, 2] },
  ],
  issues: [{ asOf: "2024", tags: ["statistics"], title: text("Numbers"), text: text("…"), sources: [2] }],
  sources: [
    { id: 1, title: "A", publisher: "B", url: "https://example.org/a", accessed: "2026-12-08" },
    { id: 2, title: text("C"), publisher: "D", url: "https://example.org/c", accessed: "2026-12-08" },
  ],
  ...change,
});

test("curated features link to published events, complete translations and cited sources", () => {
  const read = name => JSON.parse(readFileSync(new URL("../content/church-history/" + name + ".json", import.meta.url)));
  const stories = read("stories");
  const slugs = new Set(stories.map(row => row.country + "-" + row.id));
  assert.equal(slugs.size, stories.length);
  for (const story of stories) {
    const slug = story.country + "-" + story.id;
    const country = read(story.country);
    assert.equal(country.status, "published", slug);
    const event = country.events.find(row => (row.id ?? String(row.from)) === story.id);
    assert.ok(event, slug);
    assert.ok(story.refs.length && story.refs.every(id => country.sources.some(source => source.id === id)), slug);
    assert.ok(new Set(story.related).size >= 2 && story.related.every(key => key !== slug && slugs.has(key)), slug);
    for (const lang of ["ko", "en", "zh-TW"]) {
      for (const key of ["people", "lead", "context", "impact"]) {
        assert.ok(story[key][lang]?.trim(), slug + "/" + key + "/" + lang);
      }
      assert.equal(new Set([story.context[lang], story.impact[lang], event.text[lang]]).size, 3, slug);
    }
  }
});

test("church history: a complete file passes", () => {
  assert.deepEqual(historyProblems(file(), "us"), []);
});

test("history event IDs and mapped places must be unambiguous across languages", () => {
  const sample = file();
  const place = { name: text("Chapel"), latitude: 35, longitude: 139 };
  Object.assign(sample.events[0], { id: "chapel", place });
  assert.deepEqual(historyProblems(sample, "us"), []);
  sample.events[1].id = "chapel";
  assert.match(historyProblems(sample, "us").join(), /events\[1\]\.id/);
  sample.events[1].id = "1607";
  place.latitude = 91; place.longitude = -200;
  delete place.name.en;
  const problems = historyProblems(sample, "us").join();
  for (const field of ["events[1].id", "place.latitude", "place.longitude", "place.name.en"]) {
    assert.ok(problems.includes(field), field);
  }
});

test("church history: missing languages, unknown tags, broken citations and years are caught", () => {
  const broken = file({
    title: { ko: "t", en: "t" },
    events: [
      { year: "1734–1743", from: 1734, to: 1740, tags: ["awakening"], title: text("x"), text: text("x"), sources: [9] },
      { year: "1607", from: 1607, tags: ["founding"], title: text("x"), text: text("x"), sources: [] },
    ],
    sources: [{ id: 1, title: "A", publisher: "B", url: "http://example.org", accessed: "2026-12-08" }, { id: 2, title: "C", publisher: "D", url: "https://x.org", accessed: "2026" }],
  });
  // A range shown without its end year.
  assert.match(historyProblems(file({ events: [{ ...file().events[0], year: "1607–1620" }, file().events[1]] }), "us").join(), /"1607–1620" does not match/);
  const problems = historyProblems(broken, "kr").join("\n");
  for (const expected of [/country: should be "kr"/, /title\.zh-TW: missing/, /events\[0\]\.year: "1734–1743" does not match/, /events\[0\]\.tags/, /events\[0\]\.sources: no source 9/,
    /events\[1\]\.sources: at least one/, /events\[1\]: out of year order/, /sources\[0\]\.url: https only/, /sources\[1\]\.accessed/, /source 1 is never cited/]) {
    assert.match(problems, expected);
  }
});

test("church history: photos must be free and come from Commons", () => {
  assert.ok(freeLicense("Public domain") && freeLicense("CC BY-SA 4.0") && freeLicense("CC BY 2.0") && freeLicense("CC0") && freeLicense("PD-US"));
  assert.ok(!freeLicense("CC BY-NC-SA 4.0") && !freeLicense("CC BY-ND 3.0") && !freeLicense("Fair use") && !freeLicense("All rights reserved") && !freeLicense(""));
  const image = { file: "File:Jamestown.jpg", alt: text("church") };
  const withImage = (extra) => file({ events: [{ ...file().events[0], image: { ...image, ...extra } }, file().events[1]] });
  assert.deepEqual(historyProblems(withImage({}), "us"), []);
  assert.deepEqual(uncreditedImages(withImage({})), ["File:Jamestown.jpg"]);
  const credited = { src: "https://upload.wikimedia.org/a.jpg", page: "https://commons.wikimedia.org/wiki/File:Jamestown.jpg", author: "X", license: "Public domain" };
  assert.deepEqual(uncreditedImages(withImage(credited)), []);
  assert.deepEqual(historyProblems(withImage({ ...credited, src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/x.jpg/960px-x.jpg" }), "us"), []);
  assert.match(historyProblems(withImage({ ...credited, license: "CC BY-NC 2.0" }), "us").join(), /not allowed/);
  assert.match(historyProblems(withImage({ ...credited, src: "https://example.org/a.jpg" }), "us").join(), /upload or thumb\.wikimedia\.org only/);
  assert.match(historyProblems(withImage({ file: "Jamestown.jpg" }), "us").join(), /image\.file/);
  assert.match(historyProblems(withImage({ ...credited, page: "https://example.org/x" }), "us").join(), /Commons file page/);
  assert.match(historyProblems(withImage({ ...credited, licenseUrl: "http://creativecommons.org/x" }), "us").join(), /licenseUrl: https only/);
});

test("church history: every country file in the repository passes", () => {
  const dir = new URL("../content/church-history/", import.meta.url);
  const known = new Set(JSON.parse(readFileSync(new URL("countries.json", dir), "utf8")).map((country) => country.iso));
  const names = readdirSync(dir).filter((name) => /^[a-z]{2}\.json$/.test(name));
  assert.ok(names.length >= 3);
  for (const name of names) {
    const iso = name.slice(0, 2);
    assert.ok(known.has(iso), `${iso} is not in countries.json`);
    const data = JSON.parse(readFileSync(new URL(name, dir), "utf8"));
    assert.deepEqual([...historyProblems(data, iso), ...uncreditedImages(data)], [], name);
  }
});

test("church history: the checker and the site share one tag and continent list", () => {
  const meta = readFileSync(new URL("../src/lib/church-history-meta.ts", import.meta.url), "utf8");
  const list = (name) => JSON.parse(meta.match(new RegExp(`${name} = (\\[[^\\]]*\\])`))[1]);
  assert.deepEqual(list("HISTORY_TAGS"), TAGS);
  assert.deepEqual(list("CONTINENTS"), CONTINENTS);
});

test("church history: the country list has unique codes and page names", () => {
  const list = JSON.parse(readFileSync(new URL("../content/church-history/countries.json", import.meta.url), "utf8"));
  assert.ok(list.length >= 195);
  assert.equal(new Set(list.map((country) => country.iso)).size, list.length);
  assert.equal(new Set(list.map((country) => country.slug)).size, list.length);
  for (const country of list) {
    assert.match(country.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(CONTINENTS.includes(country.continent), `${country.iso}: ${country.continent}`);
  }
  // The church-map countries keep their addresses.
  assert.deepEqual(["kr", "tw", "fr"].map((iso) => list.find((country) => country.iso === iso).slug), ["korea", "taiwan", "france"]);
  assert.ok(!list.some((country) => country.slug === "history"), "/church/history is the world timeline");
});

test("church globe: every country has an outline in world.json or a dot (src/lib/church-globe.ts)", () => {
  const world = JSON.parse(readFileSync(new URL("../public/assets/world.json", import.meta.url), "utf8"));
  const codes = world.map((shape) => shape.i).filter(Boolean);
  assert.equal(new Set(codes).size, codes.length, "one outline per code");
  const globe = readFileSync(new URL("../src/lib/church-globe.ts", import.meta.url), "utf8");
  const small = JSON.parse(globe.match(/SMALL_COUNTRIES: Record<string, \[number, number\]> = (\{[^}]*\})/)[1]);
  for (const [iso, [longitude, latitude]] of Object.entries(small)) assert.ok(Math.abs(longitude) <= 180 && Math.abs(latitude) <= 90, iso);
  const list = JSON.parse(readFileSync(new URL("../content/church-history/countries.json", import.meta.url), "utf8"));
  assert.deepEqual(list.filter((country) => !codes.includes(country.iso) && !small[country.iso]).map((country) => country.iso), []);
  // Seoul and Taipei sit inside their own outlines (the codes follow the file's order).
  const inside = ([x, y], ring) => { let hit = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit; } return hit; };
  for (const [iso, point] of [["kr", [127.0, 37.55]], ["tw", [121.55, 25.05]], ["fr", [2.35, 48.85]], ["us", [-77.05, 38.9]]]) {
    const shape = world.find((item) => item.i === iso);
    assert.ok((shape.t === "Polygon" ? [shape.c] : shape.c).some((polygon) => inside(point, polygon[0])), iso);
  }
});
