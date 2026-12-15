// OpenStreetMap churches → rows for public.churches (LukeMap Church). Protestant only: the
// denomination tag decides when present; untagged places are kept unless the name says
// Catholic, Orthodox or another tradition. Unit-tested in scripts/church-osm.test.mjs.

export const CHURCH_COUNTRIES = {
  // Korea also asks for 시·군·구 (admin_level 6) and the 일반구 inside some cities (7).
  kr: { iso: "KR", districts: true },
  tw: { iso: "TW" },
  // France has tens of thousands of (mostly Catholic) churches: only tagged Protestant ones are asked for.
  fr: { iso: "FR", denominationsOnly: true },
  // Dots on the /church globe only (no church map, no requests): tagged Protestant places, no regions, no address.
  jp: { iso: "JP", denominationsOnly: true, dots: true },
  ph: { iso: "PH", denominationsOnly: true, dots: true },
  nl: { iso: "NL", denominationsOnly: true, dots: true },
  ch: { iso: "CH", denominationsOnly: true, dots: true },
  gb: { iso: "GB", denominationsOnly: true, dots: true },
};

// OSM denomination values that are Protestant, mapped to the site's list (null: Protestant, no family).
const PROTESTANT = {
  protestant: null, christian: null, nondenominational: null, evangelical: "evangelical", "evangelical_free": "evangelical",
  presbyterian: "presbyterian", reformed: "reformed", calvinist: "reformed", uniting: "reformed", united: "reformed",
  methodist: "methodist", wesleyan: "methodist", "free_methodist": "methodist",
  baptist: "baptist", southern_baptist: "baptist",
  holiness: "holiness", nazarene: "holiness", salvation_army: "holiness",
  pentecostal: "pentecostal", assemblies_of_god: "pentecostal", full_gospel: "pentecostal", foursquare: "pentecostal", apostolic: "pentecostal", charismatic: "pentecostal",
  anglican: "anglican", episcopal: "anglican", church_of_england: "anglican",
  lutheran: "lutheran",
  mennonite: "other", brethren: "other", church_of_christ: "other", quaker: "other", congregational: "other", moravian: "other",
};
const OTHER_TRADITIONS = new Set([
  "catholic", "roman_catholic", "greek_catholic", "old_catholic", "orthodox", "russian_orthodox", "greek_orthodox", "armenian_apostolic", "coptic_orthodox",
  "jehovahs_witness", "latter_day_saints", "mormon", "unification", "new_apostolic", "christian_science", "seventh_day_adventist", "adventist", "iglesia_ni_cristo",
]);
// Names that give another tradition (or another religion) away even when the tag says Protestant.
// Korean: also the groups the main Korean denominations have declared heretical (하나님의교회
// 세계복음선교협회, 신천지, 구원파 기쁜소식선교회/대한예수교침례회/기독교복음침례회, 통일교, 천부교)
// and the Adventists' 삼육 institutions. Taiwan: 召會/基督徒聚會所 (the Local Church; 神召會 is the
// Assemblies of God and stays) and 真耶穌教會, which Korean denominations treat the same way.
const STRONG_OTHER = /(?<!神)召會|基督徒聚會所|真耶穌|천주교|정교회|왕국회관|여호와의\s*증인|후기\s*성도|몰몬|안식일|삼육|세계복음선교|안상홍|신천지|기쁜소식|대한예수교\s*침례회|기독교복음침례회|통일교|가정연합|천부교|天主|聖心|沙勿|高隆邦|東正教|耶和華見證人|後期聖徒|末世聖徒|摩門|安息日|宮(?=\s|$)|カトリック|ロシア正教|ハリストス|エホバの証人|モルモン|末日聖徒|統一教会|家庭連合|katholi|katolic|cattolic|iglesia\s+ni\s+[ck]risto|ang\s+dating\s+daan|jehovah|mormon|catholi|orthodox|kingdom\s*hall|latter[- ]day|n[ée]o[- ]?apostoli/i;
// And on untagged places, the names Catholic churches usually have.
const OTHER_NAMES = new RegExp(`${STRONG_OTHER.source}|성당|공소|수도원|수녀원|聖母|聖保祿|聖若瑟|聖方濟|修道院|cathédrale|cathedral|basilique|basilica|chapelle notre|notre[- ]dame|abbaye|monastère|paroisse`, "i");
// Family hints in names, for untagged places.
const NAME_FAMILIES = [
  [/장로교|長老/, "presbyterian"], [/감리교|衛理|循理/, "methodist"], [/침례|浸信/, "baptist"], [/성결|聖潔|拿撒勒/, "holiness"],
  [/순복음|오순절|神召會/, "pentecostal"], [/성공회|聖公會/, "anglican"], [/루터|信義會/, "lutheran"], [/구세군|救世軍/, "holiness"],
];

