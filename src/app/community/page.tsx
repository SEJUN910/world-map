import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "@/lib/i18n/server";
import { CATEGORIES, CATEGORY_TEXT, COMMUNITY_BRAND, COPY, DISCLOSURE, SEASON_TEXT, chosenProduct, rangeLabel, seasonsFrom, topTags, type StoredRow } from "@/lib/shop";
import { shopItems, shopRows } from "@/lib/shop-data";
import { localizedPath, pageMetadata } from "@/lib/seo";
import { CategoryIcon } from "./icons";
import { NoteCard } from "./note-card";
import { ProductCard } from "./product-card";

// 루크 커뮤니티 home: a banner in today's church-season colour with its first picks, the
// categories as tiles, the season's picks, Luke's notes (the blog) and the popular tags.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ title: COMMUNITY_BRAND[locale], description: COPY.intro[locale], path: "/community", locale, brand: COMMUNITY_BRAND[locale] });
}

export default async function CommunityHome() {
  const [locale, items, rows] = await Promise.all([getLocale(), shopItems().catch(() => []), shopRows().catch((): Record<string, StoredRow> => ({}))]);
  const season = seasonsFrom(new Date())[0];
  const seasonal = items.filter((item) => item.season === season.season);
  const lead = [...seasonal.filter((item) => item.featured), ...seasonal.filter((item) => !item.featured)].slice(0, 4);
  const seasonHref = localizedPath("/community/shop", locale, { tab: "season" });
  return <main id="main" className="cm-main">
    <section className="cm-hero" data-season={season.season}>
      <div className="cm-hero__text">
        <p className="cm-eyebrow">{COPY.thisSeason[locale]} · {COMMUNITY_BRAND[locale]}</p>
        <h1>{SEASON_TEXT[season.season].title[locale]}</h1>
        <p>{SEASON_TEXT[season.season].summary[locale]}</p>
        <span className="cm-hero__range">{rangeLabel(season, locale)}</span>
        <div className="cm-hero__actions">
          <Link className="cm-btn cm-btn--coral" href={seasonHref}>{COPY.seeSeason[locale]}</Link>
          <Link className="cm-btn cm-btn--ghost" href={localizedPath("/community/shop", locale, { tab: "all" })}>{COPY.browseAll[locale]}</Link>
        </div>
      </div>
      {lead.length > 0 && <div className="cm-hero__tiles">
        {lead.map((item) => <ProductCard key={item.id} item={item} product={chosenProduct(rows[item.id])} locale={locale} />)}
      </div>}
    </section>

    <section className="cm-section" aria-labelledby="cm-cats">
      <div className="cm-section__head"><h2 id="cm-cats">{COPY.categories[locale]}</h2></div>
      <ul className="cm-cats">
        {CATEGORIES.map((category) => <li key={category}>
          <Link href={localizedPath("/community/shop", locale, { tab: "all", cat: category })} data-cat={category}>
            <span className="cm-cats__icon"><CategoryIcon category={category} size={28} /></span>
            <span className="cm-cats__label">{CATEGORY_TEXT[category][locale]}</span>
          </Link>
        </li>)}
      </ul>
    </section>

    <section className="cm-section" aria-labelledby="cm-season">
      <div className="cm-section__head">
        <div>
          <h2 id="cm-season">{COPY.seasonPicks[locale]}</h2>
          <p>{SEASON_TEXT[season.season].title[locale]} · {rangeLabel(season, locale)}</p>
        </div>
        <Link className="cm-more" href={seasonHref}>{COPY.more[locale]}</Link>
      </div>
      <div className="cm-grid">
        {seasonal.slice(0, 8).map((item) => <ProductCard key={item.id} item={item} product={chosenProduct(rows[item.id])} locale={locale} badge />)}
      </div>
      <p className="cm-disclosure">{DISCLOSURE[locale]} {COPY.prices[locale]}</p>
    </section>

    <section className="cm-section" aria-labelledby="cm-notes">
      <div className="cm-section__head">
        <h2 id="cm-notes">{COPY.blog[locale]}</h2>
        <Link className="cm-more" href={localizedPath("/community/blog", locale)}>{COPY.more[locale]}</Link>
      </div>
      <NoteCard locale={locale} />
    </section>

    <section className="cm-section" aria-labelledby="cm-tags">
      <div className="cm-section__head"><h2 id="cm-tags">{COPY.popularTags[locale]}</h2></div>
      <div className="cm-tags cm-tags--home">
        {topTags(items).map((tag) => <Link key={tag} href={localizedPath("/community/shop", locale, { tab: "all", tag })}>#{tag}</Link>)}
      </div>
    </section>
  </main>;
}
