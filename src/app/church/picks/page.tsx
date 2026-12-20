import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { BrandSwitch } from "@/components/brand-switch";
import { StructuredData } from "@/components/structured-data";
import { DISCLOSURES, MARKETS, MARKET_LABELS, PICK_COPY, SEASON_LABELS, isMarket, marketFor, offerFor, rangeLabel, seasonsFrom, type Market } from "@/lib/church-picks";
import { PICKS_BY_SEASON, PICK_AFFILIATES } from "@/lib/church-picks-data";
import { CHURCH_HOME, churchBrand } from "@/lib/churches";
import { getLocale } from "@/lib/i18n/server";
import { breadcrumbJsonLd, localizedPath, pageMetadata } from "@/lib/seo";

// LukeMap Church seasonal picks (docs/WORK_LOG.md, 2026-12-20): every season of the church year from
// today's, each with hand-picked items and one shop per visitor (country, then language; ?shop= picks
// another). Plain links, so it works without JavaScript.
export const dynamic = "force-dynamic";
const PATH = "/church/picks";
type Props = { searchParams: Promise<{ shop?: string | string[] }> };
const fill = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (match, name: string) => values[name] ?? match);

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ title: `${PICK_COPY.title[locale]} | ${churchBrand(locale)}`, description: PICK_COPY.intro[locale], path: PATH, locale, brand: churchBrand(locale) });
}

export default async function ChurchPicks({ searchParams }: Props) {
  const [locale, search, requestHeaders] = await Promise.all([getLocale(), searchParams, headers()]);
  const asked = Array.isArray(search.shop) ? search.shop[0] : search.shop;
  const market: Market = isMarket(asked) ? asked : marketFor(requestHeaders.get("x-vercel-ip-country"), locale);
  const seasons = seasonsFrom(new Date(), market);
  const others = MARKETS.filter((other) => other !== market);
  const offers = seasons.map(({ season }) => PICKS_BY_SEASON[season].map((item) => ({ item, main: offerFor(item, market, PICK_AFFILIATES), rest: others.map((other) => offerFor(item, other, PICK_AFFILIATES)) })));
  // A program's disclosure shows whenever one of its tracking links is on the page.
  const sponsored = MARKETS.filter((one) => offers.some((rows) => rows.some(({ main, rest }) => [main, ...rest].some((offer) => offer.market === one && offer.sponsored))));
  const brand = churchBrand(locale);
  return <main id="main" className="church-home church-picks">
    <StructuredData value={breadcrumbJsonLd([{ name: brand, path: CHURCH_HOME }, { name: PICK_COPY.title[locale], path: PATH }], locale)} />
    <header className="home-masthead church-home__masthead"><BrandSwitch current="church" /></header>
    <section className="church-home__intro">
      <p className="church-picks__crumb"><Link href={localizedPath(CHURCH_HOME, locale)}>{PICK_COPY.home[locale]}</Link></p>
      <h1>{PICK_COPY.title[locale]}</h1>
      <p>{PICK_COPY.intro[locale]}</p>
      {sponsored.map((one) => <p key={one} className="church-picks__disclosure">{DISCLOSURES[one][locale]}</p>)}
    </section>
    <nav className="church-picks__shops" aria-label={PICK_COPY.shop[locale]}>
      <span>{PICK_COPY.shop[locale]}</span>
      {MARKETS.map((one) => <Link key={one} className="list-view__chip" aria-current={one === market ? "true" : undefined} href={localizedPath(PATH, locale, { shop: one })}>{MARKET_LABELS[one][locale]}</Link>)}
    </nav>
    {seasons.map((range, index) => <section key={range.season} id={range.season} className={`church-picks__season${index === 0 ? " is-now" : ""}`}>
      <h2>{SEASON_LABELS[range.season].title[locale]}{index === 0 && <span className="church-picks__now">{PICK_COPY.now[locale]}</span>}</h2>
      <p className="church-picks__range">{rangeLabel(range, locale)} · {SEASON_LABELS[range.season].summary[locale]}</p>
      <ul className="church-home__countries">
        {offers[index].map(({ item, main, rest }) => <li key={item.id} className="church-card">
          <h3>{item.name[locale]}</h3>
          <p className="church-card__summary">{item.note[locale]}</p>
          <div className="church-card__links">
            <a className="list-view__chip church-picks__buy" href={main.url} target="_blank" rel={main.sponsored ? "sponsored nofollow noopener" : "nofollow noopener"}>{fill(PICK_COPY.view[locale], { shop: MARKET_LABELS[market][locale] })} ↗</a>
          </div>
          <p className="church-picks__also">{PICK_COPY.also[locale]}: {rest.map((offer, at) => <span key={offer.market}>{at > 0 && " · "}<a href={offer.url} target="_blank" rel={offer.sponsored ? "sponsored nofollow noopener" : "nofollow noopener"}>{MARKET_LABELS[offer.market][locale]}</a></span>)}</p>
        </li>)}
      </ul>
    </section>)}
    <p className="church-home__note">{PICK_COPY.prices[locale]}</p>
  </main>;
}
