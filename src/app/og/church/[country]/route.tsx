import { ImageResponse } from "next/og";
import { CONTINENT_COLORS } from "@/lib/church-globe";
import { churchBrand } from "@/lib/churches";
import { churchHistory, countryName, historyCountryBySlug } from "@/lib/church-history";
import { isLocale, translate, type Locale } from "@/lib/i18n";
import { googleFont, type OgFont } from "@/lib/og-font";
import { siteUrl } from "@/lib/site";

// The 1200×630 card shown when a LukeMap Church country page is shared (KakaoTalk, Facebook, X …):
// the country's name, its continent's colour and the year its Protestant history starts.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const KIND: Record<Locale, string> = { ko: "개신교 역사", en: "Protestant history", "zh-TW": "基督新教歷史" };
const CACHE = "public, max-age=86400, s-maxage=86400, stale-while-revalidate=3600";

function cardText(iso: string, continent: string, locale: Locale) {
  const t = (key: string) => translate(locale, key);
  const history = churchHistory(iso, locale);
  return {
    name: countryName(iso, locale),
    kind: KIND[locale],
    continent: t(CONTINENT_COLORS[continent]?.name ?? "아시아"),
    since: history?.firstYear ? `${history.firstYear} ~` : "",
    brand: churchBrand(locale), host: new URL(siteUrl).host,
  };
}
function card(text: ReturnType<typeof cardText>, color: string, active: string) {
  return <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: "#fff", color: "#14213d", padding: 64, borderTop: `20px solid ${color}` }}>
    <div style={{ display: "flex" }}>
      <div style={{ display: "flex", padding: "8px 24px", borderRadius: 999, background: color, color: "#14213d", fontSize: 30, fontWeight: 700 }}>{text.continent}</div>
    </div>
    <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>
      <div style={{ display: "block", lineClamp: 2, fontSize: Array.from(text.name).length > 14 ? 84 : 124, lineHeight: 1.1, fontWeight: 700, letterSpacing: -2 }}>{text.name}</div>
      <div style={{ display: "flex", marginTop: 26, fontSize: 52, color: active, fontWeight: 700 }}>{text.kind}</div>
      {text.since && <div style={{ display: "flex", marginTop: 14, fontSize: 40, color: "#5b6b86" }}>{text.since}</div>}
    </div>
    <div style={{ display: "flex", alignItems: "center", fontSize: 36, color: "#234c87" }}>
      <span style={{ display: "flex" }}>{text.brand}</span>
      <span style={{ display: "flex", marginLeft: 18, fontSize: 26, color: "#7a8aa5" }}>{text.host}</span>
    </div>
  </div>;
}
async function render(element: React.ReactElement, fonts: OgFont[]) {
  return new Uint8Array(await new ImageResponse(element, { width: 1200, height: 630, fonts }).arrayBuffer());
}
// The plain site card, not cached, when this one cannot be drawn properly.
const fallback = (request: Request) => new Response(null, { status: 307, headers: { Location: new URL("/og", request.url).href, "Cache-Control": "no-store" } });

export async function GET(request: Request, { params }: { params: Promise<{ country: string }> }) {
  // One cacheable URL per country and language; anything else is sent there.
  const url = new URL(request.url);
  const lang = url.searchParams.get("lang");
  const keys = [...url.searchParams.keys()].filter((key) => !/^nxt[PI]/.test(key));
  if (!isLocale(lang) || keys.length !== 1) {
    return new Response(null, { status: 308, headers: { Location: `${url.pathname}?lang=${isLocale(lang) ? lang : "ko"}`, "Cache-Control": CACHE } });
  }
  const country = historyCountryBySlug((await params).country);
  if (!country) return new Response(null, { status: 404 });
  const text = cardText(country.iso, country.continent, lang);
  const colors = CONTINENT_COLORS[country.continent] ?? CONTINENT_COLORS.asia;
  const characters = [...new Set(Object.values(text).join("") + "…~")].join("");
  let fonts: OgFont[];
  try {
    // Traditional Chinese first, so shared Han characters take Taiwanese shapes; the Korean font covers the rest.
    const families = lang === "zh-TW" ? ["Noto Sans TC", "Noto Sans KR"] : ["Noto Sans KR"];
    fonts = await Promise.all(families.flatMap((family) => [googleFont(family, 400, characters), googleFont(family, 700, characters)]));
  } catch {
    return fallback(request);
  }
  let png: Uint8Array;
  try { png = await render(card(text, colors.base, colors.active), fonts); } catch { return fallback(request); }
  return new Response(png as BodyInit, { headers: { "Content-Type": "image/png", "Cache-Control": CACHE } });
}
