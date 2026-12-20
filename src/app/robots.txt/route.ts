import { siteUrl, searchIndexingEnabled } from "@/lib/site";

// A route instead of app/robots.ts so it can carry Daum's ownership line, a comment the
// metadata API cannot write. DAUM_WEBMASTER_PIN is the value Daum webmaster tools shows,
// with or without its "#DaumWebMasterTool:" prefix (.omc/plans/search-and-share.md).
export const dynamic = "force-dynamic";
function daumLine(pin = process.env.DAUM_WEBMASTER_PIN) {
  const value = (pin || "").trim().replace(/^#?DaumWebMasterTool:/i, "");
  return /^[\w:+/=.-]{1,200}$/.test(value) ? `#DaumWebMasterTool:${value}\n` : "";
}
export function GET() {
  const rules = searchIndexingEnabled
    ? ["Allow: /", "Disallow: /me/", "Disallow: /admin", "Disallow: /api/", "Disallow: /auth/",
      // Map and list variations that are not separate pages (they carry noindex anyway): crawling
      // every bounds, sort, view, page and search combination only burns server time.
      ...["bounds", "sort", "view", "swipe", "page", "q", "from", "to", "event"].flatMap((name) => [`Disallow: /*?${name}=`, `Disallow: /*&${name}=`])]
    : ["Disallow: /"];
  const body = `${searchIndexingEnabled ? daumLine() : ""}User-Agent: *\n${rules.join("\n")}\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, s-maxage=3600" } });
}
