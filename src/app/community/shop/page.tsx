import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "@/lib/i18n/server";
import {
  CATEGORIES, CATEGORY_TEXT, COMMUNITY_BRAND, COPY, DISCLOSURE, SEASON_TEXT, TABS, chosenProduct, fill, filterItems, rangeLabel, readBrowse, seasonsFrom, topTags,
  type Browse, type StoredRow,
} from "@/lib/shop";
import { shopItems, shopRows } from "@/lib/shop-data";
import { localizedPath, pageMetadata } from "@/lib/seo";
import { CategoryIcon } from "../icons";
import { ProductCard } from "../product-card";

// The shop: tabs (추천 · 이번 시즌 · 전체), a search, category and tag chips, then the grid. Plain
// links and a GET form, so every view has its own address and works without JavaScript.
export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ title: `${COPY.shop[locale]} | ${COMMUNITY_BRAND[locale]}`, description: COPY.intro[locale], path: "/community/shop", locale, brand: COMMUNITY_BRAND[locale] });
}

export default async function CommunityShop({ searchParams }: Props) {
  const [locale, search, items, rows] = await Promise.all([getLocale(), searchParams, shopItems().catch(() => []), shopRows().catch((): Record<string, StoredRow> => ({}))]);
  const seasons = seasonsFrom(new Date());
  const browse = readBrowse(search, seasons[0].season);
  const shown = filterItems(items, browse, (item) => chosenProduct(rows[item.id])?.name);
  /** This view's address with some filters changed (null drops one). */
  const href = (change: Partial<Record<"tab" | "cat" | "tag" | "season" | "q", string | null>>) => {
    const current: Record<string, string | undefined> = { tab: browse.tab, cat: browse.category ?? undefined, tag: browse.tag ?? undefined, season: browse.tab === "season" ? browse.season ?? undefined : undefined, q: browse.query || undefined };
    for (const [key, value] of Object.entries(change)) current[key] = value ?? undefined;
    if (current.tab !== "season") current.season = undefined;
    return localizedPath("/community/shop", locale, current);
  };
  const tabLabel: Record<Browse["tab"], string> = { picks: COPY.picks[locale], season: COPY.season[locale], all: COPY.all[locale] };
  const filtered = !!(browse.category || browse.tag || browse.query);
  return <main id="main" className="cm-main">
    <section className="cm-shop-head">
      <h1>{COPY.shop[locale]}</h1>
      <p>{COPY.shopIntro[locale]}</p>
      <form className="cm-search" action="/community/shop" method="get" role="search">
        <input type="hidden" name="tab" value={browse.tab === "picks" ? "all" : browse.tab} />
        <input type="hidden" name="lang" value={locale} />
        <input type="search" name="q" defaultValue={browse.query} placeholder={COPY.search[locale]} aria-label={COPY.search[locale]} maxLength={40} />
        <button type="submit">{COPY.searchButton[locale]}</button>
      </form>
      <p className="cm-disclosure">{DISCLOSURE[locale]}</p>
    </section>

    <div className="cm-filters">
      <nav className="cm-tabs" aria-label={COPY.shop[locale]}>
        {TABS.map((tab) => <Link key={tab} href={href({ tab, season: null })} aria-current={browse.tab === tab ? "page" : undefined}>{tabLabel[tab]}</Link>)}
      </nav>

      {browse.tab === "season" && <div className="cm-chips" aria-label={COPY.season[locale]}>
        {seasons.map((range, index) => <Link key={range.season} className="cm-chip" data-season={range.season} href={href({ season: range.season })} aria-current={browse.season === range.season ? "true" : undefined}>
          {SEASON_TEXT[range.season].title[locale]}{index === 0 ? ` · ${COPY.seasonNow[locale]}` : ""}
        </Link>)}
      </div>}

      <div className="cm-chips" aria-label={COPY.categories[locale]}>
        <Link className="cm-chip cm-chip--plain" href={href({ cat: null })} aria-current={!browse.category ? "true" : undefined}>{COPY.allCategories[locale]}</Link>
        {CATEGORIES.map((category) => <Link key={category} className="cm-chip" data-cat={category} href={href({ cat: category })} aria-current={browse.category === category ? "true" : undefined}>
          <CategoryIcon category={category} size={16} />{CATEGORY_TEXT[category][locale]}
        </Link>)}
      </div>
      <div className="cm-tags">
        {topTags(items).map((tag) => <Link key={tag} href={href({ tag: browse.tag === tag ? null : tag })} aria-current={browse.tag === tag ? "true" : undefined}>#{tag}</Link>)}
      </div>
    </div>

    <div className="cm-results">
      <span><strong>{fill(COPY.results[locale], { count: shown.length })}</strong>{browse.season ? ` · ${rangeLabel(seasons.find((range) => range.season === browse.season)!, locale)}` : ""}</span>
      {filtered && <Link href={href({ cat: null, tag: null, q: null })}>{COPY.clear[locale]}</Link>}
    </div>
    {shown.length
      ? <div className="cm-grid">{shown.map((item) => <ProductCard key={item.id} item={item} product={chosenProduct(rows[item.id])} locale={locale} badge={browse.tab !== "picks"} />)}</div>
      : <p className="cm-empty">{COPY.none[locale]}</p>}

    <p className="cm-note">{COPY.prices[locale]}</p>
  </main>;
}
