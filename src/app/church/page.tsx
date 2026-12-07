import type { Metadata } from "next";
import Link from "next/link";
import { unstable_cache } from "next/cache";
import { BrandSwitch } from "@/components/brand-switch";
import { churchHistory } from "@/lib/church-history";
import { CHURCH_COUNTRIES, CHURCH_HOME, CHURCH_PATHS, churchBrand, type ChurchCountry } from "@/lib/churches";
import { countries } from "@/lib/countries";
import { publicClient } from "@/lib/event-repository";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { localizedPath, pageMetadata } from "@/lib/seo";

// LukeMap Church home (.omc/plans/christian-map.md): one card per country.
export const dynamic = "force-dynamic";

// Church counts change weekly (import) or on an approval: an hour is fine.
const churchCounts = unstable_cache(async (): Promise<Record<ChurchCountry, number | null>> => {
  const client = publicClient();
  const counts = await Promise.all(CHURCH_COUNTRIES.map(async (country) => {
    const { count, error } = await client.from("churches").select("id", { count: "exact", head: true }).eq("country_code", country).eq("status", "published");
    return error ? null : count;
  }));
  return Object.fromEntries(CHURCH_COUNTRIES.map((country, index) => [country, counts[index]])) as Record<ChurchCountry, number | null>;
}, ["church-counts"], { revalidate: 3600, tags: ["churches"] });

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  return pageMetadata({
    title: `${churchBrand(locale)} — ${t("나라별 교회 역사와 교회 지도")}`,
    description: t("한국, 대만, 프랑스의 개신교 역사와 지금의 이슈를 읽고, 지도에서 교회를 찾아보세요."),
    path: CHURCH_HOME, locale, brand: churchBrand(locale),
  });
}

export default async function ChurchHome() {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const counts = await churchCounts().catch(() => null);
  return <main id="main" className="church-home">
    <header className="home-masthead church-home__masthead"><BrandSwitch current="church" /></header>
    <section className="church-home__intro">
      <h1>{t("나라별 교회 역사와 교회 지도")}</h1>
      <p>{t("그 나라에 복음이 어떻게 들어왔고 지금 교회는 어떤지 읽고, 지도에서 가까운 교회를 찾아보세요.")}</p>
    </section>
    <ul className="church-home__countries">
      {CHURCH_COUNTRIES.map((country) => {
        const history = churchHistory(country, locale);
        const count = counts?.[country];
        return <li key={country} className="church-card">
          <h2><Link href={localizedPath(CHURCH_PATHS[country], locale)}>{t(countries[country].name)}</Link></h2>
          <p className="church-card__summary">{history?.summary ?? t("교회 역사를 정리하고 있어요.")}</p>
          {typeof count === "number" && <p className="church-card__count">{t("지도에 교회 {count}곳", { count: count.toLocaleString(locale) })}</p>}
          <div className="church-card__links">
            {history && <Link className="list-view__chip" href={localizedPath(CHURCH_PATHS[country], locale)}>{t("역사·이슈 읽기")}</Link>}
            <Link className="list-view__chip" href={localizedPath(CHURCH_PATHS[country], locale, { tab: "churches" })}>{t("교회 찾기")}</Link>
          </div>
        </li>;
      })}
    </ul>
    <p className="church-home__note">{t("교회 정보는 OpenStreetMap과 교회가 직접 보내준 정보로 만들어요. 우리 교회가 없다면 나라 페이지의 \"교회 찾기\"에서 등록해 주세요.")}</p>
  </main>;
}
