import assert from "node:assert/strict";
import { Response } from "miniflare";
import { fixtureWorker } from "./fixture-worker.mjs";

// Never direct this sweep at production. The transport intercepts all egress.
const worker = fixtureWorker({}, () => new Response("[]", { headers: { "Content-Type": "application/json" } }));
const origin = "https://lukearound.com";
async function get(url) {
  const response = await worker.dispatchFetch(url, { redirect: "manual" });
  assert.equal(response.status, 200, url);
  return { headers: response.headers, body: await response.text() };
}

try {
  const xml = (await get(origin + "/sitemap.xml")).body;
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map(match => new URL(match[1]))
    .filter(url => /^\/church\/[a-z0-9-]+$/.test(url.pathname) && url.pathname !== "/church/history");
  assert.ok(urls.length > 0);
  const groups = new Map();
  const anchors = new Map();
  for (const url of urls) {
    assert.equal(url.origin, origin);
    assert.match(url.search, /^\?lang=(ko|en|zh-TW)$/);
    const lang = url.searchParams.get("lang");
    const langs = groups.get(url.pathname) ?? new Set();
    assert.ok(!langs.has(lang), url.href);
    groups.set(url.pathname, langs.add(lang));
    const first = await get(url.href);
    const second = await get(url.href);
    assert.equal(first.headers.get("x-lukemap-cache"), "MISS", url.href);
    assert.equal(second.headers.get("x-lukemap-cache"), "HIT", url.href);
    assert.ok(first.body === second.body, url.href);
    assert.match(second.headers.get("cache-control"), /private, no-store/);
    assert.ok(!second.headers.has("set-cookie"));
    assert.ok(second.body.includes('<html lang="' + lang + '"'));
    assert.ok(second.body.includes('<link rel="canonical" href="' + url.href + '"'));
    assert.ok(second.body.includes('<article class="church-history"'));
    assert.ok(second.body.includes('class="church-timeline__year"'));
    assert.ok(second.body.includes('id="church-source-'));
    const ids = [...second.body.matchAll(/<li id="(event-[a-z]{2}-[a-z0-9-]+)"/g)].map(m => m[1]);
    assert.ok(ids.length > 0, url.href);
    assert.equal(new Set(ids).size, ids.length, url.href);
    assert.equal(ids.length, (second.body.match(/class="church-timeline__year"/g) ?? []).length);
    if (anchors.has(url.pathname)) assert.deepEqual(ids, anchors.get(url.pathname), url.href);
    anchors.set(url.pathname, ids);
    for (const id of ids) assert.ok(second.body.includes('href="#' + id + '"'), id);
  }
  for (const [path, langs] of groups) assert.equal(langs.size, 3, path);
  console.log("Offline MISS → HIT verified for", urls.length, "articles in", groups.size, "countries");
} finally {
  await worker.dispose();
}
