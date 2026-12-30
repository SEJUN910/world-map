import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { schedules, cronPath, currentShopSlot } from "../worker/schedules.mjs";
import { productionRequest } from "../worker/ingress.mjs";
import { staticHeaders, verifyWorker, workerFiles } from "./worker-config.mjs";
import { eventUrl, historyUrl, landingRenderer, landingUrl, renderPublicPage } from "../worker/public-pages.mjs";
import { robotsRules } from "../src/lib/crawler-policy.mjs";

const eventPath = "https://lukearound.com/korea?event=61f4ba16-cf8a-424d-8bea-4e20b727acf1";
const publicEvent = eventPath + "&lang=ko";

test("only deployed chunks and styles receive immutable headers across releases", () => {
  const base = "/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable\n";
  const files = ["chunks\\current.js", "css/base.css", "media/map.mjs", "chunks"];
  const headers = staticHeaders(base, files);
  for (const file of ["chunks/current.js", "css/base.css", "media/map.mjs"]) {
    assert.ok(headers.includes("/_next/static/" + file + "\n  Cache-Control: public, max-age=31536000, immutable"));
  }
  assert.doesNotMatch(headers, /\/_next\/static\/(?:(?:chunks|css)\/)?\*/);
  assert.throws(() => staticHeaders(base + "/extra\n  X-Test: yes\n", files));
  const large = staticHeaders(base, [...files, ...Array.from({ length: 120 }, (_, i) => "chunks/" + i + ".js")]);
  assert.equal(large.match(/Cache-Control/g).length, 100);
});

test("event detail stays crawlable while private routes and UI filters remain excluded", () => {
  const rules = robotsRules(true);
  const general = rules.slice(0, rules.indexOf(""));
  assert.ok(general.includes("Allow: /"));
  assert.ok(!general.some(line => line.includes("event=") || line === "Disallow: /"));
  for (const name of ["bounds", "sort", "view", "page", "q", "from", "to", "swipe"]) {
    for (const sep of ["?", "&"]) assert.ok(general.includes("Disallow: /*" + sep + name + "="));
  }
  assert.deepEqual(robotsRules(false), ["User-agent: *", "Disallow: /"]);
  const request = (agent, url = publicEvent) => productionRequest(new Request(url, { headers: { "user-agent": agent } }),
    { NEXT_PUBLIC_SITE_URL: "https://lukearound.com", LUKEMAP_PHASE: "live" });
  for (const agent of ["GPTBot", "ClaudeBot", "meta-externalagent", "SemrushBot", "AhrefsBot"]) {
    assert.ok(rules.includes("User-agent: " + agent));
    const denied = request("Mozilla/5.0 (compatible; " + agent.toLowerCase() + "/1.0)");
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.get("cache-control"), "no-store");
    assert.ok(request(agent, "https://lukearound.com/robots.txt") instanceof Request);
  }
  for (const agent of ["Googlebot", "Yeti", "Bingbot", "AdsBot-Google", "Mediapartners-Google",
    "facebookexternalhit", "KakaoTalk", "OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Mozilla/5.0"]) {
    assert.ok(request(agent) instanceof Request);
  }
});

test("event cache accepts only anonymous canonical documents", () => {
  const eligible = (url, init) => eventUrl(new Request(url, init), ["/korea"]);
  assert.equal(eligible(eventPath).href, publicEvent);
  assert.equal(eligible(publicEvent).href, publicEvent);
  for (const path of [publicEvent + "&page=2", publicEvent + "&lang=en", eventPath + "&lang=fr",
    publicEvent.replace("korea", "admin"), publicEvent.replace("lukearound.com", "example.com"),
    publicEvent.replace("61f4ba16", "bad")]) assert.equal(eligible(path), undefined);
  for (const name of ["cookie", "authorization", "rsc", "next-url", "x-festiva-locale", "range",
    "if-none-match", "x-vinext-interception-id", "purpose"]) {
    assert.equal(eligible(publicEvent, { headers: { [name]: "1" } }), undefined);
  }
  assert.equal(eligible(publicEvent, { method: "HEAD" }), undefined);
  assert.equal(eligible(publicEvent, { headers: { accept: "text/x-component" } }), undefined);
});

