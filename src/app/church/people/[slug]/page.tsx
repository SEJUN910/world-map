import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RelatedMaps } from "@/components/journey-links";
import { BrandSwitch } from "@/components/brand-switch";
import { StructuredData } from "@/components/structured-data";
import { churchCountryPath, historyPerson } from "@/lib/church-history";
import { CHURCH_HOME, churchBrand } from "@/lib/churches";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { absoluteUrl, breadcrumbJsonLd, localizedPath, pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [locale, { slug }] = await Promise.all([getLocale(), params]);
  const person = historyPerson(slug, locale);
  if (!person) return { robots: { index: false, follow: false } };
  return pageMetadata({
    title: person.name + " (" + (person.approximateBirth ? "c. " : "") + person.years + ") | " + churchBrand(locale),
    description: person.lead, path: person.path, locale, brand: churchBrand(locale),
    image: "/og" + churchCountryPath(person.events[0].iso) + "?lang=" + locale,
  });
}

export default async function PersonPage({ params }: Props) {
  const [locale, t, { slug }] = await Promise.all([getLocale(), getTranslations(), params]);
  const person = historyPerson(slug, locale);
  if (!person) notFound();
  const { path, name, lead, body, years, city, events, sources } = person;
  const url = absoluteUrl(localizedPath(path, locale));
  const trail = [{ name: churchBrand(locale), path: CHURCH_HOME },
    { name: t("세계 개신교 연표"), path: "/church/history" }, { name, path }];
  const [birthDate, deathDate] = years.split("–");
  return <main id="main" className="church-home history-story">
    <StructuredData value={breadcrumbJsonLd(trail, locale)} />
    <StructuredData value={{ "@context": "https://schema.org", "@type": "WebPage", name, url,
      description: lead, inLanguage: locale, dateModified: person.updated,
      mainEntity: { "@type": "Person", name, birthDate: person.approximateBirth ? undefined : birthDate, deathDate, url },
      citation: sources.map(source => source.url) }} />
    <header className="home-masthead church-home__masthead"><BrandSwitch current="church" /></header>
    <nav className="church-crumbs" aria-label={t("위치")}>
      {trail.slice(0, 2).map(item => <span key={item.path}><a href={localizedPath(item.path, locale)}>{item.name}</a> › </span>)}
      <a href={localizedPath("/church/people", locale)}>{t("역사 인물")}</a> › <span aria-current="page">{name}</span>
    </nav>
    <article className="church-history" lang={locale}>
      <header className="story-intro">
        <div className="story-kicker"><span className="church-timeline__year">{person.approximateBirth ? t("{year}년경", { year: birthDate }) + "–" + deathDate : years}</span> / {events[0].country}</div>
        <h1>{name}</h1>
        <p>{lead}</p>
      </header>
      <div className="story-columns">
        <aside className="story-aside">
          <dl>
            <dt>{t("관련 지역 찾기")}</dt>
            <dd><a href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(city)}
              target="_blank" rel="noopener noreferrer">{city} ↗</a></dd>
            <dt>{t("함께 읽을 인물")}</dt>
            {person.related.map(other => <dd key={other.slug}>
              <a href={localizedPath(other.path, locale)}>{other.name[locale]} →</a>
            </dd>)}
          </dl>
        </aside>
        <div className="story-body">
          <section><h2>{t("생애와 활동")}</h2><p>{body}</p></section>
          <RelatedMaps events={events.map(({ event }) => event.anchor.slice(6))} locale={locale} />
          <section>
            <h2>{t("시대 배경과 관련 사건")}</h2>
            {events.map(({ iso, country, event }) => <div key={event.anchor} id={"life-" + event.anchor.slice(6)} className="life-event">
              <a href={localizedPath(churchCountryPath(iso), locale) + "#" + event.anchor}>{country} · {event.year} ↗</a>
              <h3>{event.title}</h3><p>{event.text}</p>
              {event.storyPath && <a className="story-more" href={localizedPath(event.storyPath, locale)}>{t("사건 해설 읽기")} →</a>}
            </div>)}
          </section>
        </div>
      </div>
      <footer className="story-sources">
        <h2>{t("출처")}</h2>
        <ol className="church-sources">{sources.map((source, index) =>
          <li id={"church-source-" + (index + 1)} key={source.url}>
            <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
          </li>)}</ol>
        <p className="church-history__updated">{t("마지막 정리: {date}", { date: person.updated })}</p>
      </footer>
    </article>
  </main>;
}
