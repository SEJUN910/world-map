// Checks for the church history files (content/church-history/<iso>.json; the shape is in
// content/church-history/README.md). Pure, so scripts/church-history.test.mjs can test it;
// scripts/church-history-check.mjs runs it on every file.

export const LOCALES = ["ko", "en", "zh-TW"];
export const TAGS = ["reformation", "mission", "bible", "founding", "split_union", "revival", "persecution", "social", "politics", "statistics"];
export const CONTINENTS = ["asia", "europe", "africa", "north_america", "south_america", "oceania"];
// Commons licenses a photo may have (LicenseShortName); NC, ND and fair use are refused.
// Hosts Commons serves image files from (thumb.wikimedia.org: its sized copies).
export const COMMONS_IMAGE = /^https:\/\/(upload|thumb)\.wikimedia\.org\//;
export function freeLicense(name) {
  const text = String(name || "").trim();
  if (/\b(NC|ND)\b|non-?commercial|no-?deriv|fair use/i.test(text)) return false;
  return /^(public domain|pd\b|pd-|cc0|cc[- ]by(-sa)?([- ]\d(\.\d)?)?(\s|$|-))/i.test(text);
}

const isText = (value, max) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
const thisYear = new Date().getUTCFullYear();

/** Problems in one file, as readable lines ([] = fine). */
export function historyProblems(file, iso) {
  const problems = [];
  const at = (where, message) => problems.push(`${where}: ${message}`);
  const localized = (value, where, max, list = false) => {
    if (!value || typeof value !== "object") return at(where, "missing");
    for (const locale of LOCALES) {
      const item = value[locale];
      if (list) {
        if (!Array.isArray(item) || !item.length || !item.every((paragraph) => isText(paragraph, 2000))) at(`${where}.${locale}`, "needs paragraphs");
      } else if (!isText(item, max)) at(`${where}.${locale}`, "missing or too long");
    }
  };
  if (!file || typeof file !== "object") return ["not an object"];
  if (file.country !== iso) at("country", `should be "${iso}"`);
  if (!["draft", "published"].includes(file.status)) at("status", "draft or published");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(file.updated || "")) at("updated", "YYYY-MM-DD");
  if (file.firstYear !== null && !(Number.isInteger(file.firstYear) && file.firstYear >= 1500 && file.firstYear <= thisYear)) at("firstYear", "a year or null");
  localized(file.title, "title", 120);
  localized(file.summary, "summary", 400);
  localized(file.overview, "overview", 0, true);

  const ids = new Set();
  if (!Array.isArray(file.sources) || !file.sources.length) at("sources", "missing");
  for (const [index, source] of (file.sources || []).entries()) {
    const where = `sources[${index}]`;
    if (!Number.isInteger(source?.id) || ids.has(source.id)) at(where, "id missing or repeated");
    ids.add(source?.id);
    for (const key of ["title", "publisher"]) {
      const value = source?.[key];
      if (typeof value === "object" && value) localized(value, `${where}.${key}`, 300);
      else if (!isText(value, 300)) at(`${where}.${key}`, "missing");
    }
    if (!/^https:\/\/[^\s]+$/.test(source?.url || "")) at(`${where}.url`, "https only");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(source?.accessed || "")) at(`${where}.accessed`, "YYYY-MM-DD");
  }
  const cited = new Set();
  const cites = (list, where) => {
    if (!Array.isArray(list) || !list.length) return at(`${where}.sources`, "at least one");
    for (const id of list) { if (!ids.has(id)) at(`${where}.sources`, `no source ${id}`); cited.add(id); }
  };
  const tagged = (tags, where) => {
    if (!Array.isArray(tags) || !tags.length || tags.length > 3 || !tags.every((tag) => TAGS.includes(tag)) || new Set(tags).size !== tags.length) at(`${where}.tags`, `1–3 of ${TAGS.join(", ")}`);
  };

  if (!Array.isArray(file.events) || !file.events.length) at("events", "missing");
  const eventIds = new Set();
  for (const [index, event] of (file.events || []).entries()) {
    const where = `events[${index}]`;
    if (event?.id !== undefined) {
      if (typeof event.id !== "string" || !/^[a-z][a-z0-9-]{0,63}$/.test(event.id) || eventIds.has(event.id))
        at(where + ".id", "use a unique lowercase slug starting with a letter");
      eventIds.add(event.id);
    }
    if (event?.place !== undefined) {
      const place = event.place;
      localized(place?.name, where + ".place.name", 120);
      for (const [field, max] of [["latitude", 90], ["longitude", 180]]) {
        if (!Number.isFinite(place?.[field]) || Math.abs(place[field]) > max) at(where + ".place." + field, "invalid coordinate");
      }
    }
    if (!isText(event?.year, 30)) at(`${where}.year`, "missing");
    if (!Number.isInteger(event?.from) || event.from < 1000 || event.from > thisYear) at(`${where}.from`, "a year");
    if (event?.to !== undefined && !(Number.isInteger(event.to) && event.to > event.from && event.to <= thisYear + 1)) at(`${where}.to`, "a later year");
    // The label must show the same years as the numbers ("1903–1907" ↔ from 1903, to 1907).
    const shown = String(event?.year || "").match(/\d{4}/g) || [];
    if (shown[0] !== String(event?.from) || (event?.to !== undefined && shown.at(-1) !== String(event.to)) || (event?.to === undefined && shown.length > 1)) at(`${where}.year`, `"${event?.year}" does not match from/to`);
    tagged(event?.tags, where);
    localized(event?.title, `${where}.title`, 160);
    localized(event?.text, `${where}.text`, 1200);
    cites(event?.sources, where);
    if (event?.image !== undefined) {
      const image = event.image;
      if (!/^File:.+\.(jpe?g|png|gif|tiff?|svg|webp)$/i.test(image?.file || "")) at(`${where}.image.file`, '"File:…" with an image extension');
      localized(image?.alt, `${where}.image.alt`, 300);
      if (image?.license !== undefined && !freeLicense(image.license)) at(`${where}.image.license`, `not allowed: ${image.license}`);
      if (image?.src !== undefined && !COMMONS_IMAGE.test(image.src)) at(`${where}.image.src`, "upload or thumb.wikimedia.org only");
      if (image?.page !== undefined && !/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(image.page)) at(`${where}.image.page`, "a Commons file page");
      if (image?.licenseUrl !== undefined && !/^https:\/\/\S+$/.test(image.licenseUrl)) at(`${where}.image.licenseUrl`, "https only");
      if (image?.author !== undefined && !isText(image.author, 200)) at(`${where}.image.author`, "missing or too long");
      for (const key of ["width", "height"]) if (image?.[key] !== undefined && !(Number.isInteger(image[key]) && image[key] > 0)) at(`${where}.image.${key}`, "a whole number");
    }
  }
  for (let index = 1; index < (file.events || []).length; index++) {
    if (file.events[index].from < file.events[index - 1].from) at(`events[${index}]`, "out of year order");
  }
  for (const [index, issue] of (file.issues || []).entries()) {
    const where = `issues[${index}]`;
    if (!/^\d{4}$/.test(issue?.asOf || "")) at(`${where}.asOf`, "a year");
    tagged(issue?.tags, where);
    localized(issue?.title, `${where}.title`, 160);
    localized(issue?.text, `${where}.text`, 1500);
    cites(issue?.sources, where);
  }
  if (!Array.isArray(file.issues)) at("issues", "a list");
  for (const id of ids) if (!cited.has(id)) at("sources", `source ${id} is never cited`);
  return problems;
}

/** Photos still without their credit (scripts/church-history-images.mjs fills them in). */
export function uncreditedImages(file) {
  return (file?.events || []).filter((event) => event.image && !(event.image.src && event.image.author && event.image.license && event.image.page)).map((event) => event.image.file);
}
