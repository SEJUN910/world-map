// Pure helpers for scripts/import-major-festivals.mjs (.omc/plans/major-festivals.md),
// tested in scripts/major-festivals.test.mjs. No network, no database.
import { createHash } from "node:crypto";

export const SOURCE = "major_festival";
export const PROVIDER = "LukeMap";
const ID = /^[a-z]{2}-[a-z0-9]+(-[a-z0-9]+)*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const CATEGORIES = new Set(["festival", "exhibition", "performance", "other"]);
const COMMONS = /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/\S+$/;
const https = (value) => typeof value === "string" && /^https:\/\/\S+$/.test(value) && value.length <= 1000;

/** Checks one country's list; returns the problems found (empty when the list is usable). */
export function listProblems(list, country, bounds, timezones = []) {
  const problems = [];
  if (list?.country !== country) problems.push(`country should be ${country}`);
  const seen = new Set();
  for (const [index, festival] of (list?.festivals ?? []).entries()) {
    const at = `${festival?.id || `#${index}`}`;
    const fail = (message) => problems.push(`${at}: ${message}`);
    if (!ID.test(festival.id ?? "") || festival.id.length > 60 || !festival.id.startsWith(`${country}-`)) fail("id must look like " + `${country}-some-name`);
    if (seen.has(festival.id)) fail("duplicate id");
    seen.add(festival.id);
    if (!festival.title?.trim() || festival.title.length > 100) fail("title is required (at most 100 characters)");
    if (!festival.region?.name || !festival.region?.code) fail("region.name and region.code are required");
    const [west, south, east, north] = bounds;
    if (!(festival.latitude >= south && festival.latitude <= north && festival.longitude >= west && festival.longitude <= east)) fail("coordinates are outside the country");
    if (!CATEGORIES.has(festival.category)) fail("unknown category");
    if (festival.timezone !== undefined && !timezones.includes(festival.timezone)) fail(`timezone must be one of ${timezones.join(", ") || "(none: this country has one time zone)"}`);
    if (!https(festival.officialUrl)) fail("officialUrl must be an https address");
    const months = festival.usualMonths;
    if (!Array.isArray(months) || months.length !== 2 || !months.every((month) => Number.isInteger(month) && month >= 1 && month <= 12)) fail("usualMonths must be [from, to] months");
    for (const edition of festival.editions ?? []) {
      if (!DAY.test(edition.start ?? "") || !DAY.test(edition.end ?? "") || edition.end < edition.start) fail(`edition ${edition.start}..${edition.end} has bad dates`);
      if (!https(edition.source)) fail(`edition ${edition.start} needs an https source`);
    }
    if (festival.image && (!COMMONS.test(festival.image.url ?? "") || !festival.image.license || !festival.image.credit)) fail("image needs a Wikimedia Commons upload URL, license and credit");
    if (festival.match && (!Array.isArray(festival.match.sources) || !festival.match.sources.length || !festival.match.title)) fail("match needs sources and a title pattern");
    if (festival.match) try { new RegExp(festival.match.title, "iu"); } catch { fail("match.title is not a valid pattern"); }
  }
  return problems;
}

const pad = (value) => String(value).padStart(2, "0");
const lastDay = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/**
 * The edition to show on `today` (YYYY-MM-DD in the country): the first announced edition
 * that has not ended, else the usual months of the next year whose window has not ended
 * (approximate). usualMonths [12, 1] wraps into the next year.
 */
export function nextEdition(festival, today) {
  const announced = [...(festival.editions ?? [])].sort((a, b) => a.start.localeCompare(b.start)).find((edition) => edition.end >= today);
  if (announced) return { start: announced.start, end: announced.end, approximate: false, source: announced.source };
  const [from, to] = festival.usualMonths;
  const year = Number(today.slice(0, 4));
  for (const startYear of [year - 1, year, year + 1]) {
    const endYear = to < from ? startYear + 1 : startYear;
    const start = `${startYear}-${pad(from)}-01`;
    const end = `${endYear}-${pad(to)}-${pad(lastDay(endYear, to))}`;
    if (end >= today) {
      // An announced edition already covers this window: the next window is the one to show.
      if ((festival.editions ?? []).some((edition) => edition.start <= end && edition.end >= start)) continue;
      return { start, end, approximate: true, source: null };
    }
  }
  return null;
}

