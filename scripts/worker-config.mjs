import assert from "node:assert/strict";
import { resolve } from "node:path";
import { schedules } from "../worker/schedules.mjs";

// A catch-all immutable rule also sticks to 404s during a rolling deployment.
// Only list scripts and styles present in this release. Leave any overflow to
// normal revalidation instead of exceeding the 100-rule _headers limit.
export function staticHeaders(generated, files) {
  const cache = "  Cache-Control: public, max-age=31536000, immutable";
  const rules = generated.replaceAll("\r\n", "\n").split("\n").filter(line => line && !line.startsWith("#"));
  assert.deepEqual(rules, ["/_next/static/*", cache], "Review updated vinext headers before replacing them");
  const paths = files.map(name => name.replaceAll("\\", "/"))
    .filter(name => /^[\w./-]+\.(?:m?js|css)$/.test(name)).sort();
  assert.ok(paths.some(name => name.endsWith(".js")) && paths.some(name => name.endsWith(".css")));
  const fonts = ["media/gowun-*", "media/PretendardVariable.subset.*"];
  return [...fonts, ...paths].slice(0, 100).map(name => "/_next/static/" + name + "\n" + cache + "\n").join("");
}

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
