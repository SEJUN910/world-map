import { blockedCrawler } from "../src/lib/crawler-policy.mjs";

// The build and the runtime bindings must agree. A dashboard edit must
// never turn the public test build into a writable application.
export function productionRequest(request, env) {
  const url = new URL(request.url);
  // Keep path and query on the canonical HTTPS origin, even for paths starting with //.
  if (env.NEXT_PUBLIC_SITE_URL === "https://lukearound.com" &&
      (env.LUKEMAP_PHASE === "web" || env.LUKEMAP_PHASE === "live") &&
      ["http://lukearound.com", "http://www.lukearound.com", "https://www.lukearound.com"].includes(url.origin)) {
    url.protocol = "https:";
    url.hostname = "lukearound.com";
    return Response.redirect(url.href, 308);
  }
  if (url.origin !== "https://lukearound.com" || env.NEXT_PUBLIC_SITE_URL !== url.origin ||
      /^\/api\/cron(?:\/|$)/i.test(url.pathname)) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  // Stop before SSR, subrequests and cache lookup. Allow reading the policy itself.
  if (url.pathname !== "/robots.txt" && blockedCrawler(request.headers.get("user-agent"))) {
    return new Response(null, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const headers = new Headers(request.headers);
  headers.set("host", url.host);
  headers.set("x-forwarded-host", url.host);
  headers.set("x-forwarded-proto", "https");
  headers.set("x-vercel-ip-country", request.cf?.country ?? "");
  const ip = request.headers.get("cf-connecting-ip");
  if (ip) headers.set("x-forwarded-for", ip);
  else headers.delete("x-forwarded-for");
  // Only the internal scheduled handler needs a bearer token. The site's
  // authenticated sessions use cookies, which are forwarded unchanged.
  headers.delete("authorization");
  return new Request(request, { headers });
}