test("history cache requires a published, unambiguous anonymous article URL", () => {
  const paths = new Set(["/church/korea"]);
  const path = "https://lukearound.com/church/korea";
  const check = (url, init) => historyUrl(new Request(url, init), paths);
  for (const lang of ["ko", "en", "zh-TW"]) {
    const url = path + "?lang=" + lang;
    assert.equal(check(url)?.href, url);
  }
  for (const query of ["", "?lang=fr", "?lang=en&lang=ko", "?tab=churches&lang=ko", "?lang=en&at=1,2",
    "?lang=ko&preview=1", "?lang=en&_rsc=q", "?lang=ko&__page_build=a", "/?lang=ko"]) {
    assert.equal(check(path + query), undefined);
  }
  const url = path + "?lang=ko";
  for (const part of ["history", "vatican-city", "unknown"]) assert.equal(check(url.replace("korea", part)), undefined);
  assert.equal(check(url.replace("lukearound.com", "www.lukearound.com")), undefined);
  assert.equal(check(url, { method: "POST" }), undefined);
  for (const name of ["cookie", "authorization", "rsc", "next-url", "x-festiva-locale", "range", "if-none-match", "purpose"]) {
    assert.equal(check(url, { headers: { [name]: "1" } }), undefined);
  }
});

test("edge cache isolates locale, event and build, rejects private, expired and incomplete HTML", async () => {
  const saved = new Map();
  const cache = {
    async match(key) { return saved.get(key.url)?.clone(); },
    async put(key, value) {
      const age = key.url.includes("/church/") ? 86400 : 120;
      assert.equal(value.headers.get("cache-control"), "public, max-age=" + age);
      saved.set(key.url, value);
    },
  };
  const html = '<html lang="ko"><link rel="canonical" href="' + publicEvent.replace("&", "&amp;") +
    '"><meta name="robots" content="index, follow"><main id="main">\\"initialAccount\\":null,\\"initialIds\\":[]</main></html>';
  const get = async (body, headers, url = publicEvent, build = "one") => {
    const tasks = [];
    const result = await renderPublicPage(new URL(url), req => {
      assert.equal(req.url, url);
      assert.deepEqual([...req.headers.keys()], ["accept"]);
      return new Response(body, { headers: { "content-type": "text/html", ...headers } });
    }, task => tasks.push(task), cache, build);
    const text = await result.text();
    await Promise.all(tasks);
    return [result, text];
  };
  for (const body of [html.replace("index,", "noindex,"), html.replace("null", "{}"),
    html.replace("[]", "[1]"), html.replace("</html>", ""), html.replace("61f4ba16", "deadbeef")]) await get(body);
  await get(html, { "set-cookie": "login=1" });
  await get(html, { "x-robots-tag": "noindex" });
  const path = "https://lukearound.com/church/korea?lang=ko";
  const article = html.replace(publicEvent.replace("&", "&amp;"), path).replace("</main>",
    '<article class="church-history"><span class="church-timeline__year"></span><li id="church-source-1"></li></article></main>');
  for (const marker of ["church-history", "church-timeline__year", "church-source-", "</html>", "initialAccount"]) {
    await get(article.replace(marker, ""), {}, path);
  }
  await get(article, { "set-cookie": "login=1" }, path);
  await get(article, { "x-robots-tag": "noindex" }, path);
  assert.equal(saved.size, 0);
  assert.equal((await get(article, {}, path))[0].headers.get("x-lukemap-cache"), "MISS");
  const [historyHit, historyHtml] = await get("not reached", {}, path);
  assert.equal(historyHit.headers.get("x-lukemap-cache"), "HIT");
  assert.match(historyHit.headers.get("cache-control"), /private, no-store/);
  assert.equal(historyHtml, article);
  for (const other of [path.replace("=ko", "=en"), path.replace("korea", "japan")]) {
    assert.equal((await get(article, {}, other))[0].headers.get("x-lukemap-cache"), "MISS");
  }
  assert.equal((await get(article, {}, path, "two"))[0].headers.get("x-lukemap-cache"), "MISS");
  assert.equal(saved.size, 2);
  assert.equal((await get(html))[0].headers.get("x-lukemap-cache"), "MISS");
  const [hit, text] = await get("not reached");
  assert.equal(text, html);
  assert.equal(hit.headers.get("x-lukemap-cache"), "HIT");
  assert.match(hit.headers.get("cache-control"), /no-store/);
  for (const [url, build] of [[publicEvent.replace("=ko", "=en"), "one"],
    [publicEvent.replace("61f4ba16", "deadbeef"), "one"], [publicEvent, "two"]]) {
    assert.equal((await get(html, {}, url, build))[0].headers.get("x-lukemap-cache"), "MISS");
  }
});

