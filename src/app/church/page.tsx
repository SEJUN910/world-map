import type { Metadata } from "next";
import Link from "next/link";
import { unstable_cache } from "next/cache";
import { JourneyLinks } from "@/components/journey-links";
import { BrandSwitch } from "@/components/brand-switch";
import { ChurchGlobe } from "@/components/church-globe";
import type { GlobeCountry } from "@/lib/church-globe";
import { CONTINENT_LABELS, CONTINENTS, churchCountryPath, churchHistory, countryName, hasChurchMap, historyCountry, historyIsos } from "@/lib/church-history";
import { COMMUNITY_BRAND } from "@/lib/shop";
import { CHURCH_COUNTRIES, CHURCH_DOT_COUNTRIES, CHURCH_HOME, CHURCH_PATHS, churchBrand, hasChurchDots, type ChurchCountry } from "@/lib/churches";
import { publicClient } from "@/lib/event-repository";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { localizedPath, pageMetadata } from "@/lib/seo";

// LukeMap Church home (.omc/plans/christian-map.md): the globe of countries with a history
// (.omc/plans/church-globe.md), then a card per church-map country, the world timeline and every
// country's history by continent (.omc/plans/church-history-world.md).
export const dynamic = "force-dynamic";
const SHOP_SEASONS_TITLE = { ko: "교회 시즌별 추천템", en: "Church season picks", "zh-TW": "教會節期推薦好物" } as const;
const SHOP_SEASONS_NOTE = { ko: "대림절부터 추수감사절까지, 시즌마다 교회와 교회 학교에서 쓰는 것들을 룩픽에 모아 두었어요.", en: "What churches and Sunday schools use each season, from Advent to Thanksgiving, in LOOKPICK.", "zh-TW": "從將臨期到感恩節，教會與主日學每個節期用得到的東西，都整理在 LOOKPICK。" } as const;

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
    description: t("세계 여러 나라의 개신교 역사와 지금의 이슈를 읽고, 한국·대만·프랑스는 지도에서 교회를 찾아보세요."),
    path: CHURCH_HOME, locale, brand: churchBrand(locale),
  });
}

export default async function ChurchHome() {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const counts = await churchCounts().catch(() => null);
  const histories = historyIsos();
  // Sorted here, so the globe's country list is the same on the server and in the browser.
  const byName = new Intl.Collator(locale).compare;
  const globe: GlobeCountry[] = [...new Set<string>([...histories, ...CHURCH_COUNTRIES, ...CHURCH_DOT_COUNTRIES])].map((iso) => ({
    iso, name: countryName(iso, locale), continent: historyCountry(iso)?.continent ?? "asia", path: localizedPath(churchCountryPath(iso), locale), history: histories.includes(iso),
    ...(hasChurchMap(iso) ? { churches: localizedPath(CHURCH_PATHS[iso], locale, { tab: "churches" }), explorer: true } : hasChurchDots(iso) ? { churches: localizedPath(churchCountryPath(iso), locale) } : {}),
  })).sort((a, b) => byName(a.name, b.name));
  return <main id="main" className="church-home">
    <header className="home-masthead church-home__masthead"><BrandSwitch current="church" /></header>
    <section className="church-home__intro">
      <h1>{t("나라별 교회 역사와 교회 지도")}</h1>
      <p>{t("그 나라에 복음이 어떻게 들어왔고 지금 교회는 어떤지 읽고, 지도에서 가까운 교회를 찾아보세요.")}</p>
    </section>
    <ChurchGlobe countries={globe} />
    <ul className="church-home__countries">
      {CHURCH_COUNTRIES.map((country) => {
        const history = churchHistory(country, locale);
        const count = counts?.[country];
        return <li key={country} className="church-card">
          <h2><Link href={localizedPath(CHURCH_PATHS[country], locale)}>{countryName(country, locale)}</Link></h2>
          <p className="church-card__summary">{history?.summary ?? t("교회 역사를 정리하고 있어요.")}</p>
          {typeof count === "number" && <p className="church-card__count">{t("지도에 교회 {count}곳", { count: count.toLocaleString(locale) })}</p>}
          <div className="church-card__links">
            {history && <Link className="list-view__chip" href={localizedPath(CHURCH_PATHS[country], locale)}>{t("역사·이슈 읽기")}</Link>}
            <Link className="list-view__chip" href={localizedPath(CHURCH_PATHS[country], locale, { tab: "churches" })}>{t("교회 찾기")}</Link>
          </div>
        </li>;
      })}
    </ul>
    <section className="church-home__world">
      <h2>{t("세계 개신교 연표")}</h2>
      <p>{t("{countries}개 나라의 개신교 역사를 연도·주제·대륙으로 모아 봐요.", { countries: histories.length })}</p>
      <Link className="list-view__chip" href={localizedPath("/church/history", locale)}>{t("연표 보기")} →</Link>
    </section>
    <a className="guide-link" href={localizedPath("/church/people", locale)}>
      <strong>{{ ko: "교회사 인물과 시대별 사건", en: "People and events by century", "zh-TW": "按世紀探索人物與事件" }[locale]}</strong> →
    </a>
    <a className="guide-link" href={localizedPath("/play/bible-quiz", locale)}><strong>{{ko:"1분 성경 지도 퀴즈",en:"One-minute Bible map quiz","zh-TW":"一分鐘聖經地圖問答"}[locale]}</strong> →</a>
    <JourneyLinks locale={locale} />
    <section className="church-home__picks">
      <h2>{SHOP_SEASONS_TITLE[locale]}</h2>
      <p>{SHOP_SEASONS_NOTE[locale]}</p>
      <Link className="list-view__chip" href={localizedPath("/community/shop", locale, { tab: "season" })}>{COMMUNITY_BRAND[locale]} →</Link>
    </section>
    <section className="church-world__countries church-home__index">
      <h2>{t("나라별 역사")}</h2>
      {CONTINENTS.map((continent) => {
        const list = histories.filter((iso) => historyCountry(iso)?.continent === continent).sort((a, b) => countryName(a, locale).localeCompare(countryName(b, locale), locale));
        if (!list.length) return null;
        return <div key={continent}>
          <h3>{t(CONTINENT_LABELS[continent])}</h3>
          <ul>{list.map((iso) => {
            const first = churchHistory(iso, locale)?.firstYear;
            return <li key={iso}><Link href={localizedPath(churchCountryPath(iso), locale)}>{countryName(iso, locale)}</Link>{first ? <span>{` ${first}~`}</span> : null}</li>;
          })}</ul>
        </div>;
      })}
    </section>
    <p className="church-home__note">{t("교회 정보는 OpenStreetMap과 교회가 직접 보내준 정보로 만들어요. 우리 교회가 없다면 나라 페이지의 \"교회 찾기\"에서 등록해 주세요.")}</p>
  </main>;
}