const clean = (value, max) => {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : null;
};

/** The site's denomination for a Protestant place; `false` when the place is not Protestant. */
export function churchFamily(tags) {
  const name = `${tags?.name || ""} ${tags?.["name:ko"] || ""} ${tags?.["name:zh"] || ""} ${tags?.["name:en"] || ""}`;
  const denomination = String(tags?.denomination || "").toLowerCase().trim();
  if (tags?.religion !== "christian") return false;
  if (denomination) {
    if (OTHER_TRADITIONS.has(denomination)) return false;
    if (Object.hasOwn(PROTESTANT, denomination)) {
      const family = PROTESTANT[denomination];
      if (STRONG_OTHER.test(name)) return false;
      if (family) return family;
      if (OTHER_NAMES.test(name)) return false;
      return NAME_FAMILIES.find(([pattern]) => pattern.test(name))?.[1] ?? null;
    }
    return false; // an unknown value: not guessed
  }
  if (OTHER_NAMES.test(name)) return false;
  return NAME_FAMILIES.find(([pattern]) => pattern.test(name))?.[1] ?? null;
}

/** An address from addr:* tags, in the order people write it in that country. */
export function churchAddress(tags, country) {
  if (clean(tags["addr:full"], 300)) return clean(tags["addr:full"], 300);
  if (CHURCH_COUNTRIES[country]?.dots) return null; // no known order for these countries, and nothing shows it
  const street = [tags["addr:street"], tags["addr:housenumber"]];
  const parts = country === "fr"
    ? [[tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" "), [tags["addr:postcode"], tags["addr:city"]].filter(Boolean).join(" ")]
    : [tags["addr:province"], tags["addr:city"], tags["addr:district"], tags["addr:suburb"], ...street];
  return clean(parts.filter(Boolean).join(country === "fr" ? ", " : " "), 300);
}

/** Farther than this from the church, a reverse-geocoded address is not used. */
export const GEO_MAX_METERS = 50;
/**
 * An address in the country's own order from a Geoapify reverse-geocoding result
 * (scripts/fill-church-addresses.mjs), or null when the result is too far or has no street.
 * Korea: only the road and number come from Geoapify; its 시·도/구 are often wrong (a church in
 * 부천 came back as "서울 용산구"), so the place is the church's own region and district (from OSM).
 */
export function geoAddress(result, country, region = null, district = null) {
  if (!result || !(result.distance <= GEO_MAX_METERS) || !clean(result.street, 200)) return null;
  // Full-width digits (１３５號) as plain ones, like the addresses from OSM.
  const street = clean(result.street?.normalize("NFKC"), 200), number = clean(result.housenumber?.normalize("NFKC"), 20);
  if (country === "fr") return clean([[number, street].filter(Boolean).join(" "), [result.postcode, result.city].filter(Boolean).join(" ")].filter(Boolean).join(", "), 300);
  if (country === "tw") {
    // A county (縣) comes first when Geoapify gives one; never the province (省).
    const county = [result.county, result.state].find((value) => /縣$/.test(value || "")) ?? null;
    const city = [result.city, result.state].find((value) => /[市縣]$/.test(value || "")) ?? null;
    const place = [county, city, /(?<!園)(區|鄉|鎮|市)$/.test(result.suburb || "") ? result.suburb : null];
    const house = number ? (/號$/.test(number) ? number : `${number}號`) : "";
    const parts = [];
    for (const part of place) if (part && !parts.some((seen) => seen.includes(part) || part.includes(seen))) parts.push(part);
    return clean(`${parts.join("")}${street}${house}`, 300);
  }
  return koreanRoadAddress(region, district, street, number);
}

