import { Globe } from "@/components/globe";
import { MinimalMasthead } from "@/components/minimal-masthead";
import { unstable_cache } from "next/cache";
import { listEventMapPoints } from "@/lib/event-repository";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { absoluteUrl, brandName, localizedPath, pageMetadata } from "@/lib/seo";
import { StructuredData } from "@/components/structured-data";

export const dynamic = "force-dynamic";
// Every country's markers for the globe (up to 5,000 rows): shared by all visitors for 5 minutes.
const globePoints = unstable_cache(() => listEventMapPoints(), ["globe-points-v1"], { revalidate: 300 });
export async function generateMetadata() { const t = await getTranslations(); return pageMetadata({ title: t("루크맵 — 지도로 만나는 우리 동네 행사"), description: t("작은 동네 행사부터 지역 축제까지. 지도에서 발견하고, 포스터 한 장으로 나누세요."), path: "/", locale: await getLocale() }); }

export default async function Home() {
  const points = await globePoints();
  const locale = await getLocale();
  return (
    <main id="main" className="minimal-home">
      <h1 className="visually-hidden">{brandName(locale)}</h1>
      <StructuredData value={{ "@context": "https://schema.org", "@type": "WebSite", name: "LukeMap", alternateName: ["루크맵", "festiva"], url: absoluteUrl("/"), inLanguage: ["ko", "en", "zh-TW"] }} />
      <noscript><nav className="no-script-countries" aria-label="Countries"><a href={localizedPath("/korea", locale)}>South Korea</a><a href={localizedPath("/taiwan", locale)}>Taiwan</a><a href={localizedPath("/france", locale)}>France</a><a href={localizedPath("/hongkong", locale)}>Hong Kong</a><a href={localizedPath("/thailand", locale)}>Thailand</a><a href={localizedPath("/philippines", locale)}>Philippines</a><a href={localizedPath("/usa", locale)}>United States</a><a href={localizedPath("/japan", locale)}>Japan</a><a href={localizedPath("/vietnam", locale)}>Vietnam</a><a href={localizedPath("/germany", locale)}>Germany</a><a href={localizedPath("/uk", locale)}>United Kingdom</a><a href={localizedPath("/singapore", locale)}>Singapore</a></nav></noscript>
      <MinimalMasthead />
      <Globe points={points} />
    </main>
  );
}
