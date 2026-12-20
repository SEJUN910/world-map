// Applies the hand-kept major festival lists (data/major-festivals/<country>.json,
// .omc/plans/major-festivals.md) to the events table. Dry run by default.
//   --apply              write through the service key (GitHub Actions, after the weekly syncs)
//   --country kr,tw      only these lists
// For each festival and its next edition:
//   - an imported event of the same festival (match.sources + match.title, overlapping dates)
//     gets major_festival = id, and the festival's own row is hidden;
//   - otherwise the festival's own row (source_name major_festival) is written, with the
//     announced dates or, until they are announced, its usual months (date_approximate).
// Other importers never write major_festival, so the mark survives their weekly runs.
import { readFile, readdir } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { eventRow, keepMemberDates, listProblems, nextEdition, pickImported, SOURCE, withImportedEditions } from "./major-festivals-lib.mjs";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const COUNTRIES = {
  kr: { timezone: "Asia/Seoul", bounds: [124, 33, 132, 39] },
  tw: { timezone: "Asia/Taipei", bounds: [118, 21.8, 123, 26.5] },
  fr: { timezone: "Europe/Paris", bounds: [-5.5, 41.3, 9.8, 51.2] },
  hk: { timezone: "Asia/Hong_Kong", bounds: [113.8, 22.1, 114.5, 22.6] },
  th: { timezone: "Asia/Bangkok", bounds: [97.3, 5.6, 105.7, 20.5] },
  ph: { timezone: "Asia/Manila", bounds: [116.9, 4.5, 126.7, 21.2] },
  // Several time zones: each festival names its own (festival.timezone); Eastern is the default.
  us: { timezone: "America/New_York", bounds: [-125, 24.4, -66.9, 49.5], timezones: ["America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles"] },
  jp: { timezone: "Asia/Tokyo", bounds: [122.9, 24.0, 146.0, 45.6] },
  vn: { timezone: "Asia/Ho_Chi_Minh", bounds: [102.1, 8.4, 109.5, 23.4] },
  de: { timezone: "Europe/Berlin", bounds: [5.8, 47.2, 15.1, 55.1] },
  gb: { timezone: "Europe/London", bounds: [-8.7, 49.8, 1.8, 60.9] },
  sg: { timezone: "Asia/Singapore", bounds: [103.6, 1.15, 104.1, 1.48] },
};
const only = args.includes("--country") ? (args[args.indexOf("--country") + 1] ?? "").split(",").map((code) => code.trim()).filter(Boolean) : null;
if (only && (!only.length || only.some((code) => !COUNTRIES[code]))) throw new Error(`--country takes a list of ${Object.keys(COUNTRIES).join(", ")}`);
const syncedAt = new Date().toISOString();
const yearAgo = (day) => { const date = new Date(`${day}T00:00:00Z`); date.setUTCFullYear(date.getUTCFullYear() - 1); return date.toISOString().slice(0, 10); };
const todayIn = (timezone) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

async function loadLists() {
  const dir = new URL("../data/major-festivals/", import.meta.url);
  const files = (await readdir(dir)).filter((name) => /^[a-z]{2}\.json$/.test(name));
  const lists = [];
  for (const file of files) {
    const country = file.slice(0, 2);
    if (only && !only.includes(country)) continue;
    if (!COUNTRIES[country]) throw new Error(`${file}: country ${country} is not supported here yet`);
    const list = JSON.parse(await readFile(new URL(file, dir), "utf8"));
    const problems = listProblems(list, country, COUNTRIES[country].bounds, COUNTRIES[country].timezones);
    if (problems.length) throw new Error(`${file}:\n  ${problems.join("\n  ")}`);
    lists.push(list);
  }
  return lists;
}

async function main() {
  const lists = await loadLists();
  let client = null;
  if (apply) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const service = process.env.SUPABASE_IMPORT_SERVICE_KEY;
    const ref = process.env.SUPABASE_IMPORT_PROJECT_REF;
    if (!url || !service || !ref || new URL(url).hostname !== `${ref}.supabase.co`) throw new Error("Provide SUPABASE_IMPORT_SERVICE_KEY and matching SUPABASE_IMPORT_PROJECT_REF");
    client = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  // One country failing does not stop the others; the run still ends as failed.
  for (const list of lists) {
    try { await applyList(client, list); } catch (error) { console.error(`Import stopped for ${list.country}: ${error.message}`); process.exitCode = 1; }
  }
}

