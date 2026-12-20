import type { Locale } from "@/lib/i18n";
import { CATEGORY_TEXT, COPY, buyLink, type ShopItem, type ShopProduct } from "@/lib/shop";

const won = (value: number) => `${value.toLocaleString("ko-KR")}원`;
/** A neutral stand-in where Coupang gave no photo yet: a light box and a small bag outline. */
function NoPhoto() {
  return <svg className="cm-card__nophoto" width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M6 8h12l-1 12H7L6 8Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M9 8V7a3 3 0 0 1 6 0v1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>;
}

/** One pick: the chosen Coupang product (photo, name, price) behind its partner link, or a quiet waiting card. */
export function ProductCard({ item, product, locale }: { item: ShopItem; product: ShopProduct | null; locale: Locale }) {
  const href = buyLink(item, product);
  const body = <>
    <div className="cm-card__photo">
      {product?.image
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={product.image} alt="" loading="lazy" decoding="async" width={512} height={512} referrerPolicy="no-referrer" />
        : <NoPhoto />}
    </div>
    <div className="cm-card__body">
      <p className="cm-card__meta">{CATEGORY_TEXT[item.category][locale]}{product?.rocket ? ` · ${COPY.rocket[locale]}` : ""}</p>
      <h3 className="cm-card__title">{item.name}</h3>
      {product
        ? <p className="cm-card__product">{product.name}</p>
        : item.note && <p className="cm-card__product">{item.note}</p>}
      {product?.price ? <p className="cm-card__price">{won(product.price)}</p> : !href ? <p className="cm-card__soon">{COPY.soon[locale]}</p> : null}
    </div>
  </>;
  return href
    ? <a className="cm-card" href={href} target="_blank" rel="sponsored nofollow noopener" aria-label={`${item.name} · ${COPY.buy[locale]}`}>{body}</a>
    : <div className="cm-card is-waiting">{body}</div>;
}
