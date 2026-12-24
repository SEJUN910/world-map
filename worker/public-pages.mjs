// Fixed Korean landing pages only. Cache a detached rendering made with a
// synthetic GET, never the response to a visitor's request. The browser/CDN
// still receive no-store. No request, stream or promise crosses requests.
const paths = new Set(["/korea", "/france", "/church/history"]);
const maxBytes = 1024 * 1024;
const lifetime = 45_000;
const bypass = /^(?:cookie$|authorization$|range$|if-|rsc$|next-|x-(?!forwarded-(?:for|proto)$|real-ip$)|purpose$|sec-purpose$|upgrade$)/i;

export function landingUrl(request, preview) {
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const origin = preview ? "https://lukemap-stage.dowoon-app.workers.dev" : "https://lukearound.com";
  if (!paths.has(url.pathname) || url.href !== origin + url.pathname) return;
  const accept = request.headers.get("accept");
  if (accept && accept !== "*/*" && !accept.includes("text/html")) return;
  if (request.headers.get("sec-fetch-dest") && request.headers.get("sec-fetch-dest") !== "document") return;
  if (request.headers.has("pragma") || /no-cache|no-store|max-age=0/i.test(request.headers.get("cache-control") || "")) return;
  for (const name of request.headers.keys()) if (bypass.test(name)) return;
  return url.href;
}

function completeGuestPage(html) {
  return html.endsWith("</html>") && html.includes('<html lang="ko"') &&
    html.includes('<main id="main"') &&
    html.includes('\\"initialAccount\\":null') && html.includes('\\"initialIds\\":[]') &&
    !/nonce=|__next_error__|data-dgst=|NEXT_HTTP_ERROR_FALLBACK|NEXT_REDIRECT/i.test(html);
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
    if (result.status !== 200 || !result.body || !result.headers.get("content-type")?.startsWith("text/html") ||
        result.headers.has("set-cookie") || result.headers.has("content-encoding") ||
        result.headers.has("location") || result.headers.get("content-security-policy")?.includes("nonce-") ||
        Number(result.headers.get("content-length")) > maxBytes) return result;
    const response = new Response(result.body, result);
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    response.headers.set("X-LukeMap-Cache", "MISS");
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