async function applyList(client, list) {
  const country = list.country;
  const { timezone } = COUNTRIES[country];
  const today = todayIn(timezone);
  const sources = [...new Set(list.festivals.flatMap((festival) => festival.match?.sources ?? []))];
  // Imported events that could stand for a festival, and every row already marked.
  let candidates = [], marked = [];
  if (client) {
    if (sources.length) {
      for (let offset = 0; ; offset += 1000) {
        // Back a year too: an edition that only an importer knew about must count after it ends.
        const { data, error } = await client.from("events").select("id,title,source_name,start_date,end_date").eq("country_code", country).in("source_name", sources).eq("publication_status", "published").gte("end_date", yearAgo(today)).order("id").range(offset, offset + 999);
        if (error) throw new Error(`${country}: could not read imported events (${error.code})`);
        candidates.push(...data);
        if (data.length < 1000) break;
      }
    }
    const { data, error } = await client.from("events").select("id,major_festival,source_name,publication_status").eq("country_code", country).not("major_festival", "is", null);
    if (error) throw new Error(`${country}: could not read marked events (${error.code})`);
    marked = data;
  }
  const own = [], linked = [], gone = [];
  let approximate = 0;
  const taken = new Set();
  for (const listed of list.festivals) {
    const festival = withImportedEditions(listed, candidates);
    const edition = nextEdition(festival, today);
    if (!edition) { gone.push(festival.id); continue; }
    if (edition.approximate) approximate++;
    const imported = pickImported(festival, edition, candidates, today, taken);
    if (imported) { taken.add(imported.id); linked.push({ festival, imported }); }
    else own.push(eventRow(festival, edition, { country, timezone, syncedAt }));
    const when = edition.approximate ? `usual ${edition.start.slice(0, 7)}..${edition.end.slice(0, 7)}` : `${edition.start}..${edition.end}`;
    console.log(`  ${festival.id}: ${imported ? `imported ${imported.source_name} "${imported.title}"` : "own row"}, ${when}`);
  }
  console.log(`${country}: ${list.festivals.length} festivals; ${linked.length} matched imported events, ${own.length} own rows (${approximate} with usual months only)${gone.length ? `; no edition: ${gone.join(", ")}` : ""}`);
  if (!client) { console.log("  dry run only; add --apply to write (matching needs the database, so a dry run lists every festival as its own row)"); return; }

  const keep = new Map(linked.map(({ festival, imported }) => [imported.id, festival.id]));
  // New marks first, then the ones that no longer apply (imported events that stopped
  // matching), so a failure in between never leaves an edition unmarked and unshown.
  for (const { festival, imported } of linked) {
    const { error } = await client.from("events").update({ major_festival: festival.id }).eq("id", imported.id).eq("source_name", imported.source_name);
    if (error) throw new Error(`${country}: could not mark ${festival.id} (${error.code})`);
  }
  const unmark = marked.filter((row) => row.source_name !== SOURCE && !keep.has(row.id)).map((row) => row.id);
  for (let offset = 0; offset < unmark.length; offset += 100) {
    const { error } = await client.from("events").update({ major_festival: null }).in("id", unmark.slice(offset, offset + 100)).neq("source_name", SOURCE);
    if (error) throw new Error(`${country}: could not clear old marks (${error.code})`);
  }
  // An own row the admin deleted stays deleted.
  const { data: deleted, error: deletedError } = await client.from("events").select("id").eq("source_name", SOURCE).eq("country_code", country).eq("publication_status", "deleted");
  if (deletedError) throw new Error(`${country}: could not read deleted rows (${deletedError.code})`);
  const deletedIds = new Set(deleted.map((row) => row.id));
  // Dates members set on the site stay for this edition (keepMemberDates). Before that column
  // exists (202612190003_festival_date_edits.sql not applied yet) there are none to keep.
  const { data: memberDates, error: memberError } = await client.from("events").select("id,start_date,end_date").eq("source_name", SOURCE).eq("country_code", country).not("dates_set_at", "is", null);
  if (memberError && memberError.code !== "42703") throw new Error(`${country}: could not read member dates (${memberError.code})`);
  const ownRows = own.filter((row) => !deletedIds.has(row.id));
  const write = keepMemberDates(ownRows, memberDates ?? []);
  const kept = write.filter((row, index) => row !== ownRows[index]).length;
  if (kept) console.log(`  kept member-set dates for ${kept} festival(s)`);
  if (write.length) {
    const { error } = await client.from("events").upsert(write, { onConflict: "id" });
    if (error) throw new Error(`${country}: could not write own rows (${error.code} ${error.message})`);
  }
  // A festival's own row stays out of sight while an imported event stands for it, once it
  // has no edition, or once the festival is taken off the list (or renamed).
  const listed = new Set(list.festivals.map((festival) => festival.id));
  const dropped = marked.filter((row) => row.source_name === SOURCE && row.publication_status === "published" && !listed.has(row.major_festival)).map((row) => row.major_festival);
  const hide = [...linked.map(({ festival }) => festival.id), ...gone, ...dropped];
  if (hide.length) {
    const { error } = await client.from("events").update({ publication_status: "hidden" }).eq("source_name", SOURCE).eq("country_code", country).in("source_id", hide).eq("publication_status", "published");
    if (error) throw new Error(`${country}: could not hide replaced rows (${error.code})`);
  }
  console.log(`  applied: marked ${linked.length}, cleared ${unmark.length}, wrote ${write.length} (kept ${own.length - write.length} deleted), hid replaced/ended/dropped ${hide.length}`);
}

main().catch((error) => { console.error(`Import stopped: ${error.message}`); process.exitCode = 1; });
