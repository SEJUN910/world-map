import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { classify, cleanTitle, districtAt, field, fields, inBounds, programmeDates, records, venuePoint } from "./hongkong-lcsd-lib.mjs";

const { districts } = JSON.parse(readFileSync(new URL("../data/hongkong-districts.json", import.meta.url), "utf8"));

test("records and fields: CDATA, empty elements, repeated dates", () => {
  const xml = `<events>
  <event id="189639">
    <titlec><![CDATA[《樂‧韻》學生演唱會2026]]></titlec>
    <titlee><![CDATA[ "Aura Key Students' Concert 2026"]]></titlee>
    <desce />
    <pricee>$300 &amp; $200</pricee>
  </event>
  <event id="7" />
</events>`;
  const [first, second] = records(xml, "event");
  assert.equal(first.id, "189639");
  assert.equal(field(first.body, "titlec"), "《樂‧韻》學生演唱會2026");
  assert.equal(cleanTitle(field(first.body, "titlee")), "Aura Key Students' Concert 2026");
  assert.equal(field(first.body, "desce"), "");
  assert.equal(field(first.body, "pricee"), "$300 & $200");
  assert.equal(field(first.body, "missing"), "");
  assert.deepEqual(second, { id: "7", body: "" });
  const [dates] = records(`<event_dates><event id="5"><indate><![CDATA[20261219]]></indate><indate><![CDATA[20261220]]></indate></event></event_dates>`, "event");
  assert.deepEqual(fields(dates.body, "indate"), ["20261219", "20261220"]);
});

test("programme dates: first and last real day; the 2099 placeholder and bad days are ignored", () => {
  assert.deepEqual(programmeDates(["20270203", "20261219", "20270105"]), { startDate: "2026-12-19", endDate: "2027-02-03", days: 3 });
  assert.deepEqual(programmeDates(["20990101", "20261219"]), { startDate: "2026-12-19", endDate: "2026-12-19", days: 1 });
  assert.equal(programmeDates(["20990101"]), null);
  assert.equal(programmeDates(["20270230", "2027-01-01", ""]), null);
  assert.equal(programmeDates([]), null);
});

test("titles lose wrapping quotes only", () => {
  assert.equal(cleanTitle(` "Concert 2026"`), "Concert 2026");
  assert.equal(cleanTitle(`"Romeo" and "Juliet"`), `"Romeo" and "Juliet"`);
  assert.equal(cleanTitle(`“Fine Art”`), "Fine Art");
  assert.equal(cleanTitle(`It's 'quoted'`), `It's 'quoted'`);
  assert.equal(cleanTitle("  Plain   title "), "Plain title");
});

test("categories: classes and talks are left out; codes may come in either case", () => {
  assert.deepEqual(classify("inc4", "inc4sc1"), { keep: true, category: "performance", tags: ["concert"] });
  assert.deepEqual(classify("INC4", "INC4SC4"), { keep: true, category: "exhibition", tags: [] });
  assert.deepEqual(classify("inc9", "inc9sc1"), { keep: true, category: "festival", tags: [] });
  assert.equal(classify("inc4", "inc4sc14").keep, false);
  assert.equal(classify("inc7", "inc7sc8").keep, false);
  assert.equal(classify("inc1", "").keep, false);
  assert.deepEqual(classify("inc4", "inc4sc99"), { keep: true, category: "other", tags: [] });
});

test("venue points: the feed's coordinates, else the known venues; district venues get none", () => {
  assert.deepEqual(venuePoint("Hong Kong Cultural Centre (Concert Hall)", "22.29392", "114.17045"), [22.29392, 114.17045]);
  assert.deepEqual(venuePoint("Hong Kong Coliseum (Arena)", "", ""), [22.30146, 114.18206]);
  assert.equal(venuePoint("Venues in Eastern district", "", ""), null);
  assert.equal(venuePoint("Somewhere new", "", ""), null);
  assert.equal(inBounds([22.3, 114.17]), true);
  assert.equal(inBounds([23.1, 113.3]), false);
});

test("districts: inside an outline, and the nearest one for a waterfront point just outside", () => {
  assert.equal(districtAt([22.28231, 114.1616], districts).name, "Central and Western"); // City Hall
  assert.equal(districtAt([22.29392, 114.17045], districts).name, "Yau Tsim Mong"); // Cultural Centre
  assert.equal(districtAt([22.3774, 114.1852], districts).name, "Sha Tin"); // Heritage Museum
  assert.equal(districtAt([22.2405, 113.9145], districts).name, "Islands"); // Lantau, Ngong Ping
  // In the harbour, off the Cultural Centre: the nearest district still answers.
  assert.ok(districtAt([22.2915, 114.1705], districts));
  assert.equal(districts.length, 18);
});
