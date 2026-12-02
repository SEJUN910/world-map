import { ImageResponse } from "next/og";
import { getPublicEvent } from "@/lib/event-repository";
import { eventDate, type FestivalEvent } from "@/lib/events";
import { CATEGORY_COLORS, CATEGORY_LABELS } from "@/lib/event-categories";
import { isLocale, translate, type Locale } from "@/lib/i18n";
import { isResizablePoster, LOCAL_POSTER_PATH } from "@/lib/poster-hosts";
import { siteUrl } from "@/lib/site";

// The 1200×630 card shown when an event link is shared (KakaoTalk, Facebook, X …).
// Only posters that may be resized are drawn on it; event pages point unalterable
// posters (KOGL Type 3 TourAPI images, member uploads) at the original instead.
// See .omc/plans/search-and-share.md.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MAX_POSTER_BYTES = 8 * 1024 * 1024;
// A day at the CDN; no long stale window, so a hidden event's card goes away soon.
const CACHE = "public, max-age=86400, s-maxage=86400, stale-while-revalidate=3600";
type Font = { name: string; data: ArrayBuffer; weight: 400 | 700; style: "normal" };

/** Reads at most `limit` bytes; null when the body is larger. */
async function readCapped(response: Response, limit: number): Promise<Uint8Array | null> {
  if (!response.body) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}
