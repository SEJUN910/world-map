import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "@/lib/i18n/server";
import { CATEGORIES, CATEGORY_TEXT, COMMUNITY_BRAND, COPY, DISCLOSURE, SEASON_TEXT, chosenProduct, newestFirst, readyItems, seasonsFrom, topTags, type ShopItem, type StoredRow } from "@/lib/shop";
import { shopItems, shopRows } from "@/lib/shop-data";
import { localizedPath, pageMetadata } from "@/lib/seo";
import { ProductCard, ProductPhoto } from "./product-card";
import { BLOG_COPY } from "@/lib/blog";
import { blogPosts } from "@/lib/blog-data";
import { PostRow } from "./blog/post-card";

// 룩픽 home (docs/WORK_LOG.md 2026-12-20): a small strip of theme shortcuts at the top (this church
// season, then the most used tags, each one photo and a label), then the product feeds: 추천템
// (featured) and 신상 (newest). Church is one theme among others, not the whole page.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ title: COMMUNITY_BRAND[locale], description: COPY.intro[locale], path: "/community", locale, brand: COMMUNITY_BRAND[locale] });
}

export default async function CommunityHome() {
  const [locale, allItems, rows, posts] = await Promise.all([getLocale(), shopItems().catch(() => []), shopRows().catch((): Record<string, StoredRow> => ({})), blogPosts().catch(() => [])]);
  const items = readyItems(allItems, rows);
  const product = (item: ShopItem) => chosenProduct(rows[item.id]);
  /** The first of these items with a photo, else the first, as a theme tile's picture. */
  const face = (list: ShopItem[]) => list.find((item) => product(item)?.image) ?? list[0];
  const season = seasonsFrom(new Date())[0];
  const seasonal = items.filter((item) => item.season === season.season);
  const themes = [
    ...(seasonal.length ? [{ key: `season-${season.season}`, label: SEASON_TEXT[season.season].title[locale], href: localizedPath("/community/shop", locale, { tab: "season" }), item: face(seasonal) }] : []),
    ...topTags(items, 10).map((tag) => ({ key: `tag-${tag}`, label: `#${tag}`, href: localizedPath("/community/shop", locale, { tab: "all", tag }), item: face(items.filter((item) => item.tags.includes(tag))) })),
  ].filter((theme) => theme.item).slice(0, 10);
  const featured = items.filter((item) => item.featured);
  const picks = (featured.length ? featured : items).slice(0, 6);
  const newest = [...items].sort(newestFirst).filter((item) => !picks.includes(item)).slice(0, 6);
  return <main id="main" className="cm-main">
    {themes.length > 0 && <nav className="cm-themes" aria-label={COPY.themes[locale]}>
      {themes.map((theme) => <Link key={theme.key} href={theme.href} className="cm-theme">
        <ProductPhoto item={theme.item!} product={product(theme.item!)} size={24} />
        <span>{theme.label}</span>
      </Link>)}
    </nav>}

    {picks.length > 0 && <section className="cm-section" aria-labelledby="cm-picks">
      <div className="cm-section__head"><h2 id="cm-picks">{COPY.picksTitle[locale]}</h2><Link href={localizedPath("/community/shop", locale, { tab: "picks" })}>{COPY.more[locale]}</Link></div>
      <div className="cm-grid">{picks.map((item) => <ProductCard key={item.id} item={item} product={product(item)} locale={locale} />)}</div>
    </section>}

    {posts.length > 0 && <section className="cm-section" aria-labelledby="cm-notes">
      <div className="cm-section__head"><h2 id="cm-notes">{BLOG_COPY.title[locale]}</h2><Link href={localizedPath("/community/blog", locale)}>{COPY.more[locale]}</Link></div>
      <div className="bl-rows">{posts.slice(0, 3).map((post) => <PostRow key={post.notionId} post={post} locale={locale} />)}</div>
    </section>}

    {newest.length > 0 && <section className="cm-section" aria-labelledby="cm-new">
      <div className="cm-section__head"><h2 id="cm-new">{COPY.newest[locale]}</h2><Link href={localizedPath("/community/shop", locale, { tab: "new" })}>{COPY.more[locale]}</Link></div>
      <div className="cm-grid">{newest.map((item) => <ProductCard key={item.id} item={item} product={product(item)} locale={locale} />)}</div>
    </section>}

    <section className="cm-section" aria-labelledby="cm-browse">
      <div className="cm-section__head"><h2 id="cm-browse">{COPY.browse[locale]}</h2></div>
      <ol className="cm-index">
        {CATEGORIES.filter((category) => items.some((item) => item.category === category)).map((category, index) => <li key={category}>
          <Link href={localizedPath("/community/shop", locale, { tab: "all", cat: category })}>
            {CATEGORY_TEXT[category][locale]}<span>{String(index + 1).padStart(2, "0")}</span>
          </Link>
        </li>)}
      </ol>
    </section>

    <p className="cm-fine">{DISCLOSURE[locale]}</p>
  </main>;
}
