// Cache a detached rendering made with a
// synthetic GET, never the response to a visitor's request. The browser/CDN
// still receive no-store. No request, stream or promise crosses requests.
const paths = new Set(["/korea", "/france", "/church/history"]);
const maxBytes = 1024 * 1024;
const lifetime = 45_000;
const bypass = /^(?:cookie$|authorization$|range$|if-|rsc$|next-|x-(?!forwarded-(?:for|proto)$|real-ip$)|purpose$|sec-purpose$|upgrade$)/i;

function guestDocument(request) {
  if (request.method !== "GET") return;
  const accept = request.headers.get("accept");
  if (accept && accept !== "*/*" && !accept.includes("text/html")) return;
  if (request.headers.get("sec-fetch-dest") && request.headers.get("sec-fetch-dest") !== "document") return;
  if (request.headers.has("pragma") || /no-cache|no-store|max-age=0/i.test(request.headers.get("cache-control") || "")) return;
  for (const name of request.headers.keys()) if (bypass.test(name)) return;
  return true;
}

export function landingUrl(request, preview) {
  const url = new URL(request.url);
  const origin = preview ? "https://lukemap-stage.dowoon-app.workers.dev" : "https://lukearound.com";
  if (!paths.has(url.pathname) || url.href !== origin + url.pathname || !guestDocument(request)) return;
  return url.href;
}

function completeGuestPage(html, locale = "ko") {
  return html.endsWith("</html>") && html.includes('<html lang="' + locale + '"') &&
    html.includes('<main id="main"') &&
    html.includes('\\"initialAccount\\":null') && html.includes('\\"initialIds\\":[]') &&
    !/nonce=|__next_error__|data-dgst=|NEXT_HTTP_ERROR_FALLBACK|NEXT_REDIRECT/i.test(html);
}

// Thousands of event URLs belong in the regional Cache API, never the in-memory Map.
// Use only canonical sitemap paths, preserving the complete event and locale key.
export function eventUrl(request, countryPaths) {
  const url = new URL(request.url);
  if (url.origin !== "https://lukearound.com" || !countryPaths.includes(url.pathname) ||
      !/^\?event=[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}(?:&lang=(?:ko|en|zh-TW))?$/.test(url.search) ||
      url.hash || !guestDocument(request)) return;
  if (!url.searchParams.has("lang")) url.searchParams.set("lang", "ko");
  return url;
}

export function historyUrl(request, published) {
  const url = new URL(request.url);
  if (url.origin !== "https://lukearound.com" || !published.has(url.pathname) ||
      !/^\?lang=(ko|en|zh-TW)$/.test(url.search) || url.hash || !guestDocument(request)) return;
  return url;
}

function cacheableHtml(result) {
  return result.status === 200 && result.body && result.headers.get("content-type")?.startsWith("text/html") &&
    !result.headers.has("set-cookie") && !result.headers.has("content-encoding") &&
    !result.headers.has("location") && !result.headers.get("content-security-policy")?.includes("nonce-") &&
    !(Number(result.headers.get("content-length")) > maxBytes);
}

function privateResponse(result, state) {
  const response = new Response(result.body, result);
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("X-LukeMap-Cache", state);
  return response;
}

export async function renderPublicPage(url, fetchPage, waitUntil, cache, build) {
  const history = url.pathname.startsWith("/church/");
  // Scope the internal key to one build so HTML never references retired JS chunks.
  const key = new Request(url.href + "&__page_build=" + build);
  const hit = await cache.match(key).catch(() => undefined);
  if (hit) return privateResponse(hit, "HIT");
  const result = await fetchPage(new Request(url, { headers: { accept: "text/html" } }));
  if (!cacheableHtml(result) || /noindex/i.test(result.headers.get("x-robots-tag") ?? "")) return result;
  const response = privateResponse(result, "MISS");
  waitUntil(response.clone().arrayBuffer().then(bytes => {
    if (bytes.byteLength > maxBytes) return;
    const html = new TextDecoder().decode(bytes);
    if (url.pathname === "/church/people") {
      if (!html.includes('class="people-results"') || !html.includes('"@type":"ItemList"')) return;
    } else if (url.pathname === "/church/journeys" || url.pathname === "/festivals") {
      if (!html.includes('class="guide-index__results"') || !html.includes('"@type":"ItemList"')) return;
    } else if (history && (!html.includes('<article class="church-history"') ||
        !html.includes('class="church-timeline__year"') || !html.includes('id="church-source-'))) return;
    const incomplete = html.includes('data-schedule="unavailable"') || html.includes('data-calendar-incomplete="true"');
    if (!completeGuestPage(html, url.searchParams.get("lang")) ||
        !html.includes('<link rel="canonical" href="' + url.href.replaceAll("&", "&amp;") + '"') ||
        !html.includes('<meta name="robots" content="index, follow"')) return;
    const headers = new Headers(response.headers);
    for (const name of ["transfer-encoding", "content-length", "connection", "date", "server-timing", "cf-ray", "x-lukemap-cache"]) headers.delete(name);
    // History content ships with the build. Live event data changes independently.
    headers.set("Cache-Control", history ? "public, max-age=86400" : incomplete ? "public, max-age=30" : "public, max-age=120");
    return cache.put(key, new Response(bytes, { headers }));
  }).catch(() => { /* A partial stream or cache failure must not break the page. */ }));
  return response;
}

export function landingRenderer() {
  const pages = new Map();
  return async function render(url, fetchPage, waitUntil) {
    const now = Date.now();
    const hit = pages.get(url);
    if (hit && now < hit.until) {
      const response = new Response(hit.bytes, { headers: hit.headers });
      response.headers.set("X-LukeMap-Cache", "HIT");
      return response;
    }
    pages.delete(url);
    const result = await fetchPage(new Request(url, { headers: { accept: "text/html" } }));
    if (!cacheableHtml(result)) return result;
    const response = privateResponse(result, "MISS");
    const headers = Array.from(response.headers).filter(([key]) => !/^(transfer-encoding|content-length|connection|date|server-timing|cf-ray)$/i.test(key));
    // Do not delay the first visitor while consuming the second stream.
    waitUntil(response.clone().arrayBuffer().then(bytes => {
      if (bytes.byteLength > maxBytes || !completeGuestPage(new TextDecoder().decode(bytes))) return;
      if (Date.now() < now + lifetime && (pages.get(url)?.until ?? 0) < now + lifetime) {
        pages.set(url, { bytes, headers, until: now + lifetime });
      }
    }).catch(() => { /* An interrupted stream is never reusable. */ }));
    return response;
  };
}