/** The poster as a data URL, or null when it is missing, slow, too big or not a JPEG, PNG or GIF. */
async function posterData(poster: string): Promise<string | null> {
  if (!poster || !isResizablePoster(poster)) return null;
  try {
    const url = LOCAL_POSTER_PATH.test(poster) ? new URL(poster, siteUrl) : new URL(poster);
    const response = await fetch(url, { signal: AbortSignal.timeout(4000), redirect: "error" });
    if (!response.ok || Number(response.headers.get("content-length") || 0) > MAX_POSTER_BYTES) { await response.body?.cancel(); return null; }
    const bytes = await readCapped(response, MAX_POSTER_BYTES);
    if (!bytes) return null;
    const type = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? "image/jpeg"
      : bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 ? "image/png"
      : bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38 ? "image/gif" : null;
    if (!type) return null;
    // Shrink to twice the card's poster box (also the only way to draw GIFs, about a fifth of
    // culture.go.kr posters: the renderer cannot read them). sharp ships with Next.js; without
    // it, JPEG and PNG go in as they are and GIF posters get the text-only card.
    try {
      const sharp = (await import("sharp")).default;
      const jpeg = await sharp(bytes, { animated: false, limitInputPixels: 50_000_000 })
        .resize({ width: 720, height: 1020, fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#f1f4f9" }).jpeg({ quality: 85 }).toBuffer();
      return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
    } catch {
      return type === "image/gif" ? null : `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
    }
  } catch {
    return null;
  }
}
/**
 * A Google Fonts subset holding just the card's characters. Loaded here, with a timeout,
 * instead of next/og's silent fallback, which draws empty boxes when the download fails.
 */
async function googleFont(family: string, weight: 400 | 700, text: string): Promise<Font> {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}&text=${encodeURIComponent(text)}`, {
    // An old Safari user agent makes Google serve TTF, which the renderer reads (it cannot read WOFF2).
    headers: { "User-Agent": "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1" },
    signal: AbortSignal.timeout(3000),
  })).text();
  const source = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
  if (!source) throw new Error("No font in the stylesheet");
  const response = await fetch(source, { signal: AbortSignal.timeout(3000) });
  if (!response.ok) throw new Error(`Font download failed: ${response.status}`);
  return { name: family, data: await response.arrayBuffer(), weight, style: "normal" };
}
const clip = (value: string, max: number) => {
  const chars = Array.from(value.replace(/\s+/g, " ").trim());
  return chars.length > max ? `${chars.slice(0, max - 1).join("").trimEnd()}…` : chars.join("");
};

function cardText(event: FestivalEvent, locale: Locale) {
  const t = (key: string) => translate(locale, key);
  const category = event.category || "other";
  return {
    category, label: t(CATEGORY_LABELS[category]), date: t(eventDate(event)), brand: t("루크맵"), host: new URL(siteUrl).host,
    title: clip(event.title, 60),
    place: clip([...new Set([event.venue, event.region].map((value) => (value || "").trim()).filter(Boolean))].join(" · "), 60),
  };
}
function card(text: ReturnType<typeof cardText>, poster: string | null) {
  const title = poster ? clip(text.title, 44) : text.title;
  return <div style={{ display: "flex", width: "100%", height: "100%", background: "#fff", padding: 60, color: "#14213d", backgroundImage: "linear-gradient(#eef4ff 1px, transparent 1px), linear-gradient(90deg, #eef4ff 1px, transparent 1px)", backgroundSize: "60px 60px" }}>
    {poster && <div style={{ display: "flex", width: 360, height: 510, marginRight: 56, borderRadius: 18, background: "#f1f4f9", alignItems: "center", justifyContent: "center", overflow: "hidden", boxShadow: "0 12px 32px rgba(20,33,61,.18)" }}>
      <img src={poster} alt="" width={360} height={510} style={{ objectFit: "contain", width: 360, height: 510 }} />
    </div>}
    <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between" }}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex" }}>
          <div style={{ display: "flex", padding: "8px 22px", borderRadius: 999, background: CATEGORY_COLORS[text.category], color: "#fff", fontSize: 28 }}>{text.label}</div>
        </div>
        {/* Two lines at most (place: one), so the brand line always stays on the card. */}
        <div style={{ display: "block", lineClamp: 2, marginTop: 30, fontSize: Array.from(title).length > 26 ? 50 : 62, lineHeight: 1.22, letterSpacing: -1, fontWeight: 700 }}>{title}</div>
        <div style={{ display: "flex", marginTop: 34, fontSize: 32, color: "#3a4a66" }}>{text.date}</div>
        {text.place && <div style={{ display: "block", lineClamp: 1, marginTop: 12, fontSize: 30, color: "#5b6b86" }}>{text.place}</div>}
      </div>
      <div style={{ display: "flex", alignItems: "center", fontSize: 34, color: "#234c87" }}>
        <span style={{ display: "flex" }}>{text.brand}</span>
        <span style={{ display: "flex", marginLeft: 18, fontSize: 24, color: "#7a8aa5" }}>{text.host}</span>
      </div>
    </div>
  </div>;
}
/** Renders to bytes, so a renderer failure is caught here instead of breaking a 200 mid-stream. */
async function render(element: React.ReactElement, fonts: Font[]) {
  return new Uint8Array(await new ImageResponse(element, { width: 1200, height: 630, fonts }).arrayBuffer());
}
// The plain site card, not cached, when this one cannot be drawn properly.
const fallback = (request: Request) => new Response(null, { status: 307, headers: { Location: new URL("/og", request.url).href, "Cache-Control": "no-store" } });

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  // One cacheable URL per event and language; anything else is sent there, so extra
  // query values cannot skip the CDN cache and make us refetch posters.
  const url = new URL(request.url);
  const lang = url.searchParams.get("lang");
  // Keys Next.js routing may add for the dynamic segment (nxtP…/nxtI…) are not the visitor's.
  const keys = [...url.searchParams.keys()].filter((key) => !/^nxt[PI]/.test(key));
  if (!isLocale(lang) || keys.length !== 1) {
    return new Response(null, { status: 308, headers: { Location: `${url.pathname}?lang=${isLocale(lang) ? lang : "ko"}`, "Cache-Control": CACHE } });
  }
  let event: FestivalEvent | null;
  try { event = await getPublicEvent((await params).id); } catch { return fallback(request); }
  if (!event) return new Response(null, { status: 404 });
  const text = cardText(event, lang);
  const characters = [...new Set(Object.values(text).join("") + "…")].join("");
  let fonts: Font[];
  try {
    // Taiwan: Traditional Chinese first, so shared Han characters take Taiwanese shapes;
    // the Korean font still covers the Korean labels.
    const families = event.countryCode === "tw" ? ["Noto Sans TC", "Noto Sans KR"] : ["Noto Sans KR"];
    fonts = await Promise.all(families.flatMap((family) => [googleFont(family, 400, characters), googleFont(family, 700, characters)]));
  } catch {
    return fallback(request);
  }
  const poster = await posterData(event.poster);
  let png: Uint8Array | null = null;
  for (const image of poster ? [poster, null] : [null]) {
    // A poster the renderer cannot decode (rare JPEG variants) gets a second try without it.
    try { png = await render(card(text, image), fonts); break; } catch { /* next attempt */ }
  }
  if (!png) return fallback(request);
  // A poster that should be on the card but did not arrive (slow source site): retry within the hour.
  const missed = isResizablePoster(event.poster) && !poster;
  return new Response(png as BodyInit, { headers: { "Content-Type": "image/png", "Cache-Control": missed ? "public, max-age=3600, s-maxage=3600" : CACHE } });
}
