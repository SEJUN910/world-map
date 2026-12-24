import assert from "node:assert/strict";
import { createTestHarness } from "wrangler";

// Exercise the actual bundles in isolated local Workers. Never use global
// fetch here: the production URL is used to check canonical redirects only.
const origin = "https://lukearound.com";
const server = createTestHarness({
  workers: [{ configPath: "./dist-production/server/wrangler.json" }],
});
try {
  await server.listen();
  const worker = server.getWorker();
  const check = async (path, status) => {
    const result = await worker.fetch(new URL(path, origin).href, { redirect: "manual" });
    assert.equal(result.status, status, path);
    console.log("LOCAL", status, path);
    return result;
  };
  const robots = await (await check("/robots.txt", 200)).text();
  assert.match(robots, /^Allow: \/$/m);
  assert.ok(robots.includes(origin + "/sitemap.xml"));
  const html = await check("/church/history", 200);
  assert.equal(html.headers.has("x-robots-tag"), false);
  assert.ok((await html.text()).includes(origin + "/church/history"));
  await check("/api/map-config", 200);
  await check("https://wrong-host.invalid/robots.txt", 404);
  await check("/admin", 404);
  await check("/api/cron/shop/1", 404);
  await check("/api/cron/analytics", 404);
  const cancelled = await check("/auth/callback?error=cancelled", 307);
  assert.equal(cancelled.headers.get("location"), origin + "/auth/error?reason=cancelled");
  assert.match(cancelled.headers.get("cache-control") ?? "", /no-store/);
  const missing = await check("/auth/callback", 307);
  assert.equal(missing.headers.get("location"), origin + "/auth/error?reason=callback");
} finally {
  await server.close();
}
