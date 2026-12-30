import type { Metadata } from "next";
import { JourneyLinks } from "@/components/journey-links";
import { findChurchGuides, GuideResults } from "@/components/reading-guide";
import { findMaps } from "@/lib/journey-index";
import Link from "next/link";
import { ShopGuideLink } from "@/components/shop-guide-link";
import { BrandSwitch } from "@/components/brand-switch";
import { TimelineCountries, TimelineRows } from "@/components/world-timeline";
import { centuryOf, worldTimeline } from "@/lib/world-timeline";
import {
  CONTINENT_LABELS, CONTINENTS, HISTORY_TAG_LABELS, HISTORY_TAGS,
  historyPeople, isContinent, isHistoryTag,
} from "@/lib/church-history";
import { CHURCH_HOME, churchBrand } from "@/lib/churches";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { StructuredData } from "@/components/structured-data";
import { breadcrumbJsonLd, localizedPath, pageMetadata } from "@/lib/seo";

// The world timeline of Protestant history (.omc/plans/church-history-world.md): every country's
// events in one list, narrowed by century, tag, continent and words. Plain links and a GET form,
// so each view has its own address and works without JavaScript.
export const dynamic = "force-dynamic";
const PAGE = 80;
type Value = string | string[] | undefined;
type Props = { searchParams: Promise<Record<string, Value>> };

/** A repeated parameter (?q=a&q=b) counts once. */
const one = (value: Value) => (Array.isArray(value) ? value[0] : value) ?? "";
function readSearch(search: Record<string, Value>) {
  const tag = one(search.tag), continent = one(search.continent), century = one(search.century);
  return {
    tag: isHistoryTag(tag) ? tag : null,
    continent: isContinent(continent) ? continent : null,
    century: /^[1-9]\d?$/.test(century) ? Number(century) : null,
    words: one(search.q).trim().slice(0, 60),
    page: Math.max(1, Math.min(1000, Number.parseInt(one(search.page), 10) || 1)),
  };
}
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [t, locale, search] = await Promise.all([getTranslations(), getLocale(), searchParams]);
  // ?lang= is on every link (localizedPath): only real filters and later pages count.
  const { tag, continent, century, words, page } = readSearch(search);
  const filtered = !!(tag || continent || century || words || page > 1);
  return pageMetadata({
    title: `${t("세계 개신교 연표")} | ${churchBrand(locale)}`,
    description: t("나라별 개신교 역사를 연도·주제·대륙으로 모아 봐요. 종교개혁부터 오늘까지, 선교와 부흥, 박해와 성경 번역의 기록."),
    path: "/church/history", locale,
    // Filtered views stay out of search: the plain timeline is the one to index.
    noindex: filtered, brand: churchBrand(locale),
  });
}

