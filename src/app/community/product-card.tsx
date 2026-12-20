import type { Locale } from "@/lib/i18n";
import { CATEGORY_TEXT, COPY, buyLink, type ShopItem, type ShopProduct } from "@/lib/shop";
import { CategoryIcon } from "./icons";

export const won = (value: number) => `${value.toLocaleString("ko-KR")}원`;

/** The product photo on a paper-toned panel (Coupang's white backgrounds blend into it), or, until
 *  a photo comes, the category's line icon on the same panel. */
export function ProductPhoto({ item, product, size = 40 }: { item: ShopItem; product: ShopProduct | null; size?: number }) {
  return <div className="cm-photo" data-cat={item.category}>
    {product?.image
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={product.image} alt="" loading="lazy" decoding="async" width={512} height={512} referrerPolicy="no-referrer" />
      : <span className="cm-photo__icon" aria-hidden="true"><CategoryIcon category={item.category} size={size} /></span>}
  </div>;
}

/** The name a card shows: the Coupang product's own name, so the card never says more than the
 *  product is (luke, 2026-12-20: "1번 카드 이름"); the pick's name only while no product is fetched. */
export const cardName = (item: ShopItem, product: ShopProduct | null) => product?.name || item.name;

/** A link to the pick's Coupang product when there is one, else a plain block. */
export function PickLink({ item, product, locale, className, children }: { item: ShopItem; product: ShopProduct | null; locale: Locale; className: string; children: React.ReactNode }) {
  const href = buyLink(item, product);
  return href
    ? <a className={className} href={href} target="_blank" rel="sponsored nofollow noopener" aria-label={`${cardName(item, product)} · ${COPY.buy[locale]}`}>{children}</a>
    : <div className={`${className} is-waiting`}>{children}</div>;
}

function Price({ item, product, locale }: { item: ShopItem; product: ShopProduct | null; locale: Locale }) {
  if (product?.price) return <p className="cm-price">{won(product.price)}{product.rocket && <span className="cm-rocket">{COPY.rocket[locale]}</span>}</p>;
  return buyLink(item, product) ? null : <p className="cm-soon">{COPY.soon[locale]}</p>;
}

/** One pick in a grid: photo, category in small capitals, the Coupang product's name, price. */
export function ProductCard({ item, product, locale }: { item: ShopItem; product: ShopProduct | null; locale: Locale }) {
  return <PickLink item={item} product={product} locale={locale} className="cm-card">
    <ProductPhoto item={item} product={product} />
    <p className="cm-kicker">{CATEGORY_TEXT[item.category][locale]}</p>
    <h3 className="cm-card__title">{cardName(item, product)}</h3>
    <Price item={item} product={product} locale={locale} />
  </PickLink>;
}

/** A numbered story row: small photo on the left, "NO. 01", name, Luke's note and the price. */
export function StoryRow({ item, product, locale, index }: { item: ShopItem; product: ShopProduct | null; locale: Locale; index: number }) {
  return <PickLink item={item} product={product} locale={locale} className="cm-story">
    <ProductPhoto item={item} product={product} size={32} />
    <div className="cm-story__text">
      <p className="cm-no">NO. {String(index + 1).padStart(2, "0")}</p>
      <h3>{cardName(item, product)}</h3>
      {item.note && <p className="cm-story__note">{item.note}</p>}
      <Price item={item} product={product} locale={locale} />
    </div>
  </PickLink>;
}
