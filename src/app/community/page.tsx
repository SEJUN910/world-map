import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "@/lib/i18n/server";
import { CATEGORIES, CATEGORY_TEXT, COMMUNITY_BRAND, COPY, DISCLOSURE, SEASON_TEXT, chosenProduct, rangeLabel, seasonsFrom, type StoredRow } from "@/lib/shop";
import { shopItems, shopRows } from "@/lib/shop-data";
import { localizedPath, pageMetadata } from "@/lib/seo";
import { ProductCard } from "./product-card";

// 루크 커뮤니티 home: this season's picks, the blog, and the shop's categories.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ title: COMMUNITY_BRAND[locale], description: COPY.intro[locale], path: "/community", locale, brand: COMMUNITY_BRAND[locale] });
}

export default async function CommunityHome() {
  const [locale, items, rows] = await Promise.all([getLocale(), shopItems().catch(() => []), shopRows().catch((): Record<string, StoredRow> => ({}))]);
  const season = seasonsFrom(new Date())[0];
  const picks = items.filter((item) => item.season === season.season).slice(0, 8);
  return <main id="main" className="cm-main">
    <section className="cm-intro">
      <h1>{COMMUNITY_BRAND[locale]}</h1>
      <p>{COPY.intro[locale]}</p>
    </section>

    <section className="cm-section">
      <div className="cm-section__head">
        <div>
          <h2>{COPY.seasonPicks[locale]}</h2>
          <p>{SEASON_TEXT[season.season].title[locale]} · {rangeLabel(season, locale)}</p>
        </div>
        <Link href={localizedPath("/community/shop", locale, { tab: "season" })}>{COPY.more[locale]}</Link>
      </div>
      <p className="cm-disclosure">{DISCLOSURE[locale]}</p>
      <div className="cm-grid">
        {picks.map((item) => <ProductCard key={item.id} item={item} product={chosenProduct(rows[item.id])} locale={locale} />)}
      </div>
      <p className="cm-note">{COPY.prices[locale]}</p>
    </section>

    <section className="cm-section">
      <div className="cm-section__head">
        <h2>{COPY.blog[locale]}</h2>
        <Link href={localizedPath("/community/blog", locale)}>{COPY.more[locale]}</Link>
      </div>
      <p className="cm-empty">{COPY.blogSoon[locale]}</p>
    </section>

    <section className="cm-section">
      <div className="cm-section__head"><h2>{COPY.categories[locale]}</h2></div>
      <ul className="cm-cats">
        {CATEGORIES.map((category) => <li key={category}><Link href={localizedPath("/community/shop", locale, { tab: "all", cat: category })}>{CATEGORY_TEXT[category][locale]}</Link></li>)}
      </ul>
    </section>
  </main>;
}
