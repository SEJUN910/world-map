import { BrandSwitch } from "@/components/brand-switch";
import { PeopleFinder, type Life } from "@/components/people-finder";
import { StructuredData } from "@/components/structured-data";
import { churchHistory, countryName, historyPeople } from "@/lib/church-history";
import { CHURCH_HOME, churchBrand } from "@/lib/churches";
import type { Locale } from "@/lib/i18n";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { absoluteUrl, breadcrumbJsonLd, localizedPath, pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
const path = "/church/people";
const intro = (locale: Locale) => ({
  title: { ko: "시대별로 만나는 세계 교회사 인물", en: "People in church history by century", "zh-TW": "按世紀探索教會歷史人物" }[locale],
  description: {
    ko: "종교개혁부터 한국의 성경 번역까지, 인물의 생애와 그 시대의 사건을 함께 읽어 보세요. 생몰년과 겹치는 세기, 사건에 등장하는 지역으로 찾을 수 있습니다.",
    en: "Explore lives from the Reformation to Bible translation in Korea. Filter by the centuries people lived through and the places in the historical accounts.",
    "zh-TW": "從宗教改革到韓國的聖經翻譯，對照人物生平與時代背景。可依人物生存的世紀和歷史事件所在地篩選。",
  }[locale],
});

export async function generateMetadata() {
  const locale = await getLocale();
  return pageMetadata({ ...intro(locale), path, locale, brand: churchBrand(locale), image: "/og/church/korea?lang=" + locale });
}

export default async function PeoplePage() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations()]);
  const { title, description } = intro(locale);
  const events = new Map<string, { country: string; name: string; year: string }>();
  const regions = new Set(historyPeople.flatMap(p => p.events.map(key => key.slice(0, 2))));
  for (const iso of regions) {
    for (const e of churchHistory(iso, locale)?.events ?? []) {
      events.set(e.anchor.slice(6), { country: countryName(iso, locale), name: e.title, year: e.year });
    }
  }
  const people: Life[] = historyPeople.map(person => {
    const href = localizedPath(person.path, locale);
    const [birth, death] = person.years.split("–").map(Number);
    return { birth, death, href, name: person.name[locale], names: Object.values(person.name), city: person.city,
      years: person.approximateBirth ? t("{year}년경", { year: String(birth) }) + "–" + death : person.years,
      events: person.events.flatMap(key => {
        const item = events.get(key);
        return item ? [{ ...item, href: href + "#life-" + key }] : [];
      }) };
  });
  return <main id="main" className="reader-page guide-index" lang={locale}>
    <StructuredData value={breadcrumbJsonLd([{ name: churchBrand(locale), path: CHURCH_HOME }, { name: title, path }], locale)} />
    <StructuredData value={{ "@context": "https://schema.org", "@type": "ItemList", name: title,
      url: absoluteUrl(localizedPath(path, locale)), numberOfItems: people.length,
      itemListElement: people.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.name, url: absoluteUrl(p.href) })) }} />
    <div className="reading-guide__nav"><BrandSwitch current="church" />
      <a href={localizedPath("/church/history", locale)}>{t("세계 개신교 연표")} →</a>
    </div>
    <header><a href={localizedPath(CHURCH_HOME, locale)}>← {churchBrand(locale)}</a><h1>{title}</h1><p>{description}</p></header>
    <PeopleFinder people={people} locale={locale} />
  </main>;
}
