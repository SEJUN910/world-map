import { adminPinShopProductAction, adminRefreshShopAction } from "./actions";
import { chosenProduct, itemKey, productFrom, type ShopProduct, type StoredRow } from "@/lib/shop";
import type { ShopCollection } from "@/lib/shop";

// 루크 쇼핑 (202612200002_luke_shop.sql): each item's stored Coupang results; the admin picks the
// one the shop shows (default: the first). One small form per result, so it works without JavaScript.
const won = (value: number | null) => value ? `${value.toLocaleString("ko-KR")}원` : "가격 없음";
export function ShopSection({ collections, rows, failed }: { collections: ShopCollection[]; rows: Record<string, StoredRow & { error?: string | null; attempted_at?: string | null }>; failed: boolean }) {
  const all = collections.flatMap((collection) => collection.items.map((item) => ({ collection, item, row: rows[itemKey(collection.id, item.id)] })));
  const filled = all.filter(({ row }) => chosenProduct(row)).length;
  return <section>
    <h2>루크 쇼핑 상품 고르기</h2>
    <p className="adm-muted">
      {failed ? "상품 표를 불러오지 못했어요. DB 변경이 아직 적용되지 않았을 수 있어요."
        : `${all.length}개 중 ${filled}개에 쿠팡 상품이 있어요. 매일 새벽 쿠팡 검색 결과를 받아 와요(한 번에 8개씩). 상품마다 검색 결과 10개 중 보여 줄 것을 고를 수 있고, 고르지 않으면 1위가 보여요.`}
    </p>
    {!failed && <form action={adminRefreshShopAction} className="adm-shop__refresh">
      <input type="hidden" name="tab" value="shop" />
      <button type="submit">지금 받아오기 (최대 8개)</button>
      <span className="adm-sub">지금 시즌 상품부터 받아요. 쿠팡 호출 한도 때문에 1시간에 8개까지예요.</span>
    </form>}
    {collections.map((collection) => <div key={collection.id} className="adm-shop">
      <h3>{collection.emoji} {collection.title.ko}</h3>
      {collection.items.map((item) => {
        const key = itemKey(collection.id, item.id);
        const row = rows[key];
        const results = (Array.isArray(row?.results) ? row.results : []).map(productFrom).filter((product): product is ShopProduct => !!product);
        const shown = chosenProduct(row);
        return <details key={item.id} className="adm-shop__item">
          <summary>
            <strong>{item.name.ko}</strong> <span className="adm-sub">검색어 “{item.keyword}”</span>
            {" · "}{shown ? <span>{shown.name.slice(0, 40)}{row?.pinned_product_id ? " (고름)" : " (1위)"}</span> : <span className="adm-sub">{row?.error ? `실패: ${row.error.slice(0, 60)}` : "아직 없음"}</span>}
          </summary>
          {results.length ? <ul className="adm-shop__results">
            {results.map((product, index) => <li key={product.id} className={product.id === shown?.id ? "is-shown" : undefined}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {product.image ? <img src={product.image} alt="" width={72} height={72} loading="lazy" referrerPolicy="no-referrer" /> : <span className="adm-shop__noimg" />}
              <span><b>{index + 1}.</b> {product.name}<br /><span className="adm-sub">{won(product.price)}{product.rocket ? " · 로켓배송" : ""}</span></span>
              {product.id === shown?.id ? <span className="adm-sub">보이는 중</span>
                : <form action={adminPinShopProductAction}><input type="hidden" name="tab" value="shop" /><input type="hidden" name="key" value={key} /><input type="hidden" name="product" value={product.id} /><button type="submit">이걸로</button></form>}
            </li>)}
            {row?.pinned_product_id && <li><form action={adminPinShopProductAction}><input type="hidden" name="tab" value="shop" /><input type="hidden" name="key" value={key} /><input type="hidden" name="product" value="" /><button type="submit">1위로 되돌리기</button></form></li>}
          </ul> : <p className="adm-muted">검색 결과가 아직 없어요.</p>}
        </details>;
      })}
    </div>)}
  </section>;
}
