import type { Database } from "@/lib/supabase/database.types";
import { adminImportShopDraftsAction, adminDeleteShopItemAction, adminPinShopProductAction, adminPublishShopItemAction, adminRefreshShopAction, adminSaveShopItemAction } from "./actions";
import { hiddenShopThemeItems, hiddenShopThemes } from "@/lib/shop-themes";
import { CATEGORIES, CATEGORY_TEXT, chosenProduct, productFrom, SEASONS, SEASON_TEXT, type ShopItem, type ShopProduct, type StoredRow } from "@/lib/shop";

// 루크 커뮤니티 shop (202612200003_community.sql): the picks themselves (add, edit, hide, delete) and,
// per pick, the stored Coupang results to choose from (default: the first). Plain forms, no JavaScript.
type Row = StoredRow & { error?: string | null; attempted_at?: string | null };
const won = (value: number | null) => value ? `${value.toLocaleString("ko-KR")}원` : "가격 없음";

function ItemForm({ item, theme }: { item?: ShopItem; theme: string | null }) {
  return <form action={adminSaveShopItemAction} className="adm-pick">
    <input type="hidden" name="tab" value="shop" />
    <ThemeField theme={theme} />
    {item ? <input type="hidden" name="id" value={item.id} /> : <input type="hidden" name="new" value="1" />}
    <label>이름<input name="name" required maxLength={80} defaultValue={item?.name} placeholder="예: 대림절 초 세트" /></label>
    <label>쿠팡 검색어<input name="keyword" required minLength={2} maxLength={100} defaultValue={item?.keyword} placeholder="쿠팡에서 찾을 말" /></label>
    <label>한 줄 소개<input name="note" maxLength={300} defaultValue={item?.note} placeholder="어디에 쓰면 좋은지" /></label>
    <div className="adm-pick__row">
      <label>카테고리<select name="category" defaultValue={item?.category ?? "church"}>
        {CATEGORIES.map((category) => <option key={category} value={category}>{CATEGORY_TEXT[category].ko}</option>)}
      </select></label>
      <label>시즌<select name="season" defaultValue={item?.season ?? ""}>
        <option value="">시즌 없음</option>
        {SEASONS.map((season) => <option key={season} value={season}>{SEASON_TEXT[season].title.ko}</option>)}
      </select></label>
    </div>
    <label>태그<input name="tags" defaultValue={item ? item.tags.join(", ") : theme ?? ""} placeholder="쉼표로 나눠요. 예: 유치부, 성탄" /></label>
    <label>쿠팡 파트너스 링크 (선택)<input name="coupang_link" type="url" defaultValue={item?.coupang_link ?? ""} placeholder="https://link.coupang.com/…" /></label>
    <div className="adm-pick__row">
      <label className="adm-pick__check"><input type="checkbox" name="featured" defaultChecked={item?.featured} /> 추천 탭에 보이기</label>
      {item?.status === "published"
        ? <label className="adm-pick__check"><input type="checkbox" name="status" value="hidden" /> 비공개로 전환</label>
        : <span className="adm-sub">비공개 · 쿠팡 상품을 골라야 공개돼요.</span>}
    </div>
    <button type="submit">{item ? "저장" : "비공개 추천템 추가"}</button>
  </form>;
}

function ThemeField({ theme }: { theme: string | null }) {
  return theme ? <input type="hidden" name="shopTheme" value={theme} /> : null;
}

