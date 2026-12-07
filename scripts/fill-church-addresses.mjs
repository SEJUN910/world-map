// Looks up an address from the position of churches that have none (OSM gave none) and
// stores it in churches.geo_address (202612070003_church_geo_address.sql). Geoapify reverse
// geocoding, one request per church: the free plan's daily credits are shared with the
// site's address search, so keep --limit well under them (default 1500 a run).
//   node --env-file=.env.local scripts/fill-church-addresses.mjs --sql DIR [--limit N] [--country kr|tw|fr]
//   --sql DIR   write SQL files for the database Management API (reviewed, then applied)
//   --apply     write through the service key instead (SUPABASE_IMPORT_SERVICE_KEY, as the import)
// '' is stored when nothing usable lies within GEO_MAX_METERS, so a church is looked up once.
// Apply one run's SQL files before the next run: until then the same churches are picked again
// (and paid for again). A --sql DIR that already holds files is refused for that reason.
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { geoAddress } from "./church-osm-lib.mjs";

const args = process.argv.slice(2);
const option = (name) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : null; };
const sqlDir = option("--sql");
const apply = args.includes("--apply");
if (!sqlDir === !apply) throw new Error("Use one of --sql DIR or --apply");
const limit = Number(option("--limit") || 1500);
if (!Number.isInteger(limit) || limit < 1 || limit > 2500) throw new Error("--limit must be 1–2500");
const countries = option("--country") ? [option("--country")] : ["kr", "tw", "fr"];
const LANG = { kr: "ko", tw: "zh", fr: "fr" };
for (const country of countries) if (!LANG[country]) throw new Error(`Unknown country ${country}`);

const geoapifyKey = process.env.GEOAPIFY_API_KEY?.trim();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!geoapifyKey || !url || !publicKey) throw new Error("Provide GEOAPIFY_API_KEY, NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const reader = createClient(url, publicKey, options);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function candidates() {
  const found = [];
  for (const country of countries) {
    for (let offset = 0; found.length < limit; offset += 1000) {
      const { data, error } = await reader.from("churches").select("id,latitude,longitude,region,district,verified_at").eq("country_code", country).eq("status", "published")
        .is("address", null).is("geo_address", null).order("id").range(offset, offset + 999);
      if (error) throw new Error(`could not read churches (${error.code})`);
      // The district comes from the import, which skips rows an admin changed: after an approved
      // move it may be another one, so it is not used for those.
      for (const row of data) if (found.length < limit) found.push({ ...row, district: row.verified_at ? null : row.district, country });
      if (data.length < 1000) break;
    }
  }
  return found;
}

/** The address for one church: a string ('' = nothing close), or null when the lookup failed (try again later). */
async function lookUp(church) {
  const query = new URLSearchParams({ lat: String(church.latitude), lon: String(church.longitude), lang: LANG[church.country], format: "json", apiKey: geoapifyKey });
  const response = await fetch(`https://api.geoapify.com/v1/geocode/reverse?${query}`, { signal: AbortSignal.timeout(10_000) });
  if (response.status === 429 || response.status === 401 || response.status === 403) throw new Error(`Geoapify refused (${response.status}); stopping`);
  if (!response.ok) return null;
  const payload = await response.json();
  return geoAddress(payload.results?.[0], church.country, church.region, church.district) ?? "";
}

const literal = (value) => `'${String(value).replace(/'/g, "''")}'`;

async function main() {
  if (sqlDir && (await readdir(sqlDir).catch(() => [])).some((name) => name.startsWith("geo-"))) throw new Error(`${sqlDir} already has SQL files: apply them, then use a new folder`);
  const todo = await candidates();
  console.log(`${todo.length} churches to look up`);
  const done = [];
  let failed = 0, failedInRow = 0;
  try {
    for (const [index, church] of todo.entries()) {
      const started = Date.now();
      const address = await lookUp(church).catch((error) => { if (/refused/.test(error.message)) throw error; return null; });
      if (address === null) { failed++; failedInRow++; } else { done.push({ id: church.id, address }); failedInRow = 0; }
      if (failedInRow >= 20) throw new Error("20 lookups failed in a row (Geoapify down or out of credits?); stopping");
      if ((index + 1) % 100 === 0) console.log(`  ${index + 1}/${todo.length} (${done.filter((row) => row.address).length} found)`);
      await sleep(Math.max(0, 260 - (Date.now() - started))); // under 4 a second
    }
  } catch (error) {
    console.error(error.message); // keep what was found so far
  }
  const found = done.filter((row) => row.address).length;
  console.log(`looked up ${done.length}: ${found} addresses, ${done.length - found} with nothing within reach, ${failed} failed (left for later)`);
  if (!done.length) return;
  if (sqlDir) {
    await mkdir(sqlDir, { recursive: true });
    for (let offset = 0, file = 0; offset < done.length; offset += 500, file++) {
      const values = done.slice(offset, offset + 500).map((row) => `(${literal(row.id)}, ${literal(row.address)})`).join(",\n");
      // Only churches still without any address: an approval or the import may have given one since.
      await writeFile(`${sqlDir}/geo-${String(file).padStart(2, "0")}.sql`, `update public.churches as c set geo_address = v.address
from (values\n${values}\n) as v(id, address)
where c.id = v.id::uuid and c.address is null and c.geo_address is null;\n`, "utf8");
    }
    console.log(`wrote SQL to ${sqlDir}`);
    return;
  }
  const service = process.env.SUPABASE_IMPORT_SERVICE_KEY, ref = process.env.SUPABASE_IMPORT_PROJECT_REF;
  if (!service || !ref || new URL(url).hostname !== `${ref}.supabase.co`) throw new Error("Provide SUPABASE_IMPORT_SERVICE_KEY and matching SUPABASE_IMPORT_PROJECT_REF");
  const writer = createClient(url, service, options);
  for (const row of done) {
    const { error } = await writer.from("churches").update({ geo_address: row.address }).eq("id", row.id).is("address", null).is("geo_address", null);
    if (error) throw new Error(`could not save (${error.code})`);
  }
  console.log("saved");
}

main().catch((error) => { console.error(`Stopped: ${error.message}`); process.exitCode = 1; });
