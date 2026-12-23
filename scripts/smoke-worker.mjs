import assert from "node:assert/strict";

// This smoke check must never send a write to the live domain.
const origin = "https://lukemap-stage.dowoon-app.workers.dev";
async function check(path, expected = 200, method = "GET") {
  const res = await fetch(origin + path, {
    redirect: "manual", method, signal: AbortSignal.timeout(25000),
  });
  assert.equal(res.status, expected, path);
  assert.match(res.headers.get("x-robots-tag") ?? "", /noindex/, path);
  assert.equal(res.headers.has("set-cookie"), false, path);
  const body = await res.text();
  assert.doesNotMatch(body, /id="__next_error__"/, path);
  console.log(method, path, res.status);
  return body;
}

assert.match(await check("/robots.txt"), /Disallow: \/\s*$/);
for (const path of ["/auth/callback", "/me", "/admin", "/api/cron/shop/1"]) await check(path, 403);
await check("/api/analytics", 403, "POST");
for (const path of ["/", "/korea", "/france", "/church", "/church/history", "/community/blog"]) {
  assert.match(await check(path), /<title>[^<]+<\/title>/);
}
assert.match(await check("/community/shop?tab=all"), /link\.coupang\.com/);
const sitemap = await check("/sitemap.xml");
assert.match(sitemap, /<loc>https:\/\/lukearound\.com\/korea\?event=[^<]+&amp;lang=ko<\/loc>/);
assert.doesNotMatch(sitemap, /&amp;amp;|<loc>[^<]*workers\.dev/);
console.log("Sitemap URLs", sitemap.split("<loc>").length - 1);
