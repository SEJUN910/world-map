// Execute only synthetic builds under an intercepted Miniflare transport.
import { Miniflare, Response, convertV4MiniflareOptions, Log, LogLevel } from "miniflare";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import assert from "node:assert/strict";
const project = new URL("../", import.meta.url);
const root = fileURLToPath(new URL("dist-offline/server/", project));
const config = JSON.parse(readFileSync(join(root, "wrangler.json"), "utf8"));
assert.equal(config.name, "lukemap-offline");
const names = readdirSync(root, { recursive: true }).filter(n => /\.(js|wasm)$/.test(n));
const modules = ["index.js", ...names.filter(n => n !== "index.js")].map(name => ({
  path: name.replaceAll("\\", "/"), type: name.endsWith(".js") ? "ESModule" : "CompiledWasm",
  contents: readFileSync(join(root, name))
}));
export const ref = modules.map(m => m.type === "ESModule" && m.contents.toString().match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1]).find(Boolean);
assert.ok(ref === "offlinefixture000001");

export function fixtureWorker(bindings, intercept) {
  const options = convertV4MiniflareOptions({
    name: "local-luke", modules, bindings: { ...config.vars, ...bindings },
    compatibilityDate: config.compatibility_date, compatibilityFlags: config.compatibility_flags,
    outboundService: intercept, host: "127.0.0.1", port: 0, cf: false, log: new Log(LogLevel.NONE),
  });
  assert.equal(options.workers[0].dev.outboundService?.type, "fetcher");
  return new Miniflare(options);
}