function Results({ item, row, theme }: { item: ShopItem; row: Row | undefined; theme: string | null }) {
  const results = (Array.isArray(row?.results) ? row.results : []).map(productFrom).filter((product): product is ShopProduct => !!product);
  const draft = item.status === "hidden";
  const shown = draft ? null : chosenProduct(row);
  const pin = (product: string, label: string) => <form action={draft ? adminPublishShopItemAction : adminPinShopProductAction}>
    <input type="hidden" name="tab" value="shop" /><input type="hidden" name="key" value={item.id} /><input type="hidden" name="product" value={product} />
    <ThemeField theme={theme} />
    <button type="submit">{label}</button>
  </form>;
  if (!results.length) return <p className="adm-muted">{row?.error ? `쿠팡 검색 실패: ${row.error.slice(0, 80)}` : "쿠팡 검색 결과가 아직 없어요."}</p>;
  return <ul className="adm-shop__results">
    {results.map((product, index) => <li key={product.id} className={product.id === shown?.id ? "is-shown" : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {product.image ? <img src={product.image} alt="" width={72} height={72} loading="lazy" referrerPolicy="no-referrer" /> : <span className="adm-shop__noimg" />}
      <span><b>{index + 1}.</b> {product.name}<br /><span className="adm-sub">{won(product.price)}{product.rocket ? " · 로켓배송" : ""}</span></span>
      {draft && row?.error ? <span className="adm-muted">다시 수집 후 공개 가능</span>
        : product.id === shown?.id ? <span className="adm-sub">보이는 중</span>
        : pin(product.id, draft ? "이 상품으로 공개" : "이걸로")}
    </li>)}
    {!draft && row?.pinned_product_id && <li>{!shown && <span className="adm-muted">선택한 상품이 검색 결과에 없어요. 다른 상품을 고르기 전에는 목록에 나오지 않아요.</span>}{pin("", "1위로 되돌리기")}</li>}
  </ul>;
}

type Run = Database["public"]["Functions"]["admin_shop_runs"]["Returns"][number];
const statuses: Record<string, string> = {
  running: "진행 중", unknown: "완료 미확인", success: "성공", empty: "검색 결과 없음", partial: "일부 실패",
  failed: "검색 실패", stopped: "호출 중단", no_target: "대상 없음", budget: "한도 소진", missing_keys: "키 미설정",
  read_failed: "조회 실패", store_failed: "저장 실패",
};
function RunHistory({ runs }: { runs: Run[] | null }) {
  return <details className="adm-shop__item">
    <summary>최근 수집 이력 (한국 시간)</summary>
    {!runs ? <p>이력을 확인할 수 없어요.</p> : !runs.length ? <p>아직 기록된 수집이 없어요.</p> :
      <ol>{runs.map(run => <li key={run.started_at}>
        {new Date(run.started_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} · {run.platform} ·{" "}
        {run.source === "cron" ? `자동 ${run.slot}번` : run.source === "admin_hidden" ? "비공개 수동" : "공개 수동"} ·{" "}
        <strong>{statuses[run.status] ?? run.status}</strong>
        <p className="adm-sub">검색 {run.attempted} · 검색 실패 {run.failed} · 저장 {run.saved}건 (빈 결과 {run.empty_results}) · 상품 {run.products}개</p>
      </li>)}</ol>}
  </details>;
}

export function ShopSection({ items, rows, failed, theme, runs }: { runs: Run[] | null; items: ShopItem[]; rows: Record<string, Row>; failed: boolean; theme: string | null }) {
  const manual = process.env.NEXT_PUBLIC_CF_WORKER !== "1";
  const themes = hiddenShopThemes(items, theme);
  const drafts = hiddenShopThemeItems(items, theme);
  const hasResults = drafts.filter((item) => !rows[item.id]?.error && chosenProduct(rows[item.id])).length;
  const list = theme ? drafts : items;
  const filled = items.filter((item) => chosenProduct(rows[item.id])).length;
  return <section>
    <h2>룩픽 추천템</h2>
    <RunHistory runs={runs} />
    {!manual && <p className="adm-muted">저장된 상품을 조회합니다. 이 서버에서는 수동 수집이 꺼져 있어요.</p>}
    <p className="adm-muted">
      {failed ? "추천템 표를 불러오지 못했어요. DB 변경(202612200003)이 아직 적용되지 않았을 수 있어요."
        : `추천템 ${items.length}개 중 ${filled}개에 쿠팡 상품이 있어요. 00시 10분부터 두 시간마다 최대 8개를 검색해요. 공개 상품을 먼저 갱신하고 남는 한도로 비공개 후보를 검색해요. 공개 여부는 관리자가 결정해요.`}
    </p>
    {!failed && <>
      {manual && <form action={adminRefreshShopAction} className="adm-shop__refresh">
          <input type="hidden" name="shopRequest" value={crypto.randomUUID()} />
        <input type="hidden" name="tab" value="shop" />
        <button type="submit">공개 추천템 갱신 (10개씩)</button>
        <span className="adm-sub">최근 65분간의 자동·수동 검색을 합산해 남은 범위에서 최대 10개를 받아요.</span>
      </form>}
      <section className="adm-theme-queue" aria-labelledby="draft-theme-title">
        <h3 id="draft-theme-title">비공개 후보 · 테마별 수집</h3>
        <form action="/admin" method="get" className="adm-theme-queue__picker">
          <input type="hidden" name="tab" value="shop" />
          <label htmlFor="draft-shop-theme">테마</label>
          <select id="draft-shop-theme" name="shopTheme" defaultValue={theme ?? ""}>
            <option value="">전체 비공개 후보</option>
            {themes.map(([tag, count]) => <option key={tag} value={tag}>#{tag} ({count}개)</option>)}
          </select>
          <button type="submit">테마 보기</button>
        </form>
        <p className="adm-sub">{theme ? <strong>#{theme} · </strong> : null}비공개 {drafts.length}개 · 검색 결과 있음 {hasResults}개</p>
        {manual && <form action={adminRefreshShopAction} className="adm-shop__refresh">
          <input type="hidden" name="shopRequest" value={crypto.randomUUID()} />
          <input type="hidden" name="tab" value="shop" />
          <input type="hidden" name="queue" value="hidden" />
          <ThemeField theme={theme} />
          <button type="submit" disabled={!drafts.length}>{theme ? "이 테마만 수집 (최대 10개)" : "전체 비공개 후보 수집 (최대 10개)"}</button>
          <span className="adm-sub">선택한 범위에서 오래전에 검색한 후보부터 조회해요. 공개는 따로 골라야 해요.</span>
        </form>}
      </section>
      <details className="adm-shop__item adm-shop__new">
        <summary><strong>+ 새 추천템 추가</strong></summary>
        <ItemForm theme={theme} />
      </details>
      <details className="adm-shop__item adm-shop__new">
        <summary><strong>AI 후보 한 번에 넣기</strong></summary>
        <form action={adminImportShopDraftsAction} className="adm-pick">
          <input type="hidden" name="tab" value="shop" />
          <ThemeField theme={theme} />
          <label>비공개 후보 JSON (최대 10개)
            <textarea name="drafts" required maxLength={14000} rows={7} spellCheck={false} placeholder={'[{"name":"여벌 방한장갑","keyword":"아동용 방한장갑 손목 조임","note":"손바닥 폭과 손목 조임을 확인하세요.","category":"life","tags":["겨울야외"]}]'} />
          </label>
          <p className="adm-sub">중복은 건너뛰며, 링크·가격 없이 비공개 후보만 추가해요. 쿠팡 검색이나 공개는 실행하지 않아요.</p>
          <button type="submit">비공개 후보 추가</button>
        </form>
      </details>
      {theme && !list.length && <p className="adm-muted">이 테마에 남은 비공개 후보가 없어요.</p>}
      <div className="adm-shop">
        {list.map((item) => {
          const row = rows[item.id];
          const shown = chosenProduct(row);
          return <details key={item.id} className="adm-shop__item">
            <summary>
              <strong>{item.name}</strong>
              <span className="adm-sub"> · {CATEGORY_TEXT[item.category].ko}{item.season ? ` · ${SEASON_TEXT[item.season].title.ko}` : ""}{item.featured ? " · 추천" : ""}{item.status === "hidden" ? " · 숨김" : ""}</span>
              <br /><span className="adm-sub">{item.status === "hidden" && shown ? "수집 완료 · 공개 대기" : shown ? `${shown.name.slice(0, 40)}${row?.pinned_product_id ? " (고름)" : " (1위)"}` : row?.error ? "쿠팡 검색 실패" : "쿠팡 상품 아직 없음"}</span>
            </summary>
            <ItemForm item={item} theme={theme} />
            <h4>{item.status === "hidden" ? "비공개 쿠팡 후보" : "보여 줄 쿠팡 상품"}</h4>
            <Results item={item} row={row} theme={theme} />
            <details className="adm-pick__delete">
              <summary>추천템 지우기</summary>
              <form action={adminDeleteShopItemAction}>
                <input type="hidden" name="tab" value="shop" /><input type="hidden" name="id" value={item.id} />
                <ThemeField theme={theme} />
                <button type="submit">“{item.name}” 지우기 (받아 온 쿠팡 상품도 지워져요)</button>
              </form>
            </details>
          </details>;
        })}
      </div>
    </>}
  </section>;
}
