// The build and the runtime bindings must agree. A dashboard edit must
// never turn the public test build into a writable application.
export function productionRequest(request, env) {
  const url = new URL(request.url);
  if (url.origin !== "https://lukearound.com" || env.NEXT_PUBLIC_SITE_URL !== url.origin ||
      /^\/api\/cron(?:\/|$)/i.test(url.pathname)) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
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
