import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
  const stories = JSON.parse(readFileSync(new URL("../content/church-history/stories.json", import.meta.url)));
  const countries = JSON.parse(readFileSync(new URL("../content/church-history/countries.json", import.meta.url)));
  const world = new Map();
  const people = JSON.parse(readFileSync(new URL("../content/church-history/people.json", import.meta.url)));
  for (const lang of ["ko", "en", "zh-TW"]) {
    world.set(lang, (await get(origin + "/church/history?lang=" + lang)).body);
  }
  const journeys = JSON.parse(readFileSync(new URL("../content/church-history/journeys.json", import.meta.url)));
  for (const journey of journeys) {
    for (const lang of world.keys()) {
      const path = "/church/journeys/" + journey.slug + "?lang=" + lang;
      const url = origin + path;
      assert.ok(xml.includes("<loc>" + url + "</loc>") && world.get(lang).includes('href="' + path + '"'), path);
      const first = await get(url);
      const { headers, body } = await get(url);
      assert.equal(first.headers.get("x-lukemap-cache"), "MISS", path);
      assert.equal(headers.get("x-lukemap-cache"), "HIT", path);
      assert.ok(first.body === body && !headers.has("set-cookie"), path);
      assert.ok(body.includes('<link rel="canonical" href="' + url + '"'), path);
      assert.ok(body.includes('<meta name="robots" content="index, follow"'), path);
      for (const { source } of journey.stops) {
        const href = source.includes("/") ? "https://bible.usccb.org/bible/" + source : "/church/history/" + source + "?lang=" + lang;
        assert.ok(body.includes('href="' + href + '"'), href);
      }
      journey.stops.forEach((_, i) => assert.ok(body.includes('id="map-' + (i + 1) + '"'), path));
    }
  }
  console.log("Offline journeys verified:", journeys.length * world.size);
  for (const story of stories) {
    const slug = story.country + "-" + story.id;
    const country = countries.find(item => item.iso === story.country).slug;
    for (const lang of ["ko", "en", "zh-TW"]) {
      const path = "/church/history/" + slug + "?lang=" + lang;
      const url = origin + path;
      assert.ok(xml.includes("<loc>" + url + "</loc>"), url);
      assert.ok(world.get(lang).includes('href="' + path + '"'), path);
      const first = await get(url);
      const second = await get(url);
      assert.equal(first.headers.get("x-lukemap-cache"), "MISS", path);
      assert.equal(second.headers.get("x-lukemap-cache"), "HIT", path);
      assert.ok(first.body === second.body && !second.headers.has("set-cookie"), path);
      assert.match(second.headers.get("cache-control"), /private, no-store/);
      const { body } = second;
      for (const person of people.filter(p => p.events.includes(slug))) {
        assert.ok(body.includes('href="/church/people/' + person.slug + '?lang=' + lang + '"'), slug);
      }
      assert.ok(body.includes('<html lang="' + lang + '"') && body.includes('<link rel="canonical" href="' + url + '"'), path);
      assert.ok(body.includes('<meta name="robots" content="index, follow"') && body.includes('id="church-source-'), path);
      assert.ok(body.includes('href="/church/' + country + '?lang=' + lang + '#event-' + slug + '"'), path);
      for (const other of story.related) assert.ok(body.includes('href="/church/history/' + other + '?lang=' + lang + '"'), path);
      const blocks = [...body.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
      const article = blocks.find(block => block["@type"] === "Article");
      assert.ok(article?.url === url && article.inLanguage === lang && article.description === story.lead[lang] && article.citation.length, path);
      assert.ok(blocks.some(block => block["@type"] === "BreadcrumbList"), path);
    }
  }
  console.log("Offline feature pages verified:", stories.length * 3);
  for (const person of people) {
    for (const lang of world.keys()) {
      const path = "/church/people/" + person.slug + "?lang=" + lang;
      const url = origin + path;
      assert.ok(xml.includes("<loc>" + url + "</loc>") && world.get(lang).includes('href="' + path + '"'), path);
      const first = await get(url);
      const { headers, body } = await get(url);
      assert.equal(first.headers.get("x-lukemap-cache"), "MISS", path);
      assert.equal(headers.get("x-lukemap-cache"), "HIT", path);
      assert.ok(first.body === body && !headers.has("set-cookie"), path);
      assert.match(headers.get("cache-control"), /private, no-store/);
      assert.ok(body.includes('<html lang="' + lang + '"') && body.includes('<link rel="canonical" href="' + url + '"'), path);
      assert.ok(body.includes('<meta name="robots" content="index, follow"') && body.includes('id="church-source-'), path);
      const nodes = [...body.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
      const page = nodes.find(node => node.mainEntity?.["@type"] === "Person");
      assert.ok(page?.url === url && page.mainEntity.name === person.name[lang] && page.citation.includes(person.source.url), path);
      assert.ok(body.includes("https://www.google.com/maps/search/"), path);
      for (const key of person.events) {
        const country = countries.find(c => c.iso === key.slice(0, 2)).slug;
        assert.ok(body.includes('href="/church/' + country + '?lang=' + lang + '#event-' + key + '"'), path);
        if (stories.some(s => s.country + "-" + s.id === key)) assert.ok(body.includes('href="/church/history/' + key + '?lang=' + lang + '"'), path);
      }
      for (const slug of person.related) assert.ok(body.includes('href="/church/people/' + slug + '?lang=' + lang + '"'), path);
    }
  }
  console.log("Offline profiles verified:", people.length * world.size);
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
    const route = { "/church/japan": "korea", "/church/korea": "korea", "/church/germany": "reformation" }[url.pathname];
    if (route) assert.ok(second.body.includes('href="/church/journeys/' + route + '?lang=' + lang + '#map-'), url.href);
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
    for (const person of people) {
      if (person.events.some(key => ids.includes("event-" + key))) {
        assert.ok(second.body.includes('href="/church/people/' + person.slug + '?lang=' + lang + '"'), url.href);
      }
    }
    for (const story of stories) {
      const slug = story.country + "-" + story.id;
      if (ids.includes("event-" + slug)) assert.ok(second.body.includes('href="/church/history/' + slug + '?lang=' + lang + '"'), slug);
    }
    for (const id of ids) assert.ok(second.body.includes('href="#' + id + '"'), id);
  }
  for (const [path, langs] of groups) assert.equal(langs.size, 3, path);
  console.log("Offline MISS → HIT verified for", urls.length, "articles in", groups.size, "countries");
} finally {
  await worker.dispose();
}
