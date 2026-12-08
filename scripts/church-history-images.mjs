// Fills in the credit of each history photo from Wikimedia Commons: a copy about 640px wide,
// the file page, author and license. A photo whose license is not free (see freeLicense), or
// whose file does not exist, is taken out and reported.
//   node scripts/church-history-images.mjs [iso …]   (default: every file)
import { readdir, readFile, writeFile } from "node:fs/promises";
import { COMMONS_IMAGE, freeLicense } from "./church-history-lib.mjs";

const dir = new URL("../content/church-history/", import.meta.url);
const wanted = process.argv.slice(2);
const names = (await readdir(dir)).filter((name) => /^[a-z]{2}\.json$/.test(name) && (!wanted.length || wanted.includes(name.slice(0, 2))));

const plain = (html) => String(html || "").replace(/<span[^>]*display:\s*none[^>]*>.*?<\/span>/gis, "").replace(/<[^>]+>/g, " ")
  .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
  .replace(/\s+/g, " ").trim();
const bare = (url) => { const parsed = new URL(url); parsed.search = ""; return parsed.href; };

async function commons(file) {
  const query = new URLSearchParams({ action: "query", titles: file, prop: "imageinfo", iiprop: "url|extmetadata|size", iiurlwidth: "640", redirects: "1", format: "json", formatversion: "2" });
  const response = await fetch(`https://commons.wikimedia.org/w/api.php?${query}`, { headers: { "User-Agent": "lukemap-church-history/1.0 (https://lukemap.vercel.app)" }, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`Commons ${response.status}`);
  const page = (await response.json()).query?.pages?.[0];
  const info = page?.imageinfo?.[0];
  if (!page || page.missing || !info) return null;
  const meta = info.extmetadata || {};
  return {
    src: bare(info.thumburl || info.url), page: info.descriptionurl,
    width: info.thumbwidth || info.width, height: info.thumbheight || info.height,
    author: plain(meta.Artist?.value).slice(0, 200) || plain(meta.Credit?.value).slice(0, 200) || "Unknown",
    license: plain(meta.LicenseShortName?.value),
    // Commons still gives some license links as http.
    licenseUrl: meta.LicenseUrl?.value ? meta.LicenseUrl.value.replace(/^http:\/\//, "https://") : undefined,
  };
}

let changed = 0, removed = 0;
const writes = [];
for (const name of names) {
  const path = new URL(name, dir);
  const file = JSON.parse(await readFile(path, "utf8"));
  let dirty = false;
  for (const event of file.events || []) {
    if (!event.image?.file) continue;
    const found = await commons(event.image.file);
    // A Commons address this script does not know: stop rather than drop a good photo.
    if (found && !COMMONS_IMAGE.test(found.src)) throw new Error(`${name} ${event.image.file}: unexpected image address ${found.src}; update COMMONS_IMAGE and the CSP`);
    if (!found || !freeLicense(found.license)) {
      console.log(`${name} ${event.year}: ${event.image.file} taken out (${found ? `license "${found.license}"` : "no such file"})`);
      delete event.image; dirty = true; removed++;
      continue;
    }
    const next = { file: event.image.file, alt: event.image.alt, ...found };
    if (JSON.stringify(next) !== JSON.stringify(event.image)) { event.image = next; dirty = true; changed++; }
  }
  if (dirty) writes.push([path, `${JSON.stringify(file, null, 2)}\n`]);
}
for (const [path, text] of writes) await writeFile(path, text, "utf8");
console.log(`${names.length} files: ${changed} photos credited, ${removed} taken out`);
