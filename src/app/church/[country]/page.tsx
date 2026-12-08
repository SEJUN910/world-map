import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandSwitch } from "@/components/brand-switch";
import { ChurchExplorer, type ChurchTab } from "@/components/church-explorer";
import { ChurchHistoryView } from "@/components/church-history-view";
import { churchCountryPath, churchHistory, countryName, hasChurchMap, historyCountryBySlug } from "@/lib/church-history";
import { CHURCH_HOME, churchBrand } from "@/lib/churches";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { localizedPath, pageMetadata } from "@/lib/seo";

// LukeMap Church country page: Korea, Taiwan and France have history and the church map
// (.omc/plans/christian-map.md); every other country with a history file has its history
// (.omc/plans/church-history-world.md).
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ country: string }>; searchParams: Promise<{ tab?: string; preview?: string; at?: string }> };

function spot(value: unknown) {
  const match = typeof value === "string" ? /^(-?\d{1,2}(?:\.\d{1,7})?),(-?\d{1,3}(?:\.\d{1,7})?)$/.exec(value) : null;
  if (!match) return null;
  const latitude = Number(match[1]), longitude = Number(match[2]);
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const country = historyCountryBySlug((await params).country);
  if (!country) return {};
  const search = await searchParams;
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const history = churchHistory(country.iso, locale, search.preview === "1");
  const name = countryName(country.iso, locale);
  const map = hasChurchMap(country.iso);
  if (!map && !history) return {};
  return pageMetadata({
    title: `${t(map ? "{country} 교회 역사와 교회 지도" : "{country} 개신교 역사", { country: name })} | ${churchBrand(locale)}`,
    description: history?.summary || t("{country}의 개신교 역사와 지금의 이슈, 지도에서 찾는 교회.", { country: name }),
    path: churchCountryPath(country.iso), locale, values: search.tab === "churches" ? { tab: "churches" } : {},
    // Drafts (?preview=1), shared spots and the map tab stay out of search; the history page is the one to index.
    noindex: search.preview === "1" || !!search.at || search.tab === "churches" || !history,
    brand: churchBrand(locale),
  });
}

export default async function ChurchCountryPage({ params, searchParams }: Props) {
  const country = historyCountryBySlug((await params).country);
  if (!country) notFound();
  const search = await searchParams;
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const history = churchHistory(country.iso, locale, search.preview === "1");
  if (hasChurchMap(country.iso)) {
    const at = spot(search.at);
    const tab: ChurchTab = search.tab === "churches" || at || !history ? "churches" : "history";
    return <main id="main"><ChurchExplorer key={country.iso} country={country.iso} history={history} initialTab={tab} at={at} /></main>;
  }
  if (!history) notFound();
  return <main id="main" className="church-home church-country">
    <header className="home-masthead church-home__masthead"><BrandSwitch current="church" /></header>
    <nav className="church-crumbs" aria-label={t("위치")}>
      <Link href={localizedPath(CHURCH_HOME, locale)}>{churchBrand(locale)}</Link> ›{" "}
      <Link href={localizedPath("/church/history", locale)}>{t("세계 개신교 연표")}</Link> ›{" "}
      <span aria-current="page">{countryName(country.iso, locale)}</span>
    </nav>
    <ChurchHistoryView history={history} headingLevel={1} worldLink={localizedPath("/church/history", locale, { continent: country.continent })} />
  </main>;
}
