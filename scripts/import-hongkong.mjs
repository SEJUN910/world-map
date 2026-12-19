// Imports current Hong Kong cultural programmes from the LCSD open data on DATA.GOV.HK
// (free for any use with attribution, no key, refreshed daily). Dry run by default.
//   --apply       write through the service key (GitHub Actions weekly sync)
//   --from DIR    read events.xml, eventDates.xml and venues.xml from a folder (testing)
// Titles are stored in English (the feed carries English and Traditional Chinese); the
// Chinese title leads the description. The feed has no images: rows have no poster.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { BOUNDS, classify, cleanTitle, districtAt, FEED, field, fields, inBounds, programmeDates, PROVIDER, records, SOURCE, SOURCE_URL, venuePoint } from "./hongkong-lcsd-lib.mjs";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const fromIndex = args.indexOf("--from");
const from = fromIndex >= 0 ? args[fromIndex + 1] : null;
if (fromIndex >= 0 && !from) throw new Error("--from needs a folder");
if (apply && from) throw new Error("Use either --apply or --from");

const syncedAt = new Date().toISOString();
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Hong_Kong", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
// Fewer usable events than this means the source or the filter broke; nothing is written.
const MIN_EVENTS = 50;
// A run that would keep less than this share of the published events writes nothing.
const MIN_KEPT_SHARE = 0.7;

const { districts } = JSON.parse(await readFile(new URL("../data/hongkong-districts.json", import.meta.url), "utf8"));
const chars = (value) => Array.from(value);
const cut = (value, max) => chars(value).length <= max ? value : `${chars(value).slice(0, max - 1).join("").trimEnd()}…`;
const slug = (value) => value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 80) || "event";
const website = (value) => /^https?:\/\/\S+$/i.test(value) && value.length <= 1000 ? value : "";
const uuidFor = (id) => {
  const hash = createHash("sha256").update(`${SOURCE}:${id}`).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
};

