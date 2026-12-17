// Imports Protestant churches from OpenStreetMap (ODbL; © OpenStreetMap contributors) into
// public.churches for LukeMap Church. Dry run by default.
//   --country kr,jp      one or more countries, comma-separated (default: all in church-osm-lib.mjs)
//   --apply              write through the service key (GitHub Actions weekly sync)
//   --sql DIR            write reviewed SQL files for the database Management API
// Rows a member request or an admin changed (verified) are never overwritten or hidden.
import { mkdir, writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { CHURCH_COUNTRIES, churchRows, churchSql, overpassQuery } from "./church-osm-lib.mjs";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const option = (name) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : null; };
const sqlDir = option("--sql");
if (apply && sqlDir) throw new Error("Use either --apply or --sql");
const only = option("--country");
const countries = only ? only.split(",").map((code) => code.trim()).filter(Boolean) : Object.keys(CHURCH_COUNTRIES);
for (const country of countries) if (!CHURCH_COUNTRIES[country]) throw new Error(`Unknown country ${country}`);

// Fewer rows than this means Overpass or the filter broke; nothing is written for that country.
const MIN_ROWS = { kr: 1000, tw: 50, fr: 50, jp: 50, ph: 50, nl: 50, ch: 50 };
// Nor when a country would lose more than a quarter of its published import rows at once.
const MIN_KEPT_SHARE = 0.75;
const ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function overpass(country) {
  const body = `data=${encodeURIComponent(overpassQuery(country))}`;
  let last = "";
  for (let attempt = 0; attempt < 6; attempt++) {
    const endpoint = ENDPOINTS[attempt % ENDPOINTS.length];
    try {
      const response = await fetch(endpoint, { method: "POST", body, headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "lukemap-church-import/1.0" }, signal: AbortSignal.timeout(660_000) });
      const text = await response.text();
      if (response.ok && text.startsWith("{")) {
        const payload = JSON.parse(text);
        if (payload.remark && /error|timed out|runtime/i.test(payload.remark)) throw new Error(payload.remark.slice(0, 120));
        return payload.elements || [];
      }
      last = `${response.status} ${text.slice(0, 80).replace(/\s+/g, " ")}`;
    } catch (error) { last = error.message; }
    console.log(`  ${country}: ${endpoint} failed (${last}); retrying`);
    await sleep(15_000 * (attempt + 1));
  }
  throw new Error(`Overpass failed for ${country}: ${last}`);
}

async function main() {
  let client = null, publicClient = null;
  if (apply) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const service = process.env.SUPABASE_IMPORT_SERVICE_KEY;
    const ref = process.env.SUPABASE_IMPORT_PROJECT_REF;
    const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !service || !ref || !publicKey || new URL(url).hostname !== `${ref}.supabase.co`) throw new Error("Provide SUPABASE_IMPORT_SERVICE_KEY and matching SUPABASE_IMPORT_PROJECT_REF");
    const options = { auth: { persistSession: false, autoRefreshToken: false } };
    client = createClient(url, service, options);
    publicClient = createClient(url, publicKey, options);
  }
  // Overpass servers are often briefly at capacity: countries that failed get one more go after a pause.
  let failures = await importAll(countries, client, publicClient);
  if (failures.length) {
    console.log(`Retrying ${failures.join(", ")} in 5 minutes`);
    await sleep(300_000);
    failures = await importAll(failures, client, publicClient);
  }
  if (failures.length) { console.error(`Failed after a retry: ${failures.join(", ")}`); process.exitCode = 1; }
}

async function importAll(list, client, publicClient) {
  const failures = [];
  for (const country of list) {
    try { await importCountry(country, client, publicClient); } catch (error) {
      failures.push(country);
      console.error(`${country}: import stopped: ${error.message}`);
    }
  }
  return failures;
}

async function importCountry(country, client, publicClient) {
  const rows = churchRows(await overpass(country), country);
  const byFamily = {}, byRegion = {};
  for (const row of rows) { byFamily[row.denomination ?? "-"] = (byFamily[row.denomination ?? "-"] || 0) + 1; byRegion[row.region ?? "-"] = (byRegion[row.region ?? "-"] || 0) + 1; }
  console.log(`${country}: ${rows.length} churches`, JSON.stringify(byFamily));
  console.log(`  regions: ${JSON.stringify(byRegion)}`);
  if (rows.length < MIN_ROWS[country]) throw new Error(`only ${rows.length} rows; refusing to write`);
  if (sqlDir) {
    await mkdir(sqlDir, { recursive: true });
    const statements = churchSql(rows, country);
    for (const [index, statement] of statements.entries()) await writeFile(`${sqlDir}/${country}-${String(index).padStart(2, "0")}.sql`, statement, "utf8");
    console.log(`  wrote ${statements.length} SQL files to ${sqlDir}`);
    return;
  }
  if (!apply) { console.log("  dry run only; add --apply to write"); return; }
  await write(client, publicClient, country, rows);
}

