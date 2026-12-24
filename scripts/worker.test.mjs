import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { schedules, cronPath } from "../worker/schedules.mjs";
import { productionRequest } from "../worker/ingress.mjs";
import { verifyWorker, workerFiles } from "./worker-config.mjs";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
test("four Cloudflare schedules dispatch exactly the nine Vercel routes in UTC", async () => {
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
  assert.deepEqual(minutes.sort(byPath), crons.sort(byPath));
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