export default async function WorldHistoryPage({ searchParams }: Props) {
  const [t, locale, search] = await Promise.all([getTranslations(), getLocale(), searchParams]);
  const { tag, continent, century, words, page: asked } = readSearch(search);

  const { events: all, centuries, countries, byIso } = worldTimeline(locale);
  const needle = words.toLocaleLowerCase(locale);
  const searchFeatures = needle && !tag && !continent && !century && asked === 1;
  const mapMatches = searchFeatures ? findMaps(needle) : [];
  const guideMatches = searchFeatures ? findChurchGuides(needle) : [];
  const people = !tag && !continent && !century && asked === 1 ? historyPeople.filter(person =>
    !needle || Object.values(person.name).some(name => name.toLocaleLowerCase(locale).includes(needle))) : [];
  const personEvents = new Set(needle ? people.flatMap(person => person.events) : []);
  const matches = all.filter((event) => (!tag || event.tags.includes(tag))
    && (!continent || byIso.get(event.country)?.continent === continent)
    && (!century || centuryOf(event.from) <= century && centuryOf(event.to ?? event.from) >= century)
    && (!needle || personEvents.has(event.anchor.slice(6)) || `${event.title} ${event.text} ${byIso.get(event.country)!.link.name}`.toLocaleLowerCase(locale).includes(needle)));
  const pages = Math.max(1, Math.ceil(matches.length / PAGE));
  const page = Math.min(asked, pages);
  const shown = matches.slice((page - 1) * PAGE, page * PAGE);

  const current = { tag: tag ?? undefined, continent: continent ?? undefined, century: century ?? undefined, q: words || undefined };
  const link = (change: Partial<Record<keyof typeof current | "page", string | number | undefined>>) => localizedPath("/church/history", locale, { ...current, page: undefined, ...change });
  const centuryLabel = (value: number) => t("{n}세기", { n: locale === "en" ? ordinal(value) : value });
  const tagLinks = new Map(HISTORY_TAGS.map(name => [name, { name: t(HISTORY_TAG_LABELS[name]), href: link({ tag: name }) }]));
  const countryLinks = countries.filter(item => !continent || item.continent === continent).map(item => item.link);
  const features = !tag && !continent && !century && !words && page === 1 ? all.filter(event => event.storyPath) : [];
  const rows = shown.map((event, index) => {
    // Events spanning centuries belong under the chosen century when filtered.
    const value = century ?? centuryOf(event.from);
    const heading = index === 0 || (!century && value !== centuryOf(shown[index - 1].from));
    const country = byIso.get(event.country)!.link;
    return {
      heading: heading ? centuryLabel(value) : null,
      country: { ...country, href: country.href + "#" + event.anchor },
      story: event.storyPath ? { href: localizedPath(event.storyPath, locale), name: t("사건 해설 읽기") } : null,
      year: event.year, title: event.title, text: event.text, image: event.image,
      tags: event.tags.map(name => tagLinks.get(name)!),
    };
  });

  return <main id="main" className="church-home church-world">
    <StructuredData value={breadcrumbJsonLd([{ name: churchBrand(locale), path: CHURCH_HOME }, { name: t("세계 개신교 연표"), path: "/church/history" }], locale)} />
    <header className="home-masthead church-home__masthead"><BrandSwitch current="church" /></header>
    <nav className="church-crumbs" aria-label={t("위치")}>
      <Link href={localizedPath(CHURCH_HOME, locale)}>{churchBrand(locale)}</Link> › <span aria-current="page">{t("세계 개신교 연표")}</span>
    </nav>
    <section className="church-home__intro">
      <h1>{t("세계 개신교 연표")}</h1>
      <p>{t("{countries}개 나라의 개신교 역사 {events}건을 연도순으로 모았어요. 세기·주제·대륙으로 골라 보세요.", { countries: countries.length, events: all.length })}</p>
    </section>

    <a className="guide-link" href={localizedPath("/church/people", locale)}>
      <strong>{{ ko: "시대와 지역으로 교회사 인물 찾기", en: "Find people by era and place", "zh-TW": "依年代與地區查找教會人物" }[locale]}</strong> →
    </a>
    {features.length > 0 && <JourneyLinks locale={locale} />}
    {mapMatches.length > 0 && <JourneyLinks locale={locale} maps={mapMatches} />}
    {guideMatches.length > 0 && <GuideResults matches={guideMatches} locale={locale} />}
    {features.length > 0 && <details className="story-index">
      <summary>{t("주요 사건 {n}선", { n: features.length })}</summary>
      <div>{features.map(event => <a key={event.anchor} href={localizedPath(event.storyPath!, locale)}>
        <span>{event.year} · {byIso.get(event.country)!.link.name}</span>{event.title}
      </a>)}</div>
    </details>}
    {people.length > 0 && <details className="story-index" id="people" open={!!needle}>
      <summary>{t("인물로 읽는 교회사 ({n}명)", { n: people.length })}</summary>
      <div>{people.map(person => <a key={person.slug} href={localizedPath(person.path, locale)}>
        <span>{person.approximateBirth && "c. "}{person.years} · {person.city}</span>{person.name[locale]}
      </a>)}</div>
    </details>}
    <form className="church-world__search" action="/church/history" method="get" role="search">
      {tag && <input type="hidden" name="tag" value={tag} />}
      {continent && <input type="hidden" name="continent" value={continent} />}
      {century && <input type="hidden" name="century" value={century} />}
      <input type="hidden" name="lang" value={locale} />
      <input type="search" name="q" defaultValue={words} maxLength={60} placeholder={t("나라, 인물, 사건으로 찾기")} aria-label={t("나라, 인물, 사건으로 찾기")} />
      <button type="submit" className="list-view__chip">{t("찾기")}</button>
    </form>

    <div className="church-world__filters">
      <FilterRow label={t("세기")} items={[[t("전체"), link({ century: undefined }), !century], ...centuries.map((value) => [centuryLabel(value), link({ century: value }), century === value] as const)]} />
      <FilterRow label={t("주제")} items={[[t("전체"), link({ tag: undefined }), !tag], ...Array.from(tagLinks, ([name, item]) => [item.name, item.href, tag === name] as const)]} />
      <FilterRow label={t("대륙")} items={[[t("전체"), link({ continent: undefined }), !continent], ...CONTINENTS.map((name) => [t(CONTINENT_LABELS[name]), link({ continent: name }), continent === name] as const)]} />
    </div>

    <p className="church-world__count" role="status">{t("연표")} · {t("{count}건", { count: matches.length.toLocaleString(locale) })}</p>
    {matches.length ? <TimelineRows rows={rows} /> : !mapMatches.length && !people.length && !guideMatches.length && <p className="church-world__empty">{t("조건에 맞는 기록이 없어요.")}</p>}
    {pages > 1 && <nav className="church-world__pages" aria-label={t("페이지")}>
      {page > 1 && <Link className="list-view__chip" href={link({ page: page - 1 })}>← {t("이전")}</Link>}
      <span>{page} / {pages}</span>
      {page < pages && <Link className="list-view__chip" href={link({ page: page + 1 })}>{t("다음")} →</Link>}
    </nav>}

    <section className="church-world__countries">
      <h2>{continent ? t("{continent}의 나라별 역사", { continent: t(CONTINENT_LABELS[continent]) }) : t("나라별 역사")}</h2>
      <TimelineCountries links={countryLinks} />
    </section>
    {locale === "ko" && page === 1 && !tag && !continent && !century && !words && <ShopGuideLink context="history" />}
    <p className="church-home__note">{t("각 나라의 기록은 공개된 자료를 바탕으로 정리했고, 기록마다 출처를 달았어요. 사진은 위키미디어 공용의 자유 이용 사진이에요.")}</p>
  </main>;
}

function FilterRow({ label, items }: { label: string; items: (readonly [string, string, boolean])[] }) {
  return <div className="church-world__filter" role="group" aria-label={label}>
    <span className="church-world__filter-label">{label}</span>
    {items.map(([text, href, active]) => <Link key={href} className="church-tag" href={href} aria-current={active ? "true" : undefined}>{text}</Link>)}
  </div>;
}