export function uuidFor(id) {
  const hash = createHash("sha256").update(`${SOURCE}:${id}`).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

/** The festival's own events row for one edition (used when no imported event stands in for it). */
export function eventRow(festival, edition, { country, timezone, syncedAt }) {
  return {
    id: uuidFor(festival.id),
    author_id: null,
    slug: festival.id,
    title: festival.title.trim(),
    description: (festival.description ?? "").trim(),
    region: festival.region.name,
    region_code: festival.region.code,
    // No district: the database computes it from the address (a generated column).
    venue: festival.venue ?? "",
    address: festival.address ?? "",
    latitude: festival.latitude,
    longitude: festival.longitude,
    start_date: edition.start,
    end_date: edition.end,
    // A country that spans time zones (us) gives each festival its own.
    timezone: festival.timezone ?? timezone,
    official_url: festival.officialUrl,
    publication_status: "published",
    event_status: "scheduled",
    source_name: SOURCE,
    source_id: festival.id,
    source_url: edition.source ?? festival.officialUrl,
    source_provider: PROVIDER,
    source_synced_at: syncedAt,
    source_image_url: festival.image?.url ?? null,
    source_image_license: festival.image?.license ?? null,
    source_image_credit: festival.image?.credit ?? null,
    country_code: country,
    category: festival.category,
    tags: [],
    major_festival: festival.id,
    date_approximate: edition.approximate,
  };
}

const matches = (festival, row) => !!festival.match && festival.match.sources.includes(row.source_name) && new RegExp(festival.match.title, "iu").test(row.title) && !!row.start_date && !!row.end_date;

/**
 * The festival with the dates of its imported events added as editions (source null), so an
 * edition that only an importer knew about still counts once it ends: the usual-months window
 * it fell in is then skipped instead of coming back as "dates not announced".
 */
export function withImportedEditions(festival, candidates) {
  const seen = candidates.filter((row) => matches(festival, row)).map((row) => ({ start: row.start_date, end: row.end_date, source: null }));
  return seen.length ? { ...festival, editions: [...(festival.editions ?? []), ...seen] } : festival;
}

/**
 * Picks the imported event that stands for this festival's edition: same title pattern,
 * not ended on `today`, dates overlapping the edition window (or, for an approximate window,
 * any time in it), the earliest start first; never one in `taken` (already picked by another
 * festival). Returns null when none does.
 */
export function pickImported(festival, edition, candidates, today = "", taken = new Set()) {
  return candidates
    .filter((row) => matches(festival, row) && !taken.has(row.id) && row.end_date >= today && row.start_date <= edition.end && row.end_date >= edition.start)
    .sort((a, b) => a.start_date.localeCompare(b.start_date) || a.id.localeCompare(b.id))[0] ?? null;
}

const daysBefore = (day, days) => new Date(Date.parse(`${day}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

/**
 * Own rows to write, with the dates a member set on the site (events.dates_set_at,
 * 202612190003_festival_date_edits.sql) kept while the list only knows the usual months and
 * the member's dates belong to this edition (they end no earlier than a month before its
 * usual window). Announced dates in the list win; dates for a past edition give way.
 */
export function keepMemberDates(rows, memberDates) {
  const byId = new Map(memberDates.map((row) => [row.id, row]));
  return rows.map((row) => {
    const set = byId.get(row.id);
    if (!row.date_approximate || !set?.start_date || !set.end_date || set.end_date < daysBefore(row.start_date, 31)) return row;
    return { ...row, start_date: set.start_date, end_date: set.end_date, date_approximate: false };
  });
}
