import { notFound } from "next/navigation";
import content from "../../content/reading-guides.json";
import { BrandSwitch } from "@/components/brand-switch";
import { StructuredData } from "@/components/structured-data";
import { CHURCH_HOME, churchBrand } from "@/lib/churches";
import { countries, countryByPath, isCountryCode } from "@/lib/countries";
import { eventPath } from "@/lib/events";
import type { Locale } from "@/lib/i18n";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { absoluteUrl, brandName, breadcrumbJsonLd, localizedPath, pageMetadata } from "@/lib/seo";

type Copy = Record<Locale, string>;
type GuideSection = {
  heading: Copy; summary: Copy; when: string | Copy; pending?: boolean;
  sources: Record<string, string | undefined>; event?: string; eventCountry?: string;
  places?: Copy[]; links?: { name: Copy; path: string }[];
};
type Guide = {
  path: string; updated: string; title: Copy; intro: Copy; tip: Copy; alsoIn?: string[];
  peopleIndex?: boolean; aliases?: string[];
  holyWeek?: { name: Copy; western: string; orthodox: string }[];
  sections: GuideSection[];
};
const guides: Guide[] = content;
const findGuide = (path: string) => guides.find(g => g.path === path);
const normalize = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const churchIndex = guides.filter(g => g.path.startsWith("/church/")).map(guide => ({
  guide, text: [guide.title, guide.intro, ...guide.sections.map(s => s.heading),
    ...(guide.holyWeek ?? []).map(row => row.name)].flatMap(copy => Object.values(copy))
    .concat(guide.aliases ?? []).map(normalize),
}));

export function findChurchGuides(query: string) {
  const words = query.trim().split(/\s+/).map(normalize).filter(Boolean);
  return words.length ? churchIndex.filter(({ text }) => words.every(w => text.some(t => t.includes(w))))
    .map(({ guide }) => {
      if (!guide.peopleIndex) return guide;
      // Ambiguous names such as James should take readers to the full list.
      const matches = guide.sections.filter(s => Object.values(s.heading)
        .some(name => words.every(w => normalize(name).includes(w))));
      if (matches.length !== 1) return guide;
      return { ...guide, path: guide.path + "#stop-" + guide.sections.indexOf(matches[0]) };
    }) : [];
}

const koreaTopics: { label: Copy; items: Record<string, Copy> }[] = [
  { label: { ko: "겨울", en: "Winter", "zh-TW": "冬季" }, items: {
    "winter-ice-2027": { ko: "눈·얼음", en: "Snow & ice", "zh-TW": "冰雪節" },
    "winter-lights-2027": { ko: "빛축제", en: "Winter lights", "zh-TW": "冬季燈節" },
  } },
  { label: { ko: "봄", en: "Spring", "zh-TW": "春季" }, items: {
    "cherry-blossoms-2027": { ko: "벚꽃", en: "Cherry blossoms", "zh-TW": "櫻花" },
    "spring-2027": { ko: "봄 여행", en: "Spring trips", "zh-TW": "春遊" },
    "childrens-day-2027": { ko: "어린이날", en: "Children’s Day", "zh-TW": "兒童節" },
  } },
  { label: { ko: "여름·가을", en: "Summer & fall", "zh-TW": "夏秋" }, items: {
    "summer-water-2027": { ko: "물놀이·해변", en: "Water & beaches", "zh-TW": "戲水與海灘" },
    "autumn-flowers-2027": { ko: "가을꽃", en: "Autumn flowers", "zh-TW": "秋花" },
  } },
  { label: { ko: "야경", en: "At night", "zh-TW": "夜景" }, items: {
    "fireworks-2027": { ko: "전국 불꽃축제", en: "Fireworks", "zh-TW": "煙火節" },
  } },
];

export function GuideLink({ parent, locale, except }: { parent: string; locale: Locale; except?: string }) {
  const matches = guides.filter(g => g.path !== except && (g.path.startsWith(parent + "/") || g.alsoIn?.includes(parent)));
  if (parent === "/festivals/korea") {
    const heading = { ko: "2027 한국 축제 특집", en: "Korea festival guides 2027", "zh-TW": "2027 韓國慶典專題" }[locale];
    const byPath = new Map(matches.map(g => [g.path, g]));
    return <>
      <nav className="festival-topics" aria-label={heading}>
        <strong>{heading}</strong>
        <div>{koreaTopics.map(group => {
          const entries = Object.entries(group.items).flatMap(([slug, title]) => {
            const guide = byPath.get(parent + "/" + slug);
            return guide ? [<a key={slug} href={linkTo(guide.path, locale)} title={guide.title[locale]}>{title[locale]}</a>] : [];
          });
          return entries.length > 0 && <div key={group.label.en}>
            <span>{group.label[locale]}</span>{entries}
          </div>;
        })}</div>
      </nav>
      <GuideResults locale={locale} matches={matches.filter(g => !koreaTopics.some(group => g.path.slice(parent.length + 1) in group.items))} />
    </>;
  }
  return <GuideResults matches={matches} locale={locale} />;
}

export function GuideResults({ matches, locale }: { matches: Guide[]; locale: Locale }) {
  return <>{matches.map(guide => <a key={guide.path} className="guide-link" href={linkTo(guide.path, locale)}>
    <strong>{guide.title[locale]}</strong><span aria-hidden="true">→</span>
  </a>)}</>;
}

export async function readingMetadata(path: string) {
  const guide = findGuide(path);
  if (!guide) notFound();
  const locale = await getLocale();
  const church = path.startsWith("/church/");
  return pageMetadata({ path, locale, title: guide.title[locale], description: guide.intro[locale],
    ...(church ? { brand: churchBrand(locale), image: "/og/church/korea?lang=" + locale } : {}) });
}

