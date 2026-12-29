import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { historyProblems, uncreditedImages, LOCALES } from "./church-history-lib.mjs";

const read = name => JSON.parse(readFileSync(new URL("../content/church-history/" + name + ".json", import.meta.url)));
export function audit(people = read("people"), stories = read("stories"), year = new Date().getUTCFullYear()) {
  const failures = [], queue = [], events = new Map();
  const check = (condition, reason) => { if (!condition) failures.push(reason); };
  const localized = (field, label) => {
    for (const lang of LOCALES) check(typeof field?.[lang] === "string" && field[lang].trim().length, label + "/" + lang);
  };
  let published = 0;
  for (const { iso } of read("countries")) {
    let file;
    try { file = read(iso); } catch (err) { if (err.code === "ENOENT") continue; throw err; }
    if (file.status !== "published") continue;
    published++;
    for (const error of [...historyProblems(file, iso), ...uncreditedImages(file)]) failures.push(iso + " " + error);
    const years = new Map(), issues = [];
    let score = 0;
    for (const row of file.events) {
      const n = (years.get(row.from) ?? 0) + 1;
      years.set(row.from, n);
      const key = iso + "-" + (row.id ?? (n === 1 ? row.from : row.from + "-" + n));
      check(!events.has(key), "duplicate event " + key);
      events.set(key, file);
      const refs = file.sources.filter(s => row.sources.includes(s.id));
      if (refs.length && refs.every(s => /\.wikipedia\.org\//i.test(s.url))) {
        issues.push("wiki-only " + key);
        score += 3;
      }
      const dates = LOCALES.map(lang => [...new Set(row.text[lang].match(/(?<!\d)(?:1[0-9]|20)\d{2}(?!\d)/g) ?? [])].sort().join(","));
      if (new Set(dates).size > 1) { issues.push("compare dates " + key); score += 2; }
    }
    const latest = Math.max(0, ...file.issues.map(issue => Number(issue.asOf)));
    if (latest && latest <= year - 5) { issues.push("latest issue " + latest); score += 4; }
    if (score) queue.push({ iso, score, issues });
  }
  const profiles = new Set(people.map(p => p.slug));
  const features = new Set(stories.map(s => s.country + "-" + s.id));
  check(profiles.size === people.length, "duplicate person");
  check(features.size === stories.length, "duplicate story");
  for (const p of people) {
    const key = p.slug;
    check(/^[a-z]+(?:-[a-z]+)*$/.test(key), "person slug " + key);
    const [born, died] = p.years.split("–").map(Number);
    check(/^\d{4}–\d{4}$/.test(p.years) && born < died && died <= year, "lifespan " + key);
    for (const field of ["name", "lead", "body"]) localized(p[field], key + "/" + field);
    check(/^https:\/\/[^/]+\/.+/.test(p.source?.url) && p.source.title && p.city, "citation or place " + key);
    check(p.events.length && p.events.every(id => events.has(id)), "event " + key);
    check(p.related.length && p.related.every(id => id !== key && profiles.has(id)), "related " + key);
    for (const list of [p.events, p.related]) check(new Set(list).size === list.length, "duplicate links " + key);
    check(/^\d{4}-\d{2}-\d{2}$/.test(p.updated), "update " + key);
  }
  for (const s of stories) {
    const key = s.country + "-" + s.id;
    const file = events.get(key);
    check(file?.events.filter(e => (e.id ?? String(e.from)) === s.id).length === 1, "missing or ambiguous event " + key);
    check(s.refs.every(id => file?.sources.some(ref => ref.id === id)), "citation " + key);
    for (const field of ["lead", "context", "impact", "people"]) localized(s[field], key + "/" + field);
    check(s.related.every(id => id !== key && features.has(id)), "related " + key);
  }
  return { published, events: events.size, profiles: profiles.size, stories: features.size, failures,
    queue: queue.sort((a, b) => b.score - a.score || a.iso.localeCompare(b.iso)) };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { queue, ...report } = audit();
  if (!report.failures.length && process.argv.includes("--write")) {
    const rows = queue.map(({ iso, issues }) => [iso, issues]);
    writeFileSync(new URL("../docs/history-review.json", import.meta.url), JSON.stringify(Object.fromEntries(rows), null, 2) + "\n");
  }
  console.log(JSON.stringify({ ...report, reviewCandidates: queue.length, queue: process.argv.includes("--all") ? queue : queue.slice(0, 5) }, null, 2));
  if (report.failures.length) process.exitCode = 1;
}