async function load(name) {
  if (from) return readFile(path.join(from, name), "utf8");
  // The LCSD server is sometimes slow; a few tries before giving up.
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${FEED}${name}`, { signal: AbortSignal.timeout(120000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.text();
    } catch (error) {
      if (attempt >= 4) throw new Error(`LCSD ${name} unreachable (${error.message})`);
      console.log(`  ${name}: ${error.message}; retrying`);
      await new Promise((resolve) => setTimeout(resolve, 10000 * attempt));
    }
  }
}

const skipped = new Map();
const skip = (reason) => { skipped.set(reason, (skipped.get(reason) || 0) + 1); return null; };

function toRow(event, dates, venues) {
  if (!/^[0-9]{1,20}$/.test(event.id)) return skip("invalid source ID");
  const kind = classify(field(event.body, "cat1"), field(event.body, "cat2"));
  if (!kind.keep) return skip(kind.reason);
  const english = cleanTitle(field(event.body, "titlee")), chinese = cleanTitle(field(event.body, "titlec"));
  const title = cut(english || chinese, 100);
  if (!title) return skip("missing title");
  const span = programmeDates(dates.get(event.id) ?? []);
  if (!span) return skip("missing dates");
  if (span.endDate < today) return skip("ended");
  const venue = venues.get(field(event.body, "venueid"));
  if (!venue) return skip("unknown venue");
  if (/^Venues in /i.test(venue.name)) return skip("several venues");
  const point = venuePoint(venue.name, venue.latitude, venue.longitude);
  if (!point || !inBounds(point)) return skip("venue without coordinates");
  const district = districtAt(point, districts);
  if (!district) return skip("no district");
  const price = field(event.body, "pricee");
  const presenter = field(event.body, "presenterorge");
  const description = chars([
    chinese && chinese !== title ? chinese : "",
    field(event.body, "desce"),
    field(event.body, "predateE") && `Dates: ${field(event.body, "predateE")}`,
    price && `Price: ${price}`,
    presenter,
  ].filter(Boolean).join("\n\n")).slice(0, 3000).join("");
  const official = website(field(event.body, "urle")) || website(field(event.body, "urlc")) || website(field(event.body, "tagenturle"));
  return {
    id: uuidFor(event.id), author_id: null, country_code: "hk", timezone: "Asia/Hong_Kong",
    source_name: SOURCE, source_id: event.id, source_url: SOURCE_URL, source_provider: PROVIDER,
    source_reference_date: today, source_synced_at: syncedAt,
    category: kind.category, tags: kind.tags,
    title, slug: slug(title), description,
    region: district.name, region_code: district.code,
    venue: cut(venue.name, 120), address: cut(`${venue.name}, ${district.name}, Hong Kong`, 200),
    latitude: point[0], longitude: point[1], start_date: span.startDate, end_date: span.endDate,
    official_url: official, event_status: "scheduled", publication_status: "published",
    // For the event's structured data (organizer, offers).
    organizer: presenter ? cut(presenter.replace(/\s+/g, " ").trim(), 200) : null,
    price_info: price ? cut(price.replace(/\s+/g, " ").trim(), 500) : null,
  };
}

async function readExisting(client) {
  const existing = new Map();
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client.from("events").select("id,source_id,publication_status,end_date").eq("source_name", SOURCE).range(offset, offset + 999);
    if (error) throw new Error(`Could not read existing imports (${error.code})`);
    for (const row of data) existing.set(row.source_id, row);
    if (data.length < 1000) break;
  }
  return existing;
}

async function main() {
  let client = null, publicClient = null, existing = new Map();
  if (apply) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const service = process.env.SUPABASE_IMPORT_SERVICE_KEY;
    const ref = process.env.SUPABASE_IMPORT_PROJECT_REF;
    const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !service || !ref || !publicKey || new URL(url).hostname !== `${ref}.supabase.co`) throw new Error("Provide SUPABASE_IMPORT_SERVICE_KEY and matching SUPABASE_IMPORT_PROJECT_REF");
    const options = { auth: { persistSession: false, autoRefreshToken: false } };
    client = createClient(url, service, options);
    publicClient = createClient(url, publicKey, options);
    existing = await readExisting(client);
  }
  const [eventsXml, datesXml, venuesXml] = [await load("events.xml"), await load("eventDates.xml"), await load("venues.xml")];
  const events = records(eventsXml, "event");
  // One programme's dates could come in more than one record: merge them.
  const dates = new Map();
  for (const record of records(datesXml, "event")) dates.set(record.id, [...(dates.get(record.id) ?? []), ...fields(record.body, "indate")]);
  const venues = new Map(records(venuesXml, "venue").map((record) => [record.id, { name: field(record.body, "venuee") || field(record.body, "venuec"), latitude: field(record.body, "latitude"), longitude: field(record.body, "longitude") }]));
  if (!events.length || !venues.size) throw new Error("Unexpected LCSD response (no events or venues)");
  const rows = [...new Map(events.map((event) => [event.id, event])).values()].map((event) => toRow(event, dates, venues)).filter(Boolean);
  rows.sort((a, b) => a.source_id.localeCompare(b.source_id));
  console.log(`Hong Kong LCSD records: ${events.length}; usable ${rows.length}; Hong Kong date ${today}`);
  if (skipped.size) console.log("Excluded:", Object.fromEntries(skipped));
  const count = (key) => rows.reduce((all, row) => ({ ...all, [row[key]]: (all[row[key]] || 0) + 1 }), {});
  console.log("By district:", count("region"));
  console.log("By category:", count("category"));
  if (rows.some((row) => !inBounds([row.latitude, row.longitude]))) throw new Error(`A row is outside ${BOUNDS.join(",")}`);
  if (rows.length < MIN_EVENTS) throw new Error(`Only ${rows.length} usable events; refusing to write`);
  if (!apply) { console.log("Dry run only; add --apply to write."); return; }

  const active = [...existing.values()].filter((row) => row.publication_status === "published" && row.end_date >= today).length;
  if (active && rows.length < active * MIN_KEPT_SHARE) throw new Error(`Only ${rows.length} usable events for ${active} published; refusing to write`);
  const inserts = rows.filter((row) => !existing.has(row.source_id));
  const updates = rows.filter((row) => existing.has(row.source_id));
  for (let offset = 0; offset < inserts.length; offset += 200) {
    const { error } = await client.from("events").insert(inserts.slice(offset, offset + 200));
    if (error) throw new Error(`Could not insert Hong Kong records (${error.code} ${error.message})`);
  }
  for (const row of updates) {
    // Keep each row's id and moderation state; refresh the content. Rows this sync retired
    // earlier ("hidden") come back; admin deletions ("deleted") stay.
    const { id, source_name, source_id, publication_status, ...fields } = row;
    const previous = existing.get(source_id);
    if (previous.publication_status === "hidden") fields.publication_status = "published";
    const { error } = await client.from("events").update(fields).eq("id", previous.id).eq("source_name", SOURCE);
    if (error) throw new Error(`Could not refresh Hong Kong record (${error.code})`);
  }
  // Public RLS must expose every new or already-public record.
  const expected = rows.filter((row) => !existing.has(row.source_id) || ["published", "hidden"].includes(existing.get(row.source_id).publication_status));
  for (let offset = 0; offset < expected.length; offset += 100) {
    const ids = expected.slice(offset, offset + 100).map((row) => row.source_id);
    const { data, error } = await publicClient.from("events").select("source_id").eq("source_name", SOURCE).eq("publication_status", "published").in("source_id", ids);
    if (error || data.length !== ids.length) throw new Error("Public verification failed");
  }
  // Upcoming programmes that left the feed are hidden, not deleted, so saves keep their rows
  // and a returning programme is published again.
  const current = new Set(rows.map((row) => row.source_id));
  const gone = [...existing.values()].filter((row) => !current.has(row.source_id) && row.publication_status === "published" && row.end_date >= today).map((row) => row.id);
  for (let offset = 0; offset < gone.length; offset += 100) {
    const { error } = await client.from("events").update({ publication_status: "hidden" }).in("id", gone.slice(offset, offset + 100)).eq("source_name", SOURCE);
    if (error) throw new Error(`Could not retire removed Hong Kong records (${error.code})`);
  }
  console.log(`Hong Kong: inserted ${inserts.length}, refreshed ${updates.length}, retired ${gone.length}; verified ${expected.length} public events.`);
}
main().catch((error) => { console.error(`Import stopped: ${error.message}`); process.exitCode = 1; });
