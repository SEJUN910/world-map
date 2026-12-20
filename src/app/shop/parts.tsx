import { BrandSwitch } from "@/components/brand-switch";
import type { Locale } from "@/lib/i18n";
import { DISCLOSURE, SHOP_COPY, buyLink, fill, type ShopCollection, type ShopItem, type ShopProduct } from "@/lib/shop";

export function ShopHeader() {
  return <header className="shop-top">
    <BrandSwitch current="shop" />
  </header>;
}
export function Disclosure({ locale }: { locale: Locale }) {
  return <p className="shop-disclosure">{DISCLOSURE[locale]}</p>;
}
const price = (value: number) => `${value.toLocaleString("ko-KR")}원`;
const dayLabel = (iso: string, locale: Locale) => new Intl.DateTimeFormat(locale, { month: "long", day: "numeric", timeZone: "Asia/Seoul" }).format(new Date(iso));

/** One pick: the chosen Coupang product's photo, name, price and partner link, or a waiting card. */
export function ProductCard({ collection, item, product, fetchedAt, locale, compact = false }: {
  collection: ShopCollection; item: ShopItem; product: ShopProduct | null; fetchedAt: string | null; locale: Locale; compact?: boolean;
}) {
  const href = buyLink(item, product);
  const body = <>
    <div className="shop-card__photo" style={{ ["--accent" as string]: collection.accent }}>
      {product?.image
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={product.image} alt="" loading="lazy" decoding="async" width={512} height={512} referrerPolicy="no-referrer" />
        : <span aria-hidden="true">{collection.emoji}</span>}
      {product?.rocket && <em className="shop-badge shop-badge--rocket">{SHOP_COPY.rocket[locale]}</em>}
    </div>
    <div className="shop-card__body">
      <p className="shop-card__pick">{item.name[locale]}</p>
      <h3 className="shop-card__name">{product?.name ?? item.note[locale]}</h3>
      {product?.price ? <p className="shop-card__price">{price(product.price)}</p> : null}
      {!compact && product?.freeShipping && !product.rocket ? <p className="shop-card__meta">{SHOP_COPY.free[locale]}</p> : null}
      {!compact && product?.price && fetchedAt ? <p className="shop-card__meta">{fill(SHOP_COPY.priceAt[locale], { date: dayLabel(fetchedAt, locale) })}</p> : null}
      {!compact && (href ? <span className="shop-card__cta">{SHOP_COPY.buy[locale]} ↗</span> : <span className="shop-card__cta is-off">{SHOP_COPY.soon[locale]}</span>)}
    </div>
  </>;
  return href
    ? <a className={`shop-card${compact ? " is-compact" : ""}`} href={href} target="_blank" rel="sponsored nofollow noopener">{body}</a>
    : <div className={`shop-card is-waiting${compact ? " is-compact" : ""}`}>{body}</div>;
}
