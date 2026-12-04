import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import { DartGame } from "@/components/dart-game";
import { countries, isCountryCode, type CountryCode } from "@/lib/countries";
import { getRegions, listDartPoints } from "@/lib/event-repository";
import { todayInCountry } from "@/lib/events";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";

// "지도 다트 던지기" (.omc/plans/map-dart.md): a full-screen game page, made to be shown on one
// screen and played together. The site header and footer are left out (src/components/site-chrome.tsx).
export const dynamic = "force-dynamic";
// The same few hundred points for everyone: kept 10 minutes per country and day.
const dartPoints = unstable_cache((country: CountryCode, day: string) => { void day; return listDartPoints(country); }, ["dart-points"], { revalidate: 600 });
type Search = { country?: string; region?: string; category?: string; when?: string; at?: string };
type Props = { searchParams: Promise<Search> };
const CATEGORIES = ["festival", "exhibition", "performance"] as const;
function options(search: Search) {
  const country: CountryCode = isCountryCode(search.country) ? search.country : "kr";
  const text = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
  const category: "" | (typeof CATEGORIES)[number] = CATEGORIES.find((item) => item === search.category) ?? "";
  return { country, region: country === "kr" ? text(search.region, 40) : "", category, weekend: search.when === "weekend", at: text(search.at, 40) };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const value = options(await searchParams);
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  return pageMetadata({
    title: t("지도 다트 던지기 — 루크맵"),
    description: t("지도에 다트를 던져 꽂힌 곳 근처의 축제와 행사를 찾아보세요. 친구들과 한 화면에서 같이 즐겨요."),
    path: "/dart", locale, values: value.country === "kr" ? {} : { country: value.country },
    noindex: !!(value.at || value.region || value.category || value.weekend),
  });
}

export default async function DartPage({ searchParams }: Props) {
  const value = options(await searchParams);
  const [points, regions] = await Promise.all([
    dartPoints(value.country, todayInCountry(value.country)).catch((error) => { console.error(error); return null; }),
    value.country === "kr" ? getRegions("kr").catch(() => []) : Promise.resolve([]),
  ]);
  const region = regions.some((item) => item.code === value.region) ? value.region : "";
  return <DartGame key={value.country} country={value.country} points={points} regions={regions}
    initial={{ region, category: value.category, weekend: value.weekend, at: value.at }} backHref={countries[value.country].path} />;
}
