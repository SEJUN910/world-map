import { notFound } from "next/navigation";
import guides from "../../content/reading-guides.json";
import { BrandSwitch } from "@/components/brand-switch";
import { StructuredData } from "@/components/structured-data";
import { CHURCH_HOME, churchBrand } from "@/lib/churches";
import { countries, countryByPath } from "@/lib/countries";
import { eventPath } from "@/lib/events";
import type { Locale } from "@/lib/i18n";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { absoluteUrl, brandName, breadcrumbJsonLd, localizedPath, pageMetadata } from "@/lib/seo";

const findGuide = (path: string) => guides.find(g => g.path === path);
export function GuideLink({ parent, locale }: { parent: string; locale: Locale }) {
  const guide = guides.find(g => g.path.startsWith(parent + "/"));
  return guide ? <a className="guide-link" href={localizedPath(guide.path, locale)}>
    <strong>{guide.title[locale]}</strong><span aria-hidden="true">→</span>
  </a> : null;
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
      <nav className="reading-guide__index" aria-label={tr("목차", "Contents", "目錄")}>
        {guide.sections.map((section, i) => <a key={i} href={"#stop-" + i}>
          <span>{section.when}</span><strong>{section.heading[locale]}</strong>
        </a>)}
      </nav>
      <aside>{guide.tip[locale]}</aside>
      {guide.sections.map((section, i) => <section className="reading-guide__entry" key={i} id={"stop-" + i}>
        <span className="church-timeline__year">{section.when}</span>
        <h2>{section.heading[locale]}</h2><p>{section.summary[locale]}</p>
        <div className="reading-guide__links">
          {code && "event" in section && <a href={eventPath({ id: section.event, countryCode: code }, locale)}>{tr("행사 상세와 지도", "Event details and map", "活動詳情與地圖")} →</a>}
          {"links" in section && section.links.map(item => <a key={item.path} href={linkTo(item.path, locale)}>{item.name[locale]} →</a>)}
        </div>
        <div className="reading-guide__sources" id={"church-source-" + i}>
          {t("출처")}{Object.entries(section.sources).map(([name, href]) => <a key={name} href={href}>{name} ↗</a>)}
        </div>
      </section>)}
      <footer><a href={localizedPath(parent.path, locale)}>← {parent.name}</a></footer>
    </article>
  </main>;
}
