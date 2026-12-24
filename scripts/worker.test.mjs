import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { schedules, cronPath, currentShopSlot } from "../worker/schedules.mjs";
import { productionRequest } from "../worker/ingress.mjs";
import { verifyWorker, workerFiles } from "./worker-config.mjs";
import { landingRenderer, landingUrl } from "../worker/public-pages.mjs";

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
