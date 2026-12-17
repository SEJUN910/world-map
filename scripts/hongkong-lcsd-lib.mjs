// Pure helpers for scripts/import-hongkong.mjs (tested in hongkong-lcsd.test.mjs).
// Source: LCSD "Cultural Programmes" on DATA.GOV.HK (.omc/research/hong-kong-events.md):
// events.xml, eventDates.xml and venues.xml, English and Traditional Chinese in one record.
import { xmlText } from "./cultureinfo-lib.mjs";

export const SOURCE = "hk_lcsd";
export const SOURCE_URL = "https://data.gov.hk/en-data/dataset/hk-lcsd-event-event-cultural";
export const PROVIDER = "Leisure and Cultural Services Department";
export const FEED = "https://www.lcsd.gov.hk/datagovhk/event/";
export const BOUNDS = [113.8, 22.1, 114.5, 22.6];

/** The `<tag id="...">…</tag>` records of a feed file: id and raw inner XML. */
export function records(xml, tag) {
  const pattern = new RegExp(`<${tag}\\s+id="([^"]*)"\\s*(?:/>|>([\\s\\S]*?)</${tag}>)`, "g");
  return [...String(xml).matchAll(pattern)].map((match) => ({ id: match[1].trim(), body: match[2] ?? "" }));
}

/** Text of every `<name>` element in a record (CDATA unwrapped, entities decoded). */
export function fields(body, name) {
  const pattern = new RegExp(`<${name}\\s*(?:/>|>([\\s\\S]*?)</${name}>)`, "g");
  return [...String(body).matchAll(pattern)].map((match) => xmlText(match[1] ?? ""));
}
export const field = (body, name) => fields(body, name)[0] ?? "";

const DAY = /^(\d{4})(\d{2})(\d{2})$/;
/**
 * First and last day of a programme from its eventDates `indate` values (YYYYMMDD).
 * Unreal days (the 2099-01-01 placeholder, impossible dates) are ignored; null when none is left.
 */
export function programmeDates(values) {
  const days = values.flatMap((value) => {
    const match = DAY.exec(String(value).trim());
    if (!match) return [];
    const [, year, month, day] = match;
    const iso = `${year}-${month}-${day}`;
    const date = new Date(`${iso}T00:00:00Z`);
    return Number(year) < 2090 && date.toISOString().slice(0, 10) === iso ? [iso] : [];
  }).sort();
  return days.length ? { startDate: days[0], endDate: days.at(-1), days: days.length } : null;
}

/**
 * Titles sometimes come wrapped in stray quotes and spaces: ` "Concert 2026"`. The outer pair
 * goes only when no other double quote is inside, so `"Romeo" and "Juliet"` stays as it is.
 */
export function cleanTitle(value) {
  const title = String(value ?? "").replace(/\s+/g, " ").trim();
  const wrapped = /^["“”](.+)["“”]$/.exec(title);
  return wrapped && !/["“”]/.test(wrapped[1]) ? wrapped[1].trim() : title;
}

// cat2 → category and tags. Workshops and courses (inc4sc14) and library talks (inc7) are
// classes rather than events; recreation (inc1) and greening (inc3) are not culture.
const CAT2 = {
  inc4sc1: ["performance", ["concert"]], inc4sc2: ["performance", ["chinese-opera"]], inc4sc3: ["performance", ["dance"]],
  inc4sc4: ["exhibition", []], inc4sc5: ["other", ["film"]], inc4sc6: ["performance", ["theater"]],
  inc4sc7: ["performance", []], inc4sc8: ["other", []], inc4sc9: ["performance", ["concert"]],
  inc4sc10: ["festival", []], inc4sc11: ["performance", ["kids"]], inc4sc12: ["performance", []],
  inc4sc13: ["other", []],
  inc6sc1: ["exhibition", ["history"]], inc6sc3: ["other", ["science"]], inc6sc4: ["other", ["science"]],
  inc9sc1: ["festival", []], inc9sc2: ["performance", []], inc9sc3: ["other", []],
};
export function classify(cat1, cat2) {
  const main = String(cat1).toLowerCase().trim(), sub = String(cat2).toLowerCase().trim();
  if (sub === "inc4sc14") return { keep: false, reason: "workshop or course" };
  if (main === "inc7") return { keep: false, reason: "library talk" };
  if (main === "inc1" || main === "inc3") return { keep: false, reason: "recreation or greening" };
  const mapped = CAT2[sub];
  if (mapped) return { keep: true, category: mapped[0], tags: mapped[1] };
  if (main === "inc4" || main === "inc6" || main === "inc9") return { keep: true, category: "other", tags: [] };
  return { keep: false, reason: "unknown category" };
}

// Venues that venues.xml lists without coordinates. From the CSDI "Performance Venues"
// dataset (Coliseum, Queen Elizabeth Stadium) and the library's published address
// (Central Library, 66 Causeway Road). Others stay out until they have a known point;
// the "Venues in … district" entries stand for many places and never get one.
export const VENUE_POINTS = {
  "Hong Kong Coliseum": [22.30146, 114.18206],
  "Queen Elizabeth Stadium": [22.27533, 114.17889],
  "Hong Kong Central Library": [22.27975, 114.18935],
};
export function venuePoint(name, latitude, longitude) {
  const lat = Number(latitude), lon = Number(longitude);
  if (String(latitude).trim() && String(longitude).trim() && Number.isFinite(lat) && Number.isFinite(lon)) return [lat, lon];
  const base = String(name).replace(/\s*\(.*\)\s*$/, "").trim();
  return VENUE_POINTS[base] ?? null;
}

export function inBounds([lat, lon]) {
  const [west, south, east, north] = BOUNDS;
  return lat >= south && lat <= north && lon >= west && lon <= east;
}

function inRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/**
 * The district (data/hongkong-districts.json) a point lies in. A waterfront venue can fall
 * just outside the simplified outlines; it takes the district with the nearest outline point.
 */
export function districtAt([lat, lon], districts) {
  const hit = districts.find((district) => district.polygons.some(([outer, ...holes]) => inRing(lon, lat, outer) && !holes.some((hole) => inRing(lon, lat, hole))));
  if (hit) return hit;
  let best = null, distance = Infinity;
  for (const district of districts) for (const polygon of district.polygons) for (const [x, y] of polygon[0]) {
    const d = (x - lon) ** 2 + (y - lat) ** 2;
    if (d < distance) { distance = d; best = district; }
  }
  return best;
}
