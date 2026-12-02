import { listNewestEvents } from "@/lib/event-repository";
import { eventPath } from "@/lib/events";
import { absoluteUrl, eventDescription, localizedPath } from "@/lib/seo";
import { searchIndexingEnabled } from "@/lib/site";

// Newly added Korean events, for Naver Search Advisor's RSS submission (.omc/plans/search-and-share.md).
export const dynamic = "force-dynamic";
// XML 1.0 forbids most control characters; imported descriptions occasionally carry them.
const xml = (value: string) => value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
  .replace(/[<>&'"]/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[char]!);

export async function GET() {
  if (!searchIndexingEnabled) return new Response(null, { status: 404 });
  const events = await listNewestEvents("kr", 50).catch(() => null);
  if (!events) return new Response(null, { status: 503, headers: { "Retry-After": "600" } });
  const home = absoluteUrl(localizedPath("/korea", "ko"));
  const items = events.map((event) => {
    const link = xml(absoluteUrl(localizedPath(eventPath({ id: event.id, countryCode: "kr" }), "ko")));
    return `<item><title>${xml(event.title)}</title><link>${link}</link><guid isPermaLink="true">${link}</guid>`
      + `<description>${xml(eventDescription(event, 300))}</description><pubDate>${new Date(event.createdAt).toUTCString()}</pubDate></item>`;
  }).join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>루크맵 — 새로 올라온 행사</title><link>${xml(home)}</link>
<description>지도로 만나는 우리 동네 축제와 행사. 새로 올라온 행사를 모았습니다.</description>
<language>ko</language><atom:link href="${xml(absoluteUrl("/rss.xml"))}" rel="self" type="application/rss+xml"/>
${events[0] ? `<lastBuildDate>${new Date(events[0].createdAt).toUTCString()}</lastBuildDate>\n` : ""}${items}
</channel></rss>`;
  return new Response(body, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
