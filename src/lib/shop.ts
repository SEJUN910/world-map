// 루크 커뮤니티's shop (docs/WORK_LOG.md 2026-12-20): hand-picked items (shop_items) with a Coupang
// search keyword, a category, tags, an optional church season and a "recommended" flag. The crons
// and the admin's button store Coupang Partners search results per item (shop_products, src/lib/
// shop-refresh.ts); a card shows the admin's pick among them, or the first. Coupang only: an item
// with no partner link has no buy button.
import type { Locale } from "./i18n";

export type Text = Record<Locale, string>;
export const SEASONS = ["new-year", "lent-easter", "family", "summer", "autumn", "thanksgiving", "advent-christmas"] as const;
export type Season = (typeof SEASONS)[number];
export function isSeason(value: unknown): value is Season { return typeof value === "string" && (SEASONS as readonly string[]).includes(value); }

export const CATEGORIES = ["church", "class", "craft", "stationery", "book", "gift", "event", "life"] as const;
export type Category = (typeof CATEGORIES)[number];
export function isCategory(value: unknown): value is Category { return typeof value === "string" && (CATEGORIES as readonly string[]).includes(value); }
export const CATEGORY_TEXT: Record<Category, Text> = {
  church: { ko: "교회", en: "Church", "zh-TW": "教會" },
  class: { ko: "교육·교구", en: "Learning", "zh-TW": "教育教具" },
  craft: { ko: "만들기", en: "Crafts", "zh-TW": "手作" },
  stationery: { ko: "문구·카드", en: "Stationery", "zh-TW": "文具卡片" },
  book: { ko: "책", en: "Books", "zh-TW": "書籍" },
  gift: { ko: "선물", en: "Gifts", "zh-TW": "禮物" },
  event: { ko: "파티·장식", en: "Party and decor", "zh-TW": "派對佈置" },
  life: { ko: "생활·리빙", en: "Living", "zh-TW": "生活居家" },
};

/** One pick, as shop_items stores it (202612200003_community.sql). */
export type ShopItem = {
  id: string; name: string; note: string; keyword: string; category: Category; tags: string[];
  season: Season | null; featured: boolean; status: "published" | "hidden"; coupang_link: string | null; sort: number;
  /** When the pick was added (created_at), for 신상; null when not read. */
  created?: string | null;
};
export type ShopProduct = { id: string; name: string; price: number | null; image: string | null; url: string; rocket: boolean; freeShipping: boolean };
export type StoredRow = { item_key: string; results: unknown; pinned_product_id: string | null; fetched_at: string | null };
const SLUG = /^[a-z0-9-]{1,60}$/;
export const isItemId = (value: unknown): value is string => typeof value === "string" && SLUG.test(value);