async function write(client, publicClient, country, rows) {
  const existing = new Map();
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client.from("churches").select("id,source_id,status,verified_at,latitude,longitude,district").eq("source", "osm").eq("country_code", country).order("id").range(offset, offset + 999);
    if (error) throw new Error(`could not read existing rows (${error.code})`);
    for (const row of data) existing.set(row.source_id, row);
    if (data.length < 1000) break;
  }
  const published = [...existing.values()].filter((row) => row.status === "published" && !row.verified_at).length;
  if (published && rows.length < published * MIN_KEPT_SHARE) throw new Error(`only ${rows.length} rows for ${published} published; refusing to write`);
  const now = new Date().toISOString();
  const inserts = rows.filter((row) => !existing.has(row.source_id));
  const updates = rows.filter((row) => existing.has(row.source_id) && !existing.get(row.source_id).verified_at);
  for (let offset = 0; offset < inserts.length; offset += 500) {
    const { error } = await client.from("churches").insert(inserts.slice(offset, offset + 500));
    if (error) throw new Error(`could not insert (${error.code})`);
  }
  // Batches of 150: the re-read sends the ids in the URL (about 16 KB at most).
  for (let offset = 0; offset < updates.length; offset += 150) {
    // Upsert keeps each row's id; verified rows were left out above.
    // An admin may verify a row between the read above and this write: re-read and skip those.
    const slice = updates.slice(offset, offset + 150);
    const { data: fresh, error: readError } = await client.from("churches").select("id").in("id", slice.map((row) => existing.get(row.source_id).id)).is("verified_at", null);
    if (readError) throw new Error(`could not re-read rows (${readError.code})`);
    const open = new Set(fresh.map((row) => row.id));
    const batch = slice.filter((row) => open.has(existing.get(row.source_id).id)).map((row) => ({ ...row, id: existing.get(row.source_id).id, status: "published", updated_at: now }));
    if (!batch.length) continue;
    // A church that moved more than about 50 m, or whose 시·군·구 changed, gets its looked-up address (geo_address) again.
    // Cleared before the new position is written, so a failed run cannot hide the move.
    const moved = batch.filter((row) => {
      const before = existing.get(row.source_id);
      return Math.abs(before.latitude - row.latitude) > 0.0005 || Math.abs(before.longitude - row.longitude) > 0.0005
        || (before.district !== null && before.district !== row.district);
    }).map((row) => row.id);
    if (moved.length) {
      const { error: resetError } = await client.from("churches").update({ geo_address: null }).in("id", moved).is("verified_at", null);
      if (resetError) throw new Error(`could not reset moved addresses (${resetError.code})`);
    }
    const { error } = await client.from("churches").upsert(batch, { onConflict: "id" });
    if (error) throw new Error(`could not refresh (${error.code})`);
  }
  const current = new Set(rows.map((row) => row.source_id));
  const gone = [...existing.values()].filter((row) => !current.has(row.source_id) && !row.verified_at && row.status === "published").map((row) => row.id);
  for (let offset = 0; offset < gone.length; offset += 200) {
    const { error } = await client.from("churches").update({ status: "hidden", updated_at: now }).in("id", gone.slice(offset, offset + 200)).is("verified_at", null).eq("status", "published");
    if (error) throw new Error(`could not hide removed rows (${error.code})`);
  }
  // Public RLS must expose what was just written.
  const sample = rows.slice(0, 100).map((row) => row.source_id).filter((id) => !existing.get(id)?.verified_at);
  const { data, error } = await publicClient.from("churches").select("source_id").eq("source", "osm").eq("status", "published").in("source_id", sample);
  if (error || data.length !== sample.length) throw new Error("public verification failed");
  console.log(`  ${country}: inserted ${inserts.length}, refreshed ${updates.length}, hidden ${gone.length}`);
}

main().catch((error) => { console.error(`Import stopped: ${error.message}`); process.exitCode = 1; });
