import { BrandSwitch } from "./brand-switch";
import { StructuredData } from "./structured-data";
import { GuideFinder } from "./guide-finder";
import { churchBrand, CHURCH_HOME } from "@/lib/churches";
import { countries, COUNTRY_CODES } from "@/lib/countries";
import type { Locale } from "@/lib/i18n";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { mapEntries, mapPath, oldTestament, paulGuide, paulRoutes, stopHash, stopReference, topics } from "@/lib/journey-index";
import { guideCountry, guides } from "@/lib/reading-guides";
import { festivalSchedules, scheduleLabel } from "@/lib/festival-schedules";
import type { GuideCard } from "@/lib/guide-search";
import { absoluteUrl, brandName, breadcrumbJsonLd, localizedPath, pageMetadata } from "@/lib/seo";

function intro(church: boolean, locale: Locale) {
  const tr = (ko: string, en: string, zh: string) => ({ ko, en, "zh-TW": zh })[locale];
  return church ? {
    path: "/church/journeys", home: CHURCH_HOME, brand: churchBrand(locale),
    title: tr("성경 지도와 교회사 여행", "Bible maps and church history", "聖經地圖與教會歷史之旅"),
    description: tr("아브라함부터 바울까지 인물의 여정을 따라가 보세요. 한 장소를 검색하면 서로 다른 시대의 이야기를 지도에서 비교할 수 있습니다.",
      "Trace journeys from Abraham to Paul. Look up a place to compare accounts from different eras and open each stop on the map.",
      "從亞伯拉罕到保羅，跟著人物走過各地。搜尋地名，比較不同時代的故事，直接在地圖上查看各站。"),
  } : {
    path: "/festivals", home: "/", brand: brandName(locale),
    title: tr("2027 축제·공연 여행 가이드", "2027 festival and concert guides", "2027 節慶與演出旅行指南"),
    description: tr("한국의 계절 축제, 오키나와 벚꽃, 대만 등불축제와 홍콩 공연을 여행 날짜와 지역에 맞춰 찾아보세요.",
      "Plan a visit to Korea’s seasonal festivals, Okinawa’s cherry blossoms, Taiwan’s lantern celebrations or a concert in Hong Kong.",
      "依旅遊日期和地區探索韓國四季慶典、沖繩櫻花、臺灣燈會和香港音樂會。"),
  };
}

export async function indexMetadata(church: boolean) {
  const locale = await getLocale();
  return pageMetadata({ ...intro(church, locale), locale });
}

function journeyCards(locale: Locale): GuideCard[] {
  const order = [...oldTestament, "jesus", ...paulRoutes.map(route => route.slug)];
  const rank = (slug: string) => order.includes(slug) ? order.indexOf(slug) : order.length;
  const maps = [...mapEntries].sort((a, b) => rank(a.slug) - rank(b.slug));
  return maps.map(map => {
    const href = localizedPath(map.path, locale);
    const group = oldTestament.includes(map.slug) ? "old" : map.stops[0].source.includes("/") ? "new" : "history";
    return { title: map.name[locale], href, terms: topics[map.slug],
      items: map.stops.map((stop, i) => ({ name: stop.name[locale], href: href + stopHash(i),
        label: stopReference(stop, locale), group, terms: stop.name.ko })) };
  });
}

async function readingCards(church: boolean, locale: Locale): Promise<GuideCard[]> {
  const selected = guides.filter(g => g.path.startsWith(church ? "/church/" : "/festivals/"));
  const schedules = await festivalSchedules(selected);
  return selected.map(guide => {
    const href = localizedPath(guide.path, locale);
    return {
      title: guide.title[locale], href, terms: guide.aliases?.join(" "),
      items: guide.sections.map((section, i) => ({
        name: section.heading[locale], label: scheduleLabel(section, locale, schedules.get(section)), href: href + "#stop-" + i,
        group: church ? "reading" : guideCountry(guide, section) ?? "",
        terms: [section.heading.ko, ...(section.places ?? []).map(p => p[locale])].join(" "),
        dates: schedules.get(section)?.dates, pending: schedules.get(section)?.pending, state: schedules.get(section)?.state,
        inProgress: schedules.get(section)?.inProgress,
      })),
    };
  });
}

