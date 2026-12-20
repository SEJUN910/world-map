import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StructuredData } from "@/components/structured-data";
import { getLocale } from "@/lib/i18n/server";
import { SHOP_BRAND, SHOP_COPY, chosenProduct, collectionSections, itemKey, rangeLabel, type StoredRow } from "@/lib/shop";
import { shopCollection, shopRows } from "@/lib/shop-data";
import { breadcrumbJsonLd, localizedPath, pageMetadata } from "@/lib/seo";
import { Disclosure, ProductCard, ShopHeader } from "../parts";

// One 루크 쇼핑 collection: a cover, section chips, then each section's product grid.
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ collection: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const collection = shopCollection((await params).collection);
  if (!collection) return {};
  const locale = await getLocale();
  return pageMetadata({ title: `${collection.title[locale]} | ${SHOP_BRAND[locale]}`, description: collection.summary[locale], path: `/shop/${collection.id}`, locale, brand: SHOP_BRAND[locale] });
}

export default async function ShopCollectionPage({ params }: Props) {
  const collection = shopCollection((await params).collection);
  if (!collection) notFound();
  const [locale, rows] = await Promise.all([getLocale(), shopRows().catch((): Record<string, StoredRow> => ({}))]);
  const sections = collectionSections(collection, new Date()).filter((section) => collection.items.some((item) => item.section === section.id));
  return <main id="main" className="shop">
    <StructuredData value={breadcrumbJsonLd([{ name: SHOP_BRAND[locale], path: "/shop" }, { name: collection.title[locale], path: `/shop/${collection.id}` }], locale)} />
    <ShopHeader />
    <section className="shop-banner" style={{ ["--accent" as string]: collection.accent }}>
      <span className="shop-banner__emoji" aria-hidden="true">{collection.emoji}</span>
      <p className="shop-banner__crumb"><Link href={localizedPath("/shop", locale)}>{SHOP_COPY.home[locale]}</Link></p>
      <h1>{collection.title[locale]}</h1>
      <p>{collection.summary[locale]}</p>
    </section>
    <Disclosure locale={locale} />
    <nav className="shop-chips" aria-label={collection.title[locale]}>
      {sections.map((section) => <a key={section.id} href={`#${section.id}`} className={section.now ? "is-now" : undefined}>{section.title[locale]}</a>)}
    </nav>
    {sections.map((section) => <section key={section.id} id={section.id} className="shop-section">
      <header>
        <h2>{section.title[locale]}{section.now && <em>{SHOP_COPY.now[locale]}</em>}</h2>
        <p>{section.range ? `${rangeLabel(section.range, locale)} · ` : ""}{section.summary[locale]}</p>
      </header>
      <div className="shop-grid">
        {collection.items.filter((item) => item.section === section.id).map((item) => {
          const row = rows[itemKey(collection.id, item.id)];
          return <ProductCard key={item.id} collection={collection} item={item} product={chosenProduct(row)} fetchedAt={row?.fetched_at ?? null} locale={locale} />;
        })}
      </div>
    </section>)}
    <p className="shop-foot">{SHOP_COPY.prices[locale]} {SHOP_COPY.korea[locale]}</p>
  </main>;
}
