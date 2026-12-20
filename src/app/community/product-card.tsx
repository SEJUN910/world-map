import type { Locale } from "@/lib/i18n";
import { CATEGORY_TEXT, COPY, buyLink, type ShopItem, type ShopProduct } from "@/lib/shop";
import { CategoryIcon } from "./icons";

const won = (value: number) => `${value.toLocaleString("ko-KR")}원`;

/** One pick: the chosen Coupang product (photo, name, price) behind its partner link. Until a photo
 *  comes, the square is the category's tint with its icon, so it never looks empty. */
export function ProductCard({ item, product, locale, badge = false }: { item: ShopItem; product: ShopProduct | null; locale: Locale; badge?: boolean }) {
  const href = buyLink(item, product);
  const body = <>
    <div className="cm-card__photo">
      {product?.image
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={product.image} alt="" loading="lazy" decoding="async" width={512} height={512} referrerPolicy="no-referrer" />
        : <div className="cm-card__cover" aria-hidden="true"><span><CategoryIcon category={item.category} size={40} /></span></div>}
      {badge && item.featured && <span className="cm-card__badge">{COPY.pick[locale]}</span>}
    </div>
    <div className="cm-card__body">
      <p className="cm-card__meta">{CATEGORY_TEXT[item.category][locale]}{product?.rocket && <span className="cm-card__rocket">{COPY.rocket[locale]}</span>}</p>
      <h3 className="cm-card__title">{item.name}</h3>
      {product
        ? <p className="cm-card__product">{product.name}</p>
        : item.note && <p className="cm-card__product">{item.note}</p>}
      {product?.price ? <p className="cm-card__price">{won(product.price)}</p> : !href ? <p className="cm-card__soon">{COPY.soon[locale]}</p> : null}
    </div>
  </>;
  return href
    ? <a className="cm-card" data-cat={item.category} href={href} target="_blank" rel="sponsored nofollow noopener" aria-label={`${item.name} · ${COPY.buy[locale]}`}>{body}</a>
    : <div className="cm-card is-waiting" data-cat={item.category}>{body}</div>;
}