export async function GuideIndex({ church }: { church: boolean }) {
  const [locale, t] = await Promise.all([getLocale(), getTranslations()]);
  const tr = (ko: string, en: string, zh: string) => ({ ko, en, "zh-TW": zh })[locale];
  const { title, path, home, brand, description } = intro(church, locale);
  const cards = await readingCards(church, locale);
  if (church) {
    cards.unshift(...journeyCards(locale), {
      title: paulGuide.name[locale], href: localizedPath(paulGuide.path, locale),
      items: paulRoutes.map(route => ({ name: route.name[locale], group: "new",
        href: localizedPath(mapPath(route.slug), locale), label: stopReference(route.stops[0], locale) })),
    });
  } else {
    const first = (card: GuideCard) => card.items.flatMap(item => item.state === "ended" ? [] : item.dates?.map(d => d[0]) ?? []).sort()[0] ?? "9999";
    cards.sort((a, b) => first(a).localeCompare(first(b)));
  }
  const groups = church ? {
    old: tr("구약", "Old Testament", "舊約"), new: tr("신약", "New Testament", "新約"),
    history: tr("교회사 지도", "History maps", "教會歷史地圖"), reading: tr("주제별 해설", "Features", "主題解說"),
  } : Object.fromEntries(COUNTRY_CODES.filter(code => cards.some(c => c.items.some(i => i.group === code)))
    .map(code => [code, t(countries[code].name)]));
  const calendar = tr("나라별 축제 달력", "Festival calendars by country", "各地節慶日曆");
  return <main id="main" className="reader-page guide-index" lang={locale}>
    <StructuredData value={breadcrumbJsonLd([{ name: brand, path: home }, { name: title, path }], locale)} />
    <StructuredData value={{ "@context": "https://schema.org", "@type": "ItemList",
      name: title, url: absoluteUrl(localizedPath(path, locale)), numberOfItems: cards.length,
      itemListElement: cards.map((card, index) => ({ "@type": "ListItem", position: index + 1,
        name: card.title, url: absoluteUrl(card.href) })) }} />
    <div className="reading-guide__nav">
      <BrandSwitch current={church ? "church" : "events"} />
      {church ? <a href={localizedPath("/church/history", locale)}>{t("세계 개신교 연표")} →</a>
        : <a href="#calendars">{calendar} ↓</a>}
    </div>
    <header><a href={localizedPath(home, locale)}>← {brand}</a><h1>{title}</h1><p>{description}</p></header>
    {church && <a className="guide-link" href={localizedPath("/church/people", locale)}>
      <strong>{tr("시대별 교회사 인물 찾기", "People in church history by century", "按世紀查找教會人物")}</strong> →
    </a>}
    <a className="guide-link" href={localizedPath(church ? "/play/bible-quiz" : "/play", locale)}>
      <strong>{church ? tr("성경 지도 퀴즈 한 판", "Try the Bible map quiz", "挑戰聖經地圖問答") : tr("여행 발견 · 주말 나들이", "Discover trips and weekend outings", "旅行探索與週末好去處")}</strong> →
    </a>
    {!church && <a className="guide-link" href={localizedPath("/play/trip-finder", locale)}><strong>{tr("내 취향에 맞는 여행지 추천받기","Find a trip that suits your interests","尋找符合偏好的旅行")}</strong> →</a>}
    <a className="guide-link" href={localizedPath(church?"/play/today-in-history":"/play/country-quiz",locale)}><strong>{church?tr("오늘의 역사","Today in history","歷史上的今天"):tr("세계 도시 맞히기","World city quiz","世界城市問答")}</strong> →</a>
    <GuideFinder cards={cards} groups={groups} church={church} locale={locale} />
    {!church && <section id="calendars"><h2>{calendar}</h2><nav className="calendar-countries" aria-label={calendar}>
      {COUNTRY_CODES.map(code => <a key={code} href={localizedPath("/festivals" + countries[code].path, locale)}>
        {t(countries[code].name)}</a>)}
    </nav></section>}
  </main>;
}
