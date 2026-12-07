import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChurchExplorer, type ChurchTab } from "@/components/church-explorer";
import { churchHistory } from "@/lib/church-history";
import { CHURCH_PATHS, churchBrand, churchCountryBySlug } from "@/lib/churches";
import { countries } from "@/lib/countries";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";

// LukeMap Church country page (.omc/plans/christian-map.md): history and the church map.
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ country: string }>; searchParams: Promise<{ tab?: string; preview?: string; at?: string }> };

function spot(value: unknown) {
  const match = typeof value === "string" ? /^(-?\d{1,2}(?:\.\d{1,7})?),(-?\d{1,3}(?:\.\d{1,7})?)$/.exec(value) : null;
  if (!match) return null;
  const latitude = Number(match[1]), longitude = Number(match[2]);
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const country = churchCountryBySlug((await params).country);
  if (!country) return {};
  const search = await searchParams;
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const history = churchHistory(country, locale, search.preview === "1");
  const name = t(countries[country].name);
  return pageMetadata({
    title: `${t("{country} 교회 역사와 교회 지도", { country: name })} | ${churchBrand(locale)}`,
    description: history?.summary || t("{country}의 개신교 역사와 지금의 이슈, 지도에서 찾는 교회.", { country: name }),
    path: CHURCH_PATHS[country], locale, values: search.tab === "churches" ? { tab: "churches" } : {},
    // Drafts (?preview=1), shared spots and the map tab stay out of search; the history page is the one to index.
    noindex: search.preview === "1" || !!search.at || search.tab === "churches" || !history,
    brand: churchBrand(locale),
  });
}

export default async function ChurchCountryPage({ params, searchParams }: Props) {
  const country = churchCountryBySlug((await params).country);
  if (!country) notFound();
  const search = await searchParams;
  const locale = await getLocale();
  const history = churchHistory(country, locale, search.preview === "1");
  const at = spot(search.at);
  const tab: ChurchTab = search.tab === "churches" || at || !history ? "churches" : "history";
  return <main id="main"><ChurchExplorer key={country} country={country} history={history} initialTab={tab} at={at} /></main>;
}