test("only exact anonymous document requests can reuse a public rendering", () => {
  const origin = "https://lukearound.com";
  const url = origin + "/france";
  assert.equal(landingUrl(new Request(url), false), url);
  assert.equal(landingUrl(new Request(url), true), undefined);
  for (const path of ["/", "/france?lang=en", "/france?", "/france/", "/korea?event=a",
    "/community/shop", "/auth/callback", "/admin", "/api/cron/shop/1", "/church/history?page=2"]) {
    assert.equal(landingUrl(new Request(origin + path), false), undefined);
  }
  for (const name of ["cookie", "authorization", "rsc", "next-router-state-tree", "next-url",
    "x-festiva-locale", "x-vinext-rsc-render-mode", "range", "if-none-match", "purpose"]) {
    assert.equal(landingUrl(new Request(url, { headers: { [name]: "x" } }), false), undefined);
  }
  for (const init of [{method:"POST"}, {method:"HEAD"}, {headers:{accept:"text/x-component"}},
    {headers:{"cache-control":"no-cache"}}, {headers:{"sec-fetch-dest":"iframe"}}]) {
    assert.equal(landingUrl(new Request(url, init), false), undefined);
  }
});

test("public renderer only holds completed guest HTML and expires after 45 seconds", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: 1_000_000 });
  const url = "https://lukearound.com/france";
  const html = '<html lang="ko"><main id="main">\\"initialAccount\\":null,\\"initialIds\\":[]</main></html>';
  const headers = { "content-type": "text/html", "content-security-policy": "default-src 'self'" };
  const pending = [];
  const render = landingRenderer();
  const get = async (body, init) => {
    const result = await render(url, req => {
      assert.deepEqual([...req.headers.keys()], ["accept"]);
      return new Response(body, {headers, ...init});
    }, p => pending.push(p));
    await result.text();
    await Promise.all(pending);
    return result;
  };
  for (const [body, init] of [
    [html, {status:500}], [html, {headers:{...headers,"set-cookie":"fixture=1"}}],
    [html.replace("null", "{}")], [html.replace("[]", "[1]")], [html.replace("</html>", "")],
    [html.replace("<main", '<main nonce="fixture"')], [html.replace("<main", "<main data-dgst=1")],
    [html.replace('lang="ko"', 'lang="en"')], ["x".repeat(1024 * 1024) + html],
  ]) assert.notEqual((await get(body, init)).headers.get("x-lukemap-cache"), "HIT");
  assert.equal((await get(html)).headers.get("x-lukemap-cache"), "MISS");
  const cached = await get("unused");
  assert.equal(cached.headers.get("x-lukemap-cache"), "HIT");
  assert.match(cached.headers.get("cache-control"), /no-store/);
  assert.equal(cached.headers.get("content-security-policy"), headers["content-security-policy"]);
  t.mock.timers.tick(45_000);
  assert.equal((await get(html)).headers.get("x-lukemap-cache"), "MISS");
});

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
test("four schedules retain nine legacy jobs and cover all twelve shop slots", async () => {
  const { crons } = JSON.parse(await read("vercel.json"));
  const minutes = [];
  for (const cron of Object.keys(schedules)) {
    const [minute, hours, ...days] = cron.split(" ");
    assert.deepEqual(days, ["*", "*", "*"]);
    for (const hour of hours.split(",")) {
      const scheduled = Date.UTC(2026, 11, 23, Number(hour), Number(minute));
      minutes.push({ schedule: minute + " " + hour + " * * *", path: cronPath(cron, scheduled) });
    }
  }
  const byPath = (a, b) => a.path.localeCompare(b.path);
  assert.equal(Object.keys(schedules).length, 4);
  const extra = Array.from({length: 6}, (_, i) => ({
    schedule: "10 " + (3 + i * 2) + " * * *", path: "/api/cron/shop/" + (7+i)
  }));
  assert.deepEqual(minutes.sort(byPath), [...crons, ...extra].sort(byPath));
  for (let hour=0; hour<24; hour++) {
    const time = new Date(Date.UTC(2026,11,24,hour,9));
    assert.equal(currentShopSlot(time),null);
    time.setUTCMinutes(10);
    const kst = (hour+9)%24;
    assert.equal(currentShopSlot(time),kst%2 ? null : kst/2+1);
  }
  assert.throws(() => cronPath("unknown", 0));
  for (const cron of Object.keys(schedules)) {
    assert.throws(() => cronPath(cron, undefined));
    assert.throws(() => cronPath(cron, Date.UTC(2026, 11, 23, 15, 45)));
    assert.throws(() => cronPath(cron, Date.UTC(2026, 11, 23, 6, Number(cron.split(" ")[0]))));
  }
});

