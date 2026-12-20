// 루크 쇼핑 (/shop, docs/WORK_LOG.md 2026-12-20): themed collections of hand-picked items. Each
// item has a Coupang search keyword; /api/cron/shop/[run] stores Coupang Partners search results
// for it (shop_products) and the page shows the admin's pick among them, or the first.
// Coupang only: an item with no stored partner link has no buy button.
import type { Locale } from "./i18n";

export type Text = Record<Locale, string>;
export const SEASONS = ["new-year", "lent-easter", "family", "summer", "autumn", "thanksgiving", "advent-christmas"] as const;
export type Season = (typeof SEASONS)[number];
export function isSeason(value: unknown): value is Season { return typeof value === "string" && (SEASONS as readonly string[]).includes(value); }

export type ShopItem = {
  id: string; section: string; name: Text; note: Text; keyword: string;
  /** Hand-made partner links: Coupang now; room for another program's link later. */
  links?: { coupang?: string };
};
export type ShopSection = { id: string; title: Text; summary: Text };
export type ShopCollection = {
  id: string; emoji: string; accent: string; title: Text; summary: Text;
  /** "seasons": sections are the church year's seasons, today's first. "list": sections in file order. */
  kind: "seasons" | "list";
  sections?: ShopSection[]; items: ShopItem[];
};
export type ShopProduct = { id: string; name: string; price: number | null; image: string | null; url: string; rocket: boolean; freeShipping: boolean };
export type StoredRow = { item_key: string; results: unknown; pinned_product_id: string | null; fetched_at: string | null };

export const itemKey = (collection: string, item: string) => `${collection}/${item}`;
const SLUG = /^[a-z0-9-]{1,60}$/;
const isText = (value: unknown): value is Text => typeof value === "object" && value !== null && ["ko", "en", "zh-TW"].every((key) => typeof (value as Record<string, unknown>)[key] === "string" && (value as Record<string, string>)[key].trim() !== "");

/** Partner links only: Coupang's tracking host. */
export function isPartnerLink(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "link.coupang.com" && !url.username && !url.password && !url.port;
  } catch { return false; }
}
/** Coupang's image CDN (thumbnail*.coupangcdn.com, image*.coupangcdn.com). */
export function isProductImage(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && /^[a-z0-9-]+\.coupangcdn\.com$/.test(url.hostname) && !url.username && !url.port;
  } catch { return false; }
}

