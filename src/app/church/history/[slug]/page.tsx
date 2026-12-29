import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RelatedMaps } from "@/components/journey-links";
import { BrandSwitch } from "@/components/brand-switch";
import { HistoryPhoto } from "@/components/church-history-view";
import { HistoryAd } from "@/components/history-ad";
import { adSettings, historyAd } from "@/lib/adsense";
import { StructuredData } from "@/components/structured-data";
import { churchCountryPath, hasChurchMap, historyStory } from "@/lib/church-history";
import { CHURCH_HOME, churchBrand } from "@/lib/churches";
import type { Locale } from "@/lib/i18n";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { breadcrumbJsonLd, churchArticleJsonLd, localizedPath, pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
type Story = NonNullable<ReturnType<typeof historyStory>>;

function cover(story: Story, locale: Locale) {
  return story.event.image?.src ?? "/og" + churchCountryPath(story.iso) + "?lang=" + locale;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await getLocale();
  const story = historyStory((await params).slug, locale);
  if (!story) return { robots: { index: false, follow: false } };
  const brand = churchBrand(locale);
  const metadata = pageMetadata({
    title: story.event.title + " (" + story.event.year + ") | " + brand,
    description: story.lead, path: story.path, locale, brand, image: cover(story, locale),
  });
  return { ...metadata, openGraph: { ...metadata.openGraph, type: "article", modifiedTime: story.updated } };
}

function mapLink(story: Story, locale: Locale) {
  const { place } = story.event;
  if (place) {
    const { latitude, longitude } = place;
    if (hasChurchMap(story.iso)) return localizedPath(churchCountryPath(story.iso), locale, {
      tab: "churches", at: latitude + "," + longitude,
    });
    return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`;
  }
  // City-level context is a search, never a marker at an unverified historical address.
  return story.map ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(story.map) : null;
}

export default async function HistoryStoryPage({ params }: Props) {
  const [locale, t, { slug }] = await Promise.all([getLocale(), getTranslations(), params]);
  const story = historyStory(slug, locale);
  if (!story) notFound();
  const { event, country, lead, path, updated } = story;
  const brand = churchBrand(locale);
  const countryPath = churchCountryPath(story.iso);
  const timeline = localizedPath(countryPath, locale) + "#" + event.anchor;
  const location = mapLink(story, locale);
  const ad = historyAd(slug, adSettings);
  const trail = [
    { name: brand, path: CHURCH_HOME }, { name: t("세계 개신교 연표"), path: "/church/history" },
    { name: country, path: countryPath }, { name: event.title, path },
  ];
  const article = churchArticleJsonLd({ title: event.title, description: lead, path, locale, image: cover(story, locale), updated, brand, country });
  return <main id="main" className="church-home history-story">
    <StructuredData value={breadcrumbJsonLd(trail, locale)} />
    <StructuredData value={{ ...article, citation: story.sources.map(source => source.url) }} />
    <header className="home-masthead church-home__masthead"><BrandSwitch current="church" /></header>
    <nav className="church-crumbs" aria-label={t("위치")}>
      {trail.slice(0, 3).map(item => <span key={item.path}><a href={localizedPath(item.path, locale)}>{item.name}</a> › </span>)}
      <span aria-current="page">{t("사건 해설")}</span>
    </nav>
    <article className="church-history" lang={locale}>
      <header className="story-intro">
        <div className="story-kicker"><span className="church-timeline__year">{event.year}</span> / {country}</div>
        <h1>{event.title}</h1>
        <p>{lead}</p>
      </header>
      <div className="story-columns">
        <aside className="story-aside">
          {event.image && <HistoryPhoto image={event.image} />}
          <dl>
            <dt>{t("인물과 단체")}</dt><dd>{story.people}</dd>
            {event.people?.length && <dd className="history-people">{event.people.map(p =>
              <a key={p.path} href={localizedPath(p.path, locale)}>{p.name} →</a>)}</dd>}
            {location && <><dt>{event.place ? t("지도에서 보기") : t("관련 지역 찾기")}</dt>
              <dd><a href={location} target={location.startsWith("https:") ? "_blank" : undefined} rel="noopener noreferrer">
                {event.place?.name ?? story.map} ↗
              </a></dd></>}
          </dl>
        </aside>
        <div className="story-body">
          <section><h2>{t("사건의 배경")}</h2><p>{story.context}</p></section>
          <section><h2>{t("사건의 전개")}</h2><p>{event.text}</p></section>
          <section><h2>{t("이후의 변화")}</h2><p>{story.impact}</p></section>
          <RelatedMaps events={[slug]} locale={locale} />
          <a className="story-return" href={timeline}>← {t("국가별 연표로 돌아가기")}</a>
        </div>
      </div>
      {ad && <HistoryAd key={slug} {...ad} label={t("광고")} />}
      <section className="story-reading">
        <h2>{t("이어 읽을 사건")}</h2>
        <div>{story.related.map(link => <a key={link.path} href={localizedPath(link.path, locale)}>
          <span>{link.year} · {link.country}</span><strong>{link.title} →</strong>
        </a>)}</div>
      </section>
      <footer className="story-sources">
        <h2>{t("출처")}</h2>
        <ol className="church-sources">
          {story.sources.map(source => <li id={"church-source-" + source.id} key={source.id}>
            <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a> · {source.publisher}
          </li>)}
        </ol>
        <p className="church-history__updated">{t("마지막 정리: {date}", { date: updated })}</p>
      </footer>
    </article>
  </main>;
}
