import { adSettings, sellerRecord } from "@/lib/adsense";
import { searchIndexingEnabled } from "@/lib/site";

export function GET() {
  const line = searchIndexingEnabled && sellerRecord(adSettings);
  return new Response(line || null, {
    status: line ? 200 : 404,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": line ? "public, max-age=3600" : "no-store" },
  });
}
