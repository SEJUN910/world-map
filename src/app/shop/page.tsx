import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "@/lib/i18n/server";
import { SHOP_BRAND, SHOP_COPY, chosenProduct, collectionSections, fill, itemKey, type StoredRow } from "@/lib/shop";
import { SHOP_COLLECTIONS, shopRows } from "@/lib/shop-data";
import { localizedPath, pageMetadata } from "@/lib/seo";
import { Disclosure, ProductCard, ShopHeader } from "./parts";

// 루크 쇼핑 home: one band per collection (cover, then a row of its picks, today's season first).
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ title: SHOP_BRAND[locale], description: SHOP_COPY.intro[locale], path: "/shop", locale, brand: SHOP_BRAND[locale] });
}

export default async function ShopHome() {
  const [locale, rows] = await Promise.all([getLocale(), shopRows().catch((): Record<string, StoredRow> => ({}))]);
  const now = new Date();
  return <main id="main" className="shop">
    <ShopHeader />
    <section className="shop-hero">
      <h1>{SHOP_BRAND[locale]}</h1>
      <p>{SHOP_COPY.intro[locale]}</p>
      <Disclosure locale={locale} />
    </section>
    {SHOP_COLLECTIONS.map((collection) => {
      const sections = collectionSections(collection, now);
      const first = sections[0];
      const picks = collection.items.filter((item) => item.section === first?.id).slice(0, 8);
      const href = localizedPath(`/shop/${collection.id}`, locale);
      return <section key={collection.id} className="shop-band">
        <Link className="shop-cover" href={href} style={{ ["--accent" as string]: collection.accent }}>
          <span className="shop-cover__emoji" aria-hidden="true">{collection.emoji}</span>
          <span className="shop-cover__text">
            {first?.now && <em>{SHOP_COPY.now[locale]} · {first.title[locale]}</em>}
            <strong>{collection.title[locale]}</strong>
            <span>{collection.summary[locale]}</span>
            <small>{fill(SHOP_COPY.items[locale], { count: collection.items.length })} · {SHOP_COPY.all[locale]} →</small>
          </span>
        </Link>
        <div className="shop-row" role="list">
          {picks.map((item) => {
            const row = rows[itemKey(collection.id, item.id)];
            return <div role="listitem" key={item.id}><ProductCard collection={collection} item={item} product={chosenProduct(row)} fetchedAt={row?.fetched_at ?? null} locale={locale} compact /></div>;
          })}
        </div>
      </section>;
    })}
    <p className="shop-foot">{SHOP_COPY.prices[locale]} {SHOP_COPY.korea[locale]}</p>
  </main>;
}