/** Partner links only: Coupang's tracking host. */
export function isPartnerLink(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "link.coupang.com" && !url.username && !url.password && !url.port;
  } catch { return false; }
}
/** Coupang's own image hosts (*.coupangcdn.com, and *.coupang.com such as the Partners image proxy). */
export function isProductImage(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && /^([a-z0-9-]+\.)+coupang(cdn)?\.com$/.test(url.hostname) && !url.username && !url.port;
  } catch { return false; }
}
/** A product photo address as Coupang may send it (sometimes http://), upgraded to https, or null. */
export function productImage(value: unknown) {
  const upgraded = typeof value === "string" ? value.trim().replace(/^http:\/\//i, "https://") : value;
  return isProductImage(upgraded) ? upgraded : null;
}
/** A database row, or null when it isn't a usable pick. */
export function itemFrom(value: unknown): ShopItem | null {
  const row = value as Record<string, unknown> | null;
  if (!row || !isItemId(row.id) || typeof row.name !== "string" || !row.name.trim() || typeof row.keyword !== "string" || !isCategory(row.category)) return null;
  return {
    id: row.id, name: row.name.trim(), note: typeof row.note === "string" ? row.note : "", keyword: row.keyword, category: row.category,
    tags: Array.isArray(row.tags) ? row.tags.filter((tag): tag is string => typeof tag === "string" && !!tag.trim()).map((tag) => tag.trim()) : [],
    season: isSeason(row.season) ? row.season : null, featured: row.featured === true, status: row.status === "hidden" ? "hidden" : "published",
    coupang_link: isPartnerLink(row.coupang_link) ? row.coupang_link : null, sort: typeof row.sort === "number" ? row.sort : 0,
    created: typeof row.created_at === "string" ? row.created_at : null,
  };
}
/** Tags as the admin types them: comma or space separated, # optional, at most 8 of up to 20 characters. */
export function parseTags(value: string) {
  return [...new Set(value.split(/[,\s]+/).map((tag) => tag.replace(/^#/, "").trim()).filter((tag) => tag && tag.length <= 20))].slice(0, 8);
}

/** One stored result, or null when it isn't a usable partner product. */
export function productFrom(value: unknown): ShopProduct | null {
  const row = value as Record<string, unknown> | null;
  if (!row || typeof row !== "object") return null;
  const id = String(row.id ?? "");
  const name = typeof row.name === "string" ? row.name.trim().slice(0, 200) : "";
  if (!/^[0-9]{1,20}$/.test(id) || !name || !isPartnerLink(row.url)) return null;
  const price = typeof row.price === "number" && Number.isFinite(row.price) && row.price > 0 ? Math.round(row.price) : null;
  return { id, name, price, image: productImage(row.image), url: row.url, rocket: row.rocket === true, freeShipping: row.freeShipping === true };
}
/** What an item's card shows: the admin's pick among the stored results, else the first. */
export function chosenProduct(row: StoredRow | undefined): ShopProduct | null {
  if (!row || !Array.isArray(row.results)) return null;
  const products = row.results.map(productFrom).filter((product): product is ShopProduct => !!product);
  return row.pinned_product_id
    ? products.find((product) => product.id === row.pinned_product_id) ?? null
    : products[0] ?? null;
}
/** The picks the public pages show: only those with a fetched Coupang product (a pick still
 *  waiting for one stays hidden, from lists, counts, tags and themes alike). */
export function readyItems(items: ShopItem[], rows: Record<string, StoredRow>) {
  return items.filter((item) => item.status === "published" && !!chosenProduct(rows[item.id]));
}
/** The card's buy link: the stored product, else a hand-made partner link, else none. */
export function buyLink(item: ShopItem, product: ShopProduct | null) {
  return product?.url ?? item.coupang_link ?? null;
}

// ---- Browsing: /community/shop?tab=…&cat=…&tag=…&q=… ----
export const TABS = ["picks", "new", "season", "all"] as const;
export type Tab = (typeof TABS)[number];
export type Browse = { tab: Tab; category: Category | null; tag: string | null; season: Season | null; query: string };
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
/** The address's filters, cleaned; the season tab defaults to today's season. */
export function readBrowse(search: Record<string, string | string[] | undefined>, currentSeason: Season): Browse {
  const tab = (TABS as readonly string[]).includes(one(search.tab)) ? one(search.tab) as Tab : "picks";
  const category = isCategory(one(search.cat)) ? one(search.cat) as Category : null;
  const tag = one(search.tag).trim().slice(0, 20) || null;
  const query = one(search.q).trim().slice(0, 40);
  const season = tab === "season" ? (isSeason(one(search.season)) ? one(search.season) as Season : currentSeason) : null;
  return { tab, category, tag, season, query };
}
/** The items a browse shows, in the admin's order. A search looks at our name, note, tags and the shown product's name. */
export function filterItems(items: ShopItem[], browse: Browse, productName: (item: ShopItem) => string | undefined = () => undefined) {
  const words = browse.query.toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (item.status !== "published") return false;
    if (browse.tab === "picks" && !item.featured && !words.length && !browse.category && !browse.tag) return false;
    if (browse.season && item.season !== browse.season) return false;
    if (browse.category && item.category !== browse.category) return false;
    if (browse.tag && !item.tags.includes(browse.tag)) return false;
    if (words.length) {
      const text = [item.name, item.note, item.keyword, ...item.tags, productName(item) ?? ""].join(" ").toLowerCase();
      if (!words.every((word) => text.includes(word))) return false;
    }
    return true;
  }).sort(browse.tab === "new" ? newestFirst : (a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "ko"));
}
/** 신상: the most recently added picks first (then the admin's order). */
export const newestFirst = (a: ShopItem, b: ShopItem) => (b.created ?? "").localeCompare(a.created ?? "") || b.sort - a.sort;
/** The most used tags, for the tag row. */
export function topTags(items: ShopItem[], limit = 12) {
  const counts = new Map<string, number>();
  for (const item of items) if (item.status === "published") for (const tag of item.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko")).slice(0, limit).map(([tag]) => tag);
}

// ---- The church year ----
const day = (year: number, month: number, date: number) => new Date(Date.UTC(year, month - 1, date));
const addDays = (value: Date, days: number) => new Date(value.getTime() + days * 86_400_000);
/** Western (Gregorian) Easter Sunday: the anonymous Gregorian algorithm (Meeus/Jones/Butcher). */
export function easter(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return day(year, Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1);
}
/** Korean churches keep 추수감사주일 on the third Sunday of November. */
export function thanksgiving(year: number) {
  const first = day(year, 11, 1);
  return addDays(first, ((7 - first.getUTCDay()) % 7) + 14);
}
export type SeasonRange = { season: Season; start: Date; end: Date };
/** One cover of the year, inclusive dates; new year runs from Dec 26 to two weeks before Ash Wednesday. */
export function seasonRanges(year: number): SeasonRange[] {
  const easterDay = easter(year), lentStart = addDays(easterDay, -46 - 14), giving = thanksgiving(year);
  return [
    { season: "new-year", start: day(year - 1, 12, 26), end: addDays(lentStart, -1) },
    { season: "lent-easter", start: lentStart, end: easterDay },
    { season: "family", start: addDays(easterDay, 1), end: day(year, 5, 31) },
    { season: "summer", start: day(year, 6, 1), end: day(year, 8, 31) },
    { season: "autumn", start: day(year, 9, 1), end: day(year, 10, 31) },
    { season: "thanksgiving", start: day(year, 11, 1), end: giving },
    { season: "advent-christmas", start: addDays(giving, 1), end: day(year, 12, 25) },
  ];
}
/** Every season in order from today's (Seoul), the first being today's. */
export function seasonsFrom(now: Date): SeasonRange[] {
  const [year, month, date] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(now).split("-").map(Number);
  const today = day(year, month, date);
  return [...seasonRanges(year), ...seasonRanges(year + 1)].filter((range) => range.end >= today).slice(0, SEASONS.length);
}
export const SEASON_TEXT: Record<Season, { title: Text; summary: Text }> = {
  "new-year": {
    title: { ko: "신년·새 학기 준비", en: "New year", "zh-TW": "新年" },
    summary: { ko: "신년 예배와 성경 읽기 결심, 교회 학교 새 반을 시작할 때.", en: "New Year services, Bible reading plans and new Sunday school classes.", "zh-TW": "新年禮拜、讀經計畫，以及主日學新班級開始的時候。" },
  },
  "lent-easter": {
    title: { ko: "사순절·부활절", en: "Lent and Easter", "zh-TW": "大齋期與復活節" },
    summary: { ko: "재의 수요일부터 고난주간, 부활주일까지 묵상과 부활절 행사.", en: "From Ash Wednesday through Holy Week to Easter Sunday.", "zh-TW": "從聖灰星期三、受難週到復活節主日的默想與活動。" },
  },
  family: {
    title: { ko: "가정의 달·어린이주일", en: "Family month", "zh-TW": "家庭月" },
    summary: { ko: "어린이주일과 어버이주일, 가정 예배를 준비할 때.", en: "Children's Sunday, Parents' Sunday and family worship.", "zh-TW": "兒童主日、雙親主日與家庭禮拜。" },
  },
  summer: {
    title: { ko: "여름성경학교·수련회", en: "Vacation Bible School and camp", "zh-TW": "暑期聖經學校與夏令營" },
    summary: { ko: "여름성경학교, 수련회, 단기선교를 떠나기 전에.", en: "Before VBS, youth camps and short-term mission trips.", "zh-TW": "暑期聖經學校、夏令營與短宣出發之前。" },
  },
  autumn: {
    title: { ko: "가을 학기·종교개혁주일", en: "Autumn and Reformation Sunday", "zh-TW": "秋季與宗教改革主日" },
    summary: { ko: "가을 교회 학교 학기와 10월 종교개혁주일.", en: "The autumn Sunday school term and Reformation Sunday in October.", "zh-TW": "秋季主日學學期與十月的宗教改革主日。" },
  },
  thanksgiving: {
    title: { ko: "추수감사절", en: "Thanksgiving", "zh-TW": "感恩節" },
    summary: { ko: "추수감사주일 장식과 감사 나눔.", en: "Thanksgiving Sunday decorations and gratitude crafts.", "zh-TW": "感恩主日佈置與感恩分享。" },
  },
  "advent-christmas": {
    title: { ko: "대림절·성탄절", en: "Advent and Christmas", "zh-TW": "將臨期與聖誕節" },
    summary: { ko: "대림절 초를 켜고 성탄 예배와 성탄 선물을 준비할 때.", en: "Advent candles, Christmas services and gifts.", "zh-TW": "點將臨期蠟燭，準備聖誕禮拜與禮物。" },
  },
};
export function rangeLabel(range: SeasonRange, locale: Locale) {
  const format = new Intl.DateTimeFormat(locale, { month: "long", day: "numeric", timeZone: "UTC" });
  return `${format.format(range.start)} – ${format.format(range.end)}`;
}

// The section's name, in one place so it can be renamed (luke chose 룩픽 on 2026-12-20; the path stays /community):
// 룩픽 in Korean text, LOOKPICK as the logo and in other languages.
export const COMMUNITY_BRAND: Text = { ko: "룩픽", en: "LOOKPICK", "zh-TW": "LOOKPICK" };
export const COMMUNITY_WORDMARK = "LOOKPICK";
/** Coupang Partners' disclosure sentence (ko is the program's recommended wording). */
export const DISCLOSURE: Text = {
  ko: "이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.",
  en: "This page is part of the Coupang Partners program, and LukeMap receives a commission on purchases made through its links.",
  "zh-TW": "本頁面為 Coupang Partners 推廣活動的一部分，透過連結購買時本站會獲得一定佣金。",
};
export const COPY = {
  intro: { ko: "루크가 직접 고른 물건과 짧은 이야기를 모아 두는 곳이에요.", en: "Things Luke picked, with a few words on why.", "zh-TW": "路克親自挑選的好物與簡短故事。" },
  home: { ko: "홈", en: "Home", "zh-TW": "首頁" },
  blog: { ko: "블로그", en: "Blog", "zh-TW": "部落格" },
  shop: { ko: "쇼핑", en: "Shop", "zh-TW": "購物" },
  picks: { ko: "추천", en: "Picks", "zh-TW": "推薦" },
  season: { ko: "이번 시즌", en: "This season", "zh-TW": "本季" },
  all: { ko: "전체", en: "All", "zh-TW": "全部" },
  allCategories: { ko: "전체 카테고리", en: "All categories", "zh-TW": "全部分類" },
  search: { ko: "추천템 검색", en: "Search picks", "zh-TW": "搜尋推薦" },
  searchButton: { ko: "검색", en: "Search", "zh-TW": "搜尋" },
  results: { ko: "{count}개", en: "{count} items", "zh-TW": "{count} 件" },
  none: { ko: "조건에 맞는 추천템이 없어요.", en: "No picks match.", "zh-TW": "沒有符合的推薦。" },
  clear: { ko: "조건 지우기", en: "Clear filters", "zh-TW": "清除條件" },
  seasonNow: { ko: "지금 시즌", en: "Now", "zh-TW": "目前" },
  seasonPicks: { ko: "이번 시즌 추천템", en: "Picks for this season", "zh-TW": "本季推薦" },
  more: { ko: "더 보기", en: "See more", "zh-TW": "查看更多" },
  blogSoon: { ko: "첫 글을 준비하고 있어요.", en: "The first post is on its way.", "zh-TW": "第一篇文章準備中。" },
  categories: { ko: "카테고리", en: "Categories", "zh-TW": "分類" },
  buy: { ko: "쿠팡에서 보기", en: "See on Coupang", "zh-TW": "在 Coupang 查看" },
  soon: { ko: "상품 준비 중", en: "Coming soon", "zh-TW": "準備中" },
  rocket: { ko: "로켓배송", en: "Rocket", "zh-TW": "火箭配送" },
  thisSeason: { ko: "이번 시즌", en: "This season", "zh-TW": "本季" },
  seeSeason: { ko: "이번 시즌 추천템 보기", en: "See this season's picks", "zh-TW": "查看本季推薦" },
  browseAll: { ko: "전체 둘러보기", en: "Browse all", "zh-TW": "瀏覽全部" },
  shopIntro: { ko: "루크가 직접 고른 것들이에요.", en: "Hand-picked by Luke.", "zh-TW": "路克親自挑選。" },
  noteTitle: { ko: "루크의 노트", en: "Luke's notes", "zh-TW": "路克的筆記" },
  noteBody: { ko: "써 보고 좋았던 것들과 고른 이유를 짧게 나눌 거예요.", en: "Short notes on things worth using and why they were picked.", "zh-TW": "簡短分享好用的東西與挑選的理由。" },
  popularTags: { ko: "많이 찾는 태그", en: "Popular tags", "zh-TW": "熱門標籤" },
  pick: { ko: "추천", en: "Pick", "zh-TW": "推薦" },
  toShop: { ko: "쇼핑 둘러보기", en: "Go to the shop", "zh-TW": "前往購物" },
  lukePicks: { ko: "루크가 고른 것", en: "Luke's picks", "zh-TW": "路克精選" },
  moreSeason: { ko: "이번 시즌 더 보기", en: "More for this season", "zh-TW": "更多本季推薦" },
  browse: { ko: "둘러보기", en: "Browse", "zh-TW": "瀏覽" },
  shopTitle: { ko: "루크가 고른 것들", en: "Things Luke picked", "zh-TW": "路克挑選的好物" },
  newest: { ko: "신상", en: "New", "zh-TW": "新品" },
  picksTitle: { ko: "추천템", en: "Picks", "zh-TW": "推薦" },
  themes: { ko: "테마", en: "Themes", "zh-TW": "主題" },
  sort: { ko: "정렬", en: "Sort", "zh-TW": "排序" },
  prices: { ko: "가격과 재고는 쿠팡에서 바뀔 수 있어요. 쿠팡은 한국에서 주문·배송돼요.", en: "Prices and stock can change on Coupang, which ships within Korea.", "zh-TW": "價格與庫存可能變動，Coupang 僅於韓國配送。" },
} as const satisfies Record<string, Text>;
export const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));

/** The admin's add/edit form, checked the same way the table's constraints check it; null if not usable. */
export function itemInput(form: { get(name: string): unknown }, newId: () => string): Omit<ShopItem, "sort" | "created"> | null {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const id = text("id") || newId();
  const name = text("name"), note = text("note"), keyword = text("keyword"), category = text("category"), season = text("season"), link = text("coupang_link");
  const tags = parseTags(text("tags"));
  if (!isItemId(id) || !name || name.length > 80 || note.length > 300 || keyword.length < 2 || keyword.length > 100 || !isCategory(category)) return null;
  if (season && !isSeason(season)) return null;
  if (link && !isPartnerLink(link)) return null;
  return { id, name, note, keyword, category, tags, season: season ? season as Season : null, featured: form.get("featured") === "on", status: form.get("status") === "hidden" ? "hidden" : "published", coupang_link: link || null };
}

/** Refresh order: published picks of today's season first (Seoul), then the rest. */
export function refreshOrder(items: ShopItem[], now: Date, status: ShopItem["status"] = "published") {
  const current = seasonsFrom(now)[0]?.season;
  const all = items.filter((item) => item.status === status).map((item) => ({ key: item.id, keyword: item.keyword, now: item.season === current }));
  return { first: all.filter((item) => item.now), rest: all.filter((item) => !item.now) };
}