/** Problems in a collection file, for the test; the page drops what fails. */
export function collectionProblems(collection: ShopCollection) {
  const problems: string[] = [];
  if (!SLUG.test(collection.id)) problems.push(`bad id ${collection.id}`);
  if (!isText(collection.title) || !isText(collection.summary)) problems.push(`${collection.id}: title or summary`);
  if (!/^#[0-9a-f]{6}$/i.test(collection.accent)) problems.push(`${collection.id}: accent`);
  const sections = collection.kind === "seasons" ? [...SEASONS] : (collection.sections ?? []).map((section) => section.id);
  if (collection.kind === "list") for (const section of collection.sections ?? []) if (!SLUG.test(section.id) || !isText(section.title) || !isText(section.summary)) problems.push(`${collection.id}: section ${section.id}`);
  const ids = new Set<string>();
  for (const item of collection.items) {
    const where = `${collection.id}/${item.id}`;
    if (!SLUG.test(item.id) || ids.has(item.id)) problems.push(`${where}: id`);
    ids.add(item.id);
    if (!sections.includes(item.section)) problems.push(`${where}: section ${item.section}`);
    if (!isText(item.name) || !isText(item.note)) problems.push(`${where}: text`);
    if (typeof item.keyword !== "string" || item.keyword.trim().length < 2 || item.keyword.length > 100) problems.push(`${where}: keyword`);
    if (item.links?.coupang !== undefined && !isPartnerLink(item.links.coupang)) problems.push(`${where}: link`);
  }
  return problems;
}

/** One stored result, or null when it isn't a usable partner product. */
export function productFrom(value: unknown): ShopProduct | null {
  const row = value as Record<string, unknown> | null;
  if (!row || typeof row !== "object") return null;
  const id = String(row.id ?? "");
  const name = typeof row.name === "string" ? row.name.trim().slice(0, 200) : "";
  if (!/^[0-9]{1,20}$/.test(id) || !name || !isPartnerLink(row.url)) return null;
  const price = typeof row.price === "number" && Number.isFinite(row.price) && row.price > 0 ? Math.round(row.price) : null;
  return { id, name, price, image: isProductImage(row.image) ? row.image : null, url: row.url, rocket: row.rocket === true, freeShipping: row.freeShipping === true };
}
/** What an item's card shows: the admin's pick among the stored results, else the first. */
export function chosenProduct(row: StoredRow | undefined): ShopProduct | null {
  if (!row || !Array.isArray(row.results)) return null;
  const products = row.results.map(productFrom).filter((product): product is ShopProduct => !!product);
  return products.find((product) => product.id === row.pinned_product_id) ?? products[0] ?? null;
}
/** The card's buy link: the stored product, else a hand-made partner link, else none. */
export function buyLink(item: ShopItem, product: ShopProduct | null) {
  return product?.url ?? (isPartnerLink(item.links?.coupang) ? item.links!.coupang : null);
}

// ---- The church year (the "seasons" collections) ----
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

/** A collection's sections in display order, with today's season first and marked. */
export function collectionSections(collection: ShopCollection, now: Date) {
  if (collection.kind === "seasons") return seasonsFrom(now).map((range, index) => ({ id: range.season, title: SEASON_TEXT[range.season].title, summary: SEASON_TEXT[range.season].summary, range, now: index === 0 }));
  return (collection.sections ?? []).map((section) => ({ ...section, range: null as SeasonRange | null, now: false }));
}

export const SHOP_BRAND: Text = { ko: "루크 쇼핑", en: "Luke Shopping", "zh-TW": "路克購物" };
/** Coupang Partners' disclosure sentence (ko is the program's recommended wording). */
export const DISCLOSURE: Text = {
  ko: "이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.",
  en: "This page is part of the Coupang Partners program, and LukeMap receives a commission on purchases made through its links.",
  "zh-TW": "本頁面為 Coupang Partners 推廣活動的一部分，透過連結購買時本站會獲得一定佣金。",
};
export const SHOP_COPY = {
  intro: { ko: "교회와 일상에 필요한 것들을 테마별로 골라 두었어요.", en: "Hand-picked things for church and everyday life, by theme.", "zh-TW": "依主題挑選教會與日常生活的好物。" },
  all: { ko: "전체 보기", en: "See all", "zh-TW": "查看全部" },
  items: { ko: "{count}개 추천템", en: "{count} picks", "zh-TW": "{count} 件推薦" },
  now: { ko: "지금 시즌", en: "Now", "zh-TW": "目前節期" },
  buy: { ko: "쿠팡에서 보기", en: "See on Coupang", "zh-TW": "在 Coupang 查看" },
  soon: { ko: "상품 준비 중", en: "Coming soon", "zh-TW": "準備中" },
  rocket: { ko: "로켓배송", en: "Rocket delivery", "zh-TW": "火箭配送" },
  free: { ko: "무료배송", en: "Free shipping", "zh-TW": "免運" },
  priceAt: { ko: "{date} 기준 가격", en: "Price as of {date}", "zh-TW": "{date} 的價格" },
  prices: { ko: "가격과 재고, 배송은 쿠팡에서 바뀔 수 있어요. 구매 전에 쿠팡에서 확인해 주세요.", en: "Prices, stock and delivery can change on Coupang. Please check there before buying.", "zh-TW": "價格、庫存與配送可能隨時變動，購買前請在 Coupang 確認。" },
  home: { ko: "루크 쇼핑 홈", en: "Luke Shopping home", "zh-TW": "路克購物首頁" },
  korea: { ko: "쿠팡은 한국에서 주문·배송돼요.", en: "Coupang ships within Korea.", "zh-TW": "Coupang 僅於韓國配送。" },
} as const satisfies Record<string, Text>;
export const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));
