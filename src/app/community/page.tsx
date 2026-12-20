import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "@/lib/i18n/server";
import { CATEGORIES, CATEGORY_TEXT, COMMUNITY_BRAND, COPY, DISCLOSURE, SEASON_TEXT, chosenProduct, rangeLabel, seasonsFrom, type StoredRow } from "@/lib/shop";
import { shopItems, shopRows } from "@/lib/shop-data";
import { localizedPath, pageMetadata } from "@/lib/seo";
import { NoteCard } from "./note-card";
import { PickLink, ProductCard, ProductPhoto, StoryRow } from "./product-card";

// 루크 커뮤니티 home, laid out like a magazine issue: today's church season as the cover (its first
// pick's photo), three numbered picks, Luke's note as a pull quote, more of the season in a grid and
// a short index of categories. Little text: the photos carry it.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ title: COMMUNITY_BRAND[locale], description: COPY.intro[locale], path: "/community", locale, brand: COMMUNITY_BRAND[locale] });
}

export default async function CommunityHome() {
  const [locale, items, rows] = await Promise.all([getLocale(), shopItems().catch(() => []), shopRows().catch((): Record<string, StoredRow> => ({}))]);
  const season = seasonsFrom(new Date())[0];
  const seasonal = items.filter((item) => item.season === season.season);
  const ordered = [...seasonal.filter((item) => item.featured), ...seasonal.filter((item) => !item.featured)];
  const cover = ordered[0];
  const stories = ordered.slice(1, 4);
  const more = ordered.slice(4, 8);
  const seasonHref = localizedPath("/community/shop", locale, { tab: "season" });
  return <main id="main" className="cm-main">
    <p className="cm-issue"><span>{COPY.thisSeason[locale]}</span><span>{rangeLabel(season, locale)}</span></p>

    <section className="cm-cover">
      {cover && <PickLink item={cover} product={chosenProduct(rows[cover.id])} locale={locale} className="cm-cover__photo">
        <ProductPhoto item={cover} product={chosenProduct(rows[cover.id])} size={64} />
      </PickLink>}
      <div className="cm-cover__text">
        <h1>{SEASON_TEXT[season.season].title[locale]}</h1>
        <Link className="cm-arrow" href={seasonHref}>{COPY.seeSeason[locale]}</Link>
      </div>
    </section>

    {stories.length > 0 && <section className="cm-section" aria-labelledby="cm-picks">
      <div className="cm-section__head"><h2 id="cm-picks">{COPY.lukePicks[locale]}</h2><Link href={seasonHref}>{COPY.more[locale]}</Link></div>
      <div className="cm-stories">
        {stories.map((item, index) => <StoryRow key={item.id} item={item} product={chosenProduct(rows[item.id])} locale={locale} index={index} />)}
      </div>
    </section>}

    <NoteCard locale={locale} />

    {more.length > 0 && <section className="cm-section" aria-labelledby="cm-more">
      <div className="cm-section__head"><h2 id="cm-more">{COPY.moreSeason[locale]}</h2><Link href={seasonHref}>{COPY.more[locale]}</Link></div>
      <div className="cm-grid">
        {more.map((item) => <ProductCard key={item.id} item={item} product={chosenProduct(rows[item.id])} locale={locale} />)}
      </div>
    </section>}

    <section className="cm-section" aria-labelledby="cm-browse">
      <div className="cm-section__head"><h2 id="cm-browse">{COPY.browse[locale]}</h2></div>
      <ol className="cm-index">
        {CATEGORIES.map((category, index) => <li key={category}>
          <Link href={localizedPath("/community/shop", locale, { tab: "all", cat: category })}>
            {CATEGORY_TEXT[category][locale]}<span>{String(index + 1).padStart(2, "0")}</span>
          </Link>
        </li>)}
      </ol>
    </section>

    <p className="cm-fine">{DISCLOSURE[locale]}</p>
  </main>;
}