/** "경기도 부천시 소사구 부일로763번길 43": region, district, a Korean road name (…로/…길) and a plain building number. */
export function koreanRoadAddress(region, district, street, number) {
  if (!/^[가-힣0-9·.-]+(로|길)$/.test(street || "")) return null;
  return clean([region, district, street, /^\d+(-\d+)?$/.test(number || "") ? number : null].filter(Boolean).join(" "), 300);
}

const website = (value) => {
  const text = clean(value, 500);
  if (!text) return null;
  const url = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  try { const parsed = new URL(url); return ["http:", "https:"].includes(parsed.protocol) && parsed.hostname.includes(".") ? parsed.href.slice(0, 500) : null; } catch { return null; }
};

/** A churches row for an Overpass element, or null (no name, no position, not Protestant). */
export function churchRow(element, country, region = null, district = null) {
  const tags = element?.tags || {};
  const family = churchFamily(tags);
  if (family === false) return null;
  const name = clean(country === "kr" ? tags["name:ko"] || tags.name : country === "tw" ? tags["name:zh"] || tags.name : tags.name, 120);
  // Several names joined with ";" are usually a mistake in the data.
  if (!name || name.includes(";")) return null;
  const latitude = element.lat ?? element.center?.lat, longitude = element.lon ?? element.center?.lon;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return {
    country_code: country, name, denomination: family, latitude: Math.round(latitude * 1e6) / 1e6, longitude: Math.round(longitude * 1e6) / 1e6,
    address: churchAddress(tags, country), region: clean(region, 60), district: clean(district, 60), website: website(tags.website || tags["contact:website"] || tags.url),
    phone: clean(tags.phone || tags["contact:phone"], 40), service_times: clean(tags.service_times, 500),
    source: "osm", source_id: `${element.type}/${element.id}`,
  };
}

/**
 * Rows from an Overpass answer laid out as: every place with tags, then for each area the
 * area followed by the ids of its places. An area is a region (시·도), or in Korea a 시·군·구
 * (admin_level 6) or a 일반구 inside a city (7): the district is "부천시 소사구" or "종로구".
 * Places in no region keep region null; a place on a border keeps the first area listed, and
 * one in two cities gets no 일반구 (it could be the other city's).
 * The same church mapped twice (a point and its building, same name within 150 m) is kept once.
 */
export function churchRows(elements, country) {
  const found = { region: new Map(), city: new Map(), ward: new Map() };
  const cities = new Map(); // key → how many cities list it
  const places = [];
  let area = null, kind = null, listing = true;
  for (const element of elements || []) {
    if (element.type === "area") {
      listing = false;
      area = element.tags?.name || null;
      kind = { 6: "city", 7: "ward" }[element.tags?.admin_level] ?? "region";
      continue;
    }
    const key = `${element.type}/${element.id}`;
    if (listing) places.push(element);
    else if (area) {
      if (kind === "city") cities.set(key, (cities.get(key) || 0) + 1);
      if (!found[kind].has(key)) found[kind].set(key, area);
    }
  }
  const rows = [];
  for (const element of places) {
    const key = `${element.type}/${element.id}`, city = found.city.get(key);
    // A 일반구 is only named with its city ("남구" alone is in several cities).
    const district = city ? [city, cities.get(key) === 1 ? found.ward.get(key) : null].filter(Boolean).join(" ") : null;
    const row = churchRow(element, country, found.region.get(key) ?? null, district);
    if (row) rows.push(row);
  }
  const kept = [];
  const filled = (row) => ["address", "website", "phone", "service_times", "denomination", "region", "district"].filter((key) => row[key]).length;
  const byName = new Map();
  for (const row of rows) {
    const key = row.name.replace(/\s+/g, "");
    const twins = byName.get(key) || [];
    const twin = twins.find((other) => kmBetween(other, row) < 0.15);
    if (!twin) { twins.push(row); byName.set(key, twins); kept.push(row); continue; }
    if (filled(row) > filled(twin)) kept[kept.indexOf(twin)] = row, twins[twins.indexOf(twin)] = row;
  }
  return kept;
}

