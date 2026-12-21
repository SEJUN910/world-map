import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "@/lib/i18n/server";
import {
  CATEGORIES, CATEGORY_TEXT, COMMUNITY_BRAND, COPY, DISCLOSURE, SEASON_TEXT, TABS, chosenProduct, fill, filterItems, readBrowse, readyItems, seasonsFrom, topTags,
  type Browse, type StoredRow,
} from "@/lib/shop";
import { shopItems, shopRows } from "@/lib/shop-data";
import { localizedPath, pageMetadata } from "@/lib/seo";
import { SHOP_GUIDES, guidePath } from "@/lib/shop-guides";
import { ProductCard } from "../product-card";

// The shop, magazine style: a serif title, an underlined search, filters as plain text links
// (tabs, seasons, categories, tags), then a two-column grid of photos. Plain links and a GET form,
// so every view has its own address and works without JavaScript.
export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [locale, search] = await Promise.all([getLocale(), searchParams]);
  const filtered = ["tab", "cat", "tag", "season", "q"].some((key) => !!search[key]);
  return pageMetadata({
    title: locale === "ko" ? "룩픽 추천템 | 아이와 나들이·교회학교 준비물" : `${COPY.shop[locale]} | ${COMMUNITY_BRAND[locale]}`,
    description: locale === "ko" ? "아이와 겨울축제 준비물부터 교회학교 활동에 필요한 교구까지, 상황별 체크리스트와 추천템을 살펴보세요." : COPY.intro[locale],
    path: "/community/shop", locale, brand: COMMUNITY_BRAND[locale], noindex: filtered,
  });
}

export default async function CommunityShop({ searchParams }: Props) {
  const [locale, search, allItems, rows] = await Promise.all([getLocale(), searchParams, shopItems().catch(() => []), shopRows().catch((): Record<string, StoredRow> => ({}))]);
  const items = readyItems(allItems, rows);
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
  const tabLabel: Record<Browse["tab"], string> = { picks: COPY.picks[locale], new: COPY.newest[locale], season: COPY.season[locale], all: COPY.all[locale] };
  const filtered = !!(browse.category || browse.tag || browse.query);
  return <main id="main" className="cm-main">
    <section className="cm-page-head">
      <h1>{COPY.shopTitle[locale]}</h1>
      <form className="cm-search" action="/community/shop" method="get" role="search">
        <input type="hidden" name="tab" value={browse.tab === "picks" ? "all" : browse.tab} />
        <input type="hidden" name="lang" value={locale} />
        <input type="search" name="q" defaultValue={browse.query} placeholder={COPY.search[locale]} aria-label={COPY.search[locale]} maxLength={40} />
        <button type="submit" aria-label={COPY.searchButton[locale]}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
        </button>
      </form>
    </section>

    <div className="cm-filters">
      <nav className="cm-textnav cm-textnav--tabs" aria-label={COPY.shop[locale]}>
        {TABS.map((tab) => <Link key={tab} href={href({ tab, season: null })} aria-current={browse.tab === tab ? "page" : undefined}>{tabLabel[tab]}</Link>)}
      </nav>
      {browse.tab === "season" && <nav className="cm-textnav" aria-label={COPY.season[locale]}>
        {seasons.map((range) => <Link key={range.season} href={href({ season: range.season })} aria-current={browse.season === range.season ? "true" : undefined}>{SEASON_TEXT[range.season].title[locale]}</Link>)}
      </nav>}
      <nav className="cm-textnav" aria-label={COPY.categories[locale]}>
        <Link href={href({ cat: null })} aria-current={!browse.category ? "true" : undefined}>{COPY.all[locale]}</Link>
        {CATEGORIES.filter((category) => items.some((item) => item.category === category)).map((category) => <Link key={category} href={href({ cat: category })} aria-current={browse.category === category ? "true" : undefined}>{CATEGORY_TEXT[category][locale]}</Link>)}
      </nav>
      <nav className="cm-textnav cm-textnav--tags" aria-label={COPY.popularTags[locale]}>
        {topTags(items, 8).map((tag) => <Link key={tag} href={href({ tag: browse.tag === tag ? null : tag })} aria-current={browse.tag === tag ? "true" : undefined}>#{tag}</Link>)}
      </nav>
    </div>

    {locale === "ko" && !filtered && browse.tab === "picks" && <section className="cm-guide-shelf" aria-labelledby="shop-guides">
      <h2 id="shop-guides">상황별 준비 가이드</h2>
      <ul>{SHOP_GUIDES.map((guide) => <li key={guide.slug}><Link href={localizedPath(guidePath(guide.slug), "ko")}>{guide.label} <span aria-hidden="true">→</span></Link></li>)}</ul>
    </section>}
    <div className="cm-count">
      <span>{fill(COPY.results[locale], { count: shown.length })}</span>
      {filtered && <Link href={href({ cat: null, tag: null, q: null })}>{COPY.clear[locale]}</Link>}
    </div>
    {shown.length
      ? <div className="cm-grid">{shown.map((item) => <ProductCard key={item.id} item={item} product={chosenProduct(rows[item.id])} locale={locale} />)}</div>
      : <p className="cm-empty">{COPY.none[locale]}</p>}

    <p className="cm-fine">{DISCLOSURE[locale]} {COPY.prices[locale]}</p>
  </main>;
}