function linkTo(target: string, locale: Locale) {
  const [path, hash] = target.split("#");
  return localizedPath(path, locale) + (hash ? "#" + hash : "");
}

export async function ReadingGuide({ path }: { path: string }) {
  const guide = findGuide(path);
  if (!guide) notFound();
  const [locale, t] = await Promise.all([getLocale(), getTranslations()]);
  const tr = (ko: string, en: string, zh: string) => ({ ko, en, "zh-TW": zh })[locale];
  const code = countryByPath("/" + path.split("/")[2]);
  const church = path.startsWith("/church/");
  if (!code && !church) notFound();
  const parent = code
    ? { name: t("{country} 축제·행사 일정", { country: t(countries[code].name) }), path: "/festivals" + countries[code].path }
    : { name: t("세계 개신교 연표"), path: "/church/history" };
  const title = guide.title[locale];
  const intro = guide.intro[locale];
  const root = church ? { name: churchBrand(locale), path: CHURCH_HOME } : { name: brandName(locale), path: "/" };
  const dateLabel = (section: GuideSection) => section.pending
    ? tr("2027 일정 미확인", "2027 dates unconfirmed", "2027 日期待確認")
    : typeof section.when === "string" ? section.when : section.when[locale];
  const route = guide.sections.some(s => s.places);
  const day = guide.holyWeek && new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" });
  const citations = Array.from(new Set(guide.sections.flatMap(section => Object.values(section.sources)).filter(Boolean)));
  return <main id="main" className="reader-page reading-guide">
    <StructuredData value={breadcrumbJsonLd([root, parent, { name: title, path }], locale)} />
    <StructuredData value={{ "@context": "https://schema.org", "@type": "Article", headline: title,
      description: intro, inLanguage: locale, url: absoluteUrl(localizedPath(path, locale)), dateModified: guide.updated, citation: citations }} />
    <div className="reading-guide__nav">
      <BrandSwitch current={church ? "church" : "events"} />
      <a href={localizedPath(parent.path, locale)}>← {parent.name}</a>
    </div>
    <article className={church ? "church-history" : "festival-guide"} lang={locale}>
      <header>
        <small>{tr("자료 확인", "Sources reviewed", "資料查核")} · <time dateTime={guide.updated}>{guide.updated}</time></small>
        <h1>{title}</h1><p>{intro}</p>
      </header>
      {guide.holyWeek && <table className="guide-calendar">
        <caption>{tr("2027년 고난주간과 부활절", "Holy Week and Easter 2027", "2027 年聖週與復活節")}</caption>
        <thead><tr>
          <th scope="col">{tr("절기", "Observance", "節日")}</th>
          <th scope="col">{tr("서방 교회", "Western", "西方教會")}</th>
          <th scope="col">{tr("미국 정교회", "Orthodox", "美國正教會")} (OCA)</th>
        </tr></thead>
        <tbody>{guide.holyWeek.map(row => <tr key={row.western}>
          <th scope="row">{row.name[locale]}</th>
          {[row.western, row.orthodox].map((date, index) => <td key={index}>
            <time dateTime={date}>{day?.format(new Date(date))}</time>
          </td>)}
        </tr>)}</tbody>
      </table>}
      <nav className="reading-guide__index" id="guide-index" data-people={guide.peopleIndex || undefined}
        aria-label={tr("목차", "Contents", "目錄")}>
        {guide.sections.map((section, i) => <a key={i} href={"#stop-" + i}>
          <span className={section.pending ? "guide-pending" : undefined}>{dateLabel(section)}</span><strong>{section.heading[locale]}</strong>
        </a>)}
      </nav>
      <aside>{guide.tip[locale]}</aside>
      {guide.sections.map((section, i) => <section className="reading-guide__entry" key={i} id={"stop-" + i}>
        <span className={section.pending ? "guide-pending" : "church-timeline__year"}>{dateLabel(section)}</span>
        <h2>{section.heading[locale]}</h2>
        {section.places && <ol className="guide-places" aria-label={tr("장소별 지도", "Place maps", "地點地圖")}>
          {section.places.map((place, n) => <li key={place.ko}>
            <a href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(place.ko)} target="_blank" rel="noopener noreferrer">
              {route && <b aria-hidden="true">{n + 1}</b>}{place[locale]} ↗
            </a>
          </li>)}
        </ol>}
        <p>{section.summary[locale]}</p>
        <div className="reading-guide__links">
          {code && section.event && <a href={eventPath({ id: section.event, countryCode: isCountryCode(section.eventCountry) ? section.eventCountry : code }, locale)}>{tr("행사 상세와 지도", "Event details and map", "活動詳情與地圖")} →</a>}
          {section.links?.map(item => <a key={item.path} href={linkTo(item.path, locale)}>{item.name[locale]} →</a>)}
        </div>
        <div className="reading-guide__sources" id={"church-source-" + i}>
          {t("출처")}{Object.entries(section.sources).map(([name, href]) => <a key={name} href={href}>{name} ↗</a>)}
        </div>
        {guide.peopleIndex && <a className="guide-return" href="#guide-index">↑ {tr("제자 명단", "List of disciples", "門徒名單")}</a>}
      </section>)}
      <footer>
        {guide.alsoIn?.map(path => {
          const country = countryByPath(path.slice("/festivals".length));
          return country && <a key={path} href={localizedPath(path, locale)}>{t("{country} 축제·행사 일정", { country: t(countries[country].name) })} →</a>;
        })}
        <a href={localizedPath(parent.path, locale)}>← {parent.name}</a>
        {church && <GuideLink parent="/church/journeys" locale={locale} except={path} />}
        {code && <GuideLink parent={parent.path} locale={locale} except={path} />}
      </footer>
    </article>
  </main>;
}