function kmBetween(a, b) {
  const x = (b.longitude - a.longitude) * Math.cos(((a.latitude + b.latitude) / 2) * Math.PI / 180) * 111.32;
  const y = (b.latitude - a.latitude) * 111.32;
  return Math.hypot(x, y);
}

/** The Overpass query for a country: places with tags, then each first-level region (and Korean district) with its place ids. */
export function overpassQuery(country) {
  const setup = CHURCH_COUNTRIES[country];
  const families = Object.keys(PROTESTANT).join("|");
  const filter = setup.denominationsOnly ? `["denomination"~"^(${families})$"]` : "";
  return `[out:json][timeout:600];
area["ISO3166-1"="${setup.iso}"][admin_level=2]->.c;
nwr["amenity"="place_of_worship"]["religion"="christian"]${filter}(area.c)->.all;
.all out tags center;
${setup.dots ? "" : `rel(area.c)["boundary"="administrative"]["admin_level"="4"];
map_to_area->.regions;
foreach.regions->.r(
  .r out tags;
  nwr.all(area.r);
  out ids;
);`}${setup.districts ? `
rel(area.c)["boundary"="administrative"]["admin_level"~"^(6|7)$"];
map_to_area->.districts;
foreach.districts->.d(
  .d out tags;
  nwr.all(area.d);
  out ids;
);` : ""}`;
}

const literal = (value) => value === null || value === undefined ? "null" : typeof value === "number" ? String(value) : `'${String(value).replace(/'/g, "''")}'`;
const COLUMNS = ["country_code", "name", "denomination", "latitude", "longitude", "address", "region", "district", "website", "phone", "service_times", "source", "source_id"];
/**
 * SQL for the database Management API: upserts in chunks, then the country's import rows
 * that left OSM hidden. Rows an admin or a member request touched (verified) are left alone.
 */
export function churchSql(rows, country, chunk = 800) {
  const statements = [];
  for (let offset = 0; offset < rows.length; offset += chunk) {
    const values = rows.slice(offset, offset + chunk).map((row) => `(${COLUMNS.map((key) => literal(row[key])).join(", ")})`).join(",\n");
    statements.push(`insert into public.churches (${COLUMNS.join(", ")}) values\n${values}
on conflict (source, source_id) where source_id is not null do update set
${COLUMNS.filter((key) => !["source", "source_id", "country_code"].includes(key)).map((key) => `  ${key} = excluded.${key}`).join(",\n")},
  status = 'published', updated_at = now(),
  -- A church that moved more than about 50 m, or whose 시·군·구 changed, gets its looked-up address again.
  geo_address = case when abs(public.churches.latitude - excluded.latitude) > 0.0005 or abs(public.churches.longitude - excluded.longitude) > 0.0005
    or (public.churches.district is not null and public.churches.district is distinct from excluded.district)
    then null else public.churches.geo_address end
where public.churches.verified_at is null;`);
  }
  // The hide stops (and rolls back) when it would take more than a quarter of the country's
  // published import rows: a partial Overpass answer must not empty the map.
  const ids = rows.map((row) => literal(row.source_id)).join(", ");
  statements.push(`do $$
declare total int; gone int;
begin
  select count(*) into total from public.churches where source = 'osm' and country_code = ${literal(country)} and verified_at is null and status = 'published';
  update public.churches set status = 'hidden', updated_at = now()
  where source = 'osm' and country_code = ${literal(country)} and verified_at is null and status = 'published'
    and source_id <> all(array[${ids || "''"}]::text[]);
  get diagnostics gone = row_count;
  if gone > total * 0.25 then raise exception 'church import: % of % rows would be hidden; nothing hidden', gone, total; end if;
end $$;`);
  return statements;
}
