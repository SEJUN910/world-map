import assert from "node:assert/strict";
import { resolve } from "node:path";
import { schedules } from "../worker/schedules.mjs";

export function workerFiles(phase) {
  assert.ok(["preview", "production", "web", "live", "offline"].includes(phase), "Unknown Worker phase");
  const folder = phase === "preview" ? "dist" : "dist-" + phase;
  const base = phase === "offline" ? "production" : phase;
  const source = phase === "preview" ? "wrangler.jsonc" : "wrangler." + base + ".jsonc";
  return { folder, source, built: folder + "/server/wrangler.json" };
}

export function verifyWorker(phase, config, built = false) {
  const { folder } = workerFiles(phase);
  const preview = phase === "preview";
  const live = phase === "live";
  const web = live || phase === "web";
  const vars = {
    LUKEMAP_STAGE: preview ? "preview" : "production",
    NEXT_PUBLIC_SITE_URL: "https://lukearound.com",
    ...(!preview && {
      LUKEMAP_PHASE: phase, CRON_OWNER: live ? "cloudflare" : "vercel", GOOGLE_AUTH_ENABLED: "true",
    }),
  };
  assert.equal(config.name, preview ? "lukemap-stage" : phase === "offline" ? "lukemap-offline" : "lukemap-production");
  assert.equal(config.workers_dev, preview);
  assert.equal(config.preview_urls, false);
  if (!preview) assert.equal(config.keep_vars, true);
  assert.ok(!config.route && !config.env, "Unexpected route or environment override");
  assert.deepEqual(config.routes ?? (preview ? [] : null),
    web ? ["lukearound.com/*", "www.lukearound.com/*"].map(pattern => ({ pattern, zone_name: "lukearound.com" })) : []);
  assert.deepEqual(config.triggers?.crons ?? (preview ? [] : null), live ? Object.keys(schedules) : []);
  assert.deepEqual(Object.keys(config.vars).sort(), Object.keys(vars).sort());
  for (const [key, value] of Object.entries(vars)) {
    assert.ok(config.vars[key] === value, "Incorrect binding: " + key);
  }
  assert.equal(config.assets.binding, "ASSETS");
  assert.equal(config.main, built ? "index.js" : "./worker/index.mjs");
  assert.equal(resolve(built ? folder + "/server" : ".", config.assets.directory), resolve(folder, "client"));
}
