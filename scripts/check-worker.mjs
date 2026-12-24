import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const target = process.argv[2];
assert.ok(["production", "preview"].includes(target), "Specify the deployment target");
const prod = target === "production";
const folder = prod ? "dist-production" : "dist";
const read = async file => JSON.parse(await readFile(file, "utf8"));
const source = await read(prod ? "wrangler.production.jsonc" : "wrangler.jsonc");
const built = await read(folder + "/server/wrangler.json");
const expected = {
  LUKEMAP_STAGE: target,
  NEXT_PUBLIC_SITE_URL: "https://lukearound.com",
  ...(prod && { CRON_OWNER: "vercel", GOOGLE_AUTH_ENABLED: "true" }),
};
for (const config of [source, built]) {
  assert.equal(config.name, prod ? "lukemap-production" : "lukemap-stage");
  assert.equal(config.workers_dev, !prod);
  assert.equal(config.preview_urls, false);
  if (prod) assert.equal(config.keep_vars, true);
  assert.ok(!config.route && !config.routes?.length, "Unexpected route or domain");
  assert.ok(!config.triggers?.crons?.length, "Unexpected scheduled jobs");
  assert.deepEqual(Object.keys(config.vars).sort(), Object.keys(expected).sort());
  for (const [name, value] of Object.entries(expected)) {
    assert.ok(config.vars[name] === value, "Incorrect binding: " + name);
  }
  assert.equal(config.assets.binding, "ASSETS");
}
assert.equal(resolve(folder, "server", built.assets.directory), resolve(folder, "client"));
assert.equal(built.main, "index.js");
console.log("Verified", built.name, "with no attached domain or schedule");