test("only the matching deployment phase can pass the config check", async () => {
  assert.throws(() => workerFiles("unexpected"));
  const phases = ["preview", "production", "web", "live"];
  for (const phase of phases) {
    const { source } = workerFiles(phase);
    const config = JSON.parse(await read(source));
    verifyWorker(phase, config);
    for (const other of phases.filter(other => other !== phase)) {
      assert.throws(() => verifyWorker(other, config));
    }
    const invalid = [
      { workers_dev: !config.workers_dev }, { preview_urls: true },
      { route: "lukearound.com/*" }, { routes: [{ pattern: "www.lukearound.com", custom_domain: true }] },
      { triggers: { crons: ["* * * * *"] } },
      { vars: { ...config.vars, GOOGLE_SITE_VERIFICATION: "example" } },
      { vars: { ...config.vars, CRON_OWNER: "invalid" } },
      { assets: { ...config.assets, directory: "dist-offline/client" } },
    ];
    if (phase !== "preview") invalid.push({ keep_vars: false });
    for (const override of invalid) assert.throws(() => verifyWorker(phase, { ...config, ...override }));
  }
});

test("staging has no production routes, triggers or secrets", async () => {
  const config = JSON.parse(await read("wrangler.jsonc"));
  assert.equal(config.name, "lukemap-stage");
  assert.equal(config.vars.LUKEMAP_STAGE, "preview");
  assert.equal(config.triggers, undefined);
  assert.equal(config.route, undefined);
  assert.equal(config.routes, undefined);
  assert.equal(config.vars.CRON_SECRET, undefined);
});

test("production candidate has no public attachment or Cloudflare jobs", async () => {
  const config = JSON.parse(await read("wrangler.production.jsonc"));
  assert.equal(config.name, "lukemap-production");
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.equal(config.route, undefined);
  assert.deepEqual(config.routes, []);
  assert.deepEqual(config.triggers.crons, []);
  assert.equal(config.vars.CRON_OWNER, "vercel");
  assert.equal(config.vars.LUKEMAP_STAGE, "production");
  assert.equal(config.vars.CRON_SECRET, undefined);
});

test("web and live canonicalize www and HTTP without following a path as a host", () => {
  for (const LUKEMAP_PHASE of ["web","live"]) {
    const env = { LUKEMAP_PHASE, NEXT_PUBLIC_SITE_URL: "https://lukearound.com" };
    for (const origin of ["http://lukearound.com","http://www.lukearound.com","https://www.lukearound.com"]) {
      const r = productionRequest(new Request(origin+"//example.org/a?x=1&lang=en"),env);
      assert.equal(r.status,308);
      assert.equal(r.headers.get("location"),"https://lukearound.com//example.org/a?x=1&lang=en");
    }
    assert.equal(productionRequest(new Request("https://www.lukearound.com.example/"),env).status,404);
    assert.equal(productionRequest(new Request("https://lukearound.com/api/cron/shop/1"),env).status,404);
  }
});

test("production guard rejects unexpected hosts and public cron calls but keeps session and body", async () => {
  const origin = "https://lukearound.com";
  const env = { NEXT_PUBLIC_SITE_URL: origin };
  for (const url of ["http://lukearound.com/", "https://test.example/", origin + "/api/cron/shop/1"]) {
    assert.equal(productionRequest(new Request(url), env).status, 404);
  }
  const form = new Request(origin + "/api/analytics", {
    method: "POST", body: "example",
    headers: { cookie: "test=ok", "x-forwarded-for": "untrusted", "x-forwarded-host": "bad.example",
      "cf-connecting-ip": "192.0.2.1", "x-vercel-ip-country": "XX", authorization: "test" },
  });
  form.cf = { country: "KR" };
  const forwarded = productionRequest(form, env);
  assert.equal(forwarded.headers.get("cookie"), "test=ok");
  assert.equal(forwarded.headers.has("authorization"), false);
  assert.equal(forwarded.headers.get("x-forwarded-for"), "192.0.2.1");
  assert.equal(forwarded.headers.get("x-forwarded-host"), "lukearound.com");
  assert.equal(forwarded.headers.get("x-vercel-ip-country"), "KR");
  assert.equal(await forwarded.text(), "example");
});
