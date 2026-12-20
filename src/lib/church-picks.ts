// LukeMap Church seasonal picks (docs/WORK_LOG.md, 2026-12-20): things a church or Sunday school
// needs for each season of the church year, with a shop link per market. Phase 1 is a hand-picked
// list in data/church-picks/picks.json; affiliate ids live in data/church-picks/affiliates.json and
// links without them fall back to the shop's own search (no commission, no disclosure).
import type { Locale } from "./i18n";

export const SEASONS = ["new-year", "lent-easter", "family", "summer", "autumn", "thanksgiving", "advent-christmas"] as const;
export type Season = (typeof SEASONS)[number];
export function isSeason(value: unknown): value is Season { return typeof value === "string" && (SEASONS as readonly string[]).includes(value); }

export const MARKETS = ["coupang", "amazon", "shopee"] as const;
export type Market = (typeof MARKETS)[number];
export function isMarket(value: unknown): value is Market { return typeof value === "string" && (MARKETS as readonly string[]).includes(value); }

type Text = Record<Locale, string>;
export type PickItem = { id: string; season: Season; name: Text; note: Text; query: Record<Market, string>; links?: Partial<Record<Market, string>> };
export type Affiliates = { amazonTag: string | null };
export type Offer = { market: Market; url: string; sponsored: boolean };

/** Ymd as a UTC date, so day arithmetic never meets daylight saving. */
const day = (year: number, month: number, date: number) => new Date(Date.UTC(year, month - 1, date));
const addDays = (value: Date, days: number) => new Date(value.getTime() + days * 86_400_000);

/** Western (Gregorian) Easter Sunday: the anonymous Gregorian algorithm (Meeus/Jones/Butcher). */
export function easter(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), date = ((h + l - 7 * m + 114) % 31) + 1;
  return day(year, month, date);
}
/** The nth given weekday (0 = Sunday) of a month. */
function nthWeekday(year: number, month: number, weekday: number, nth: number) {
  const first = day(year, month, 1);
  return addDays(first, ((weekday - first.getUTCDay() + 7) % 7) + (nth - 1) * 7);
}
/** Korean churches keep 추수감사주일 on the third Sunday of November; the US holiday is the fourth Thursday. */
export function thanksgiving(year: number, market: Market) { return market === "amazon" ? nthWeekday(year, 11, 4, 4) : nthWeekday(year, 11, 0, 3); }

export type SeasonRange = { season: Season; start: Date; end: Date };
/**
 * The church year as one cover of the calendar year, inclusive dates:
 * new year (Dec 26 to two weeks before Ash Wednesday), Lent and Easter (to Easter Sunday),
 * family month (to May 31), summer (June to August), autumn (September and October),
 * Thanksgiving (November to Thanksgiving) and Advent and Christmas (to Dec 25).
 */
export function seasonRanges(year: number, market: Market): SeasonRange[] {
  const easterDay = easter(year), lentStart = addDays(easterDay, -46 - 14), giving = thanksgiving(year, market);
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
/** Today's date where the market's shoppers are (Seoul for Korea and Taiwan's +8 is close enough a day). */
export function marketToday(now: Date, market: Market) {
  const timeZone = market === "amazon" ? "America/New_York" : market === "shopee" ? "Asia/Taipei" : "Asia/Seoul";
  const [year, month, date] = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now).split("-").map(Number);
  return day(year, month, date);
}
/** The season that holds today, and every season in order from it: the coming year as the page lists it. */
export function seasonsFrom(now: Date, market: Market): SeasonRange[] {
  const today = marketToday(now, market);
  const year = today.getUTCFullYear();
  // After Christmas the new year's season belongs to next year's calendar.
  const ranges = [...seasonRanges(year, market), ...seasonRanges(year + 1, market)].filter((range) => range.end >= today);
  return ranges.slice(0, SEASONS.length);
}

/** Visitor country (x-vercel-ip-country) first, then the page language. */
export function marketFor(country: string | null, locale: Locale): Market {
  if (country === "KR") return "coupang";
  if (country === "US") return "amazon";
  if (country === "TW") return "shopee";
  return locale === "ko" ? "coupang" : locale === "zh-TW" ? "shopee" : "amazon";
}

/** Hosts a pick's own link may point at: each program's tracking or store domain. */
export const LINK_HOSTS: Record<Market, readonly string[]> = {
  coupang: ["link.coupang.com", "www.coupang.com", "coupang.com"],
  amazon: ["www.amazon.com", "amazon.com", "amzn.to"],
  shopee: ["s.shopee.tw", "shopee.tw", "shope.ee"],
};
export function isAllowedLink(market: Market, value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && LINK_HOSTS[market].includes(url.hostname);
  } catch { return false; }
}
const SEARCH: Record<Market, (query: string) => string> = {
  coupang: (query) => `https://www.coupang.com/np/search?q=${encodeURIComponent(query)}`,
  amazon: (query) => `https://www.amazon.com/s?k=${encodeURIComponent(query)}`,
  shopee: (query) => `https://shopee.tw/search?keyword=${encodeURIComponent(query)}`,
};
/** Only the programs' own tracking links earn a commission: a plain store link is not sponsored. */
const TRACKING_HOSTS = new Set(["link.coupang.com", "s.shopee.tw", "shope.ee", "amzn.to"]);
export function offerFor(item: PickItem, market: Market, affiliates: Affiliates): Offer {
  const own = item.links?.[market];
  if (own && isAllowedLink(market, own)) {
    const url = new URL(own);
    const tagged = market === "amazon" && url.searchParams.has("tag");
    return { market, url: own, sponsored: TRACKING_HOSTS.has(url.hostname) || tagged };
  }
  const search = SEARCH[market](item.query[market]);
  if (market === "amazon" && affiliates.amazonTag) return { market, url: `${search}&tag=${encodeURIComponent(affiliates.amazonTag)}`, sponsored: true };
  return { market, url: search, sponsored: false };
}

export const MARKET_LABELS: Record<Market, Text> = {
  coupang: { ko: "쿠팡", en: "Coupang (Korea)", "zh-TW": "Coupang（韓國）" },
  amazon: { ko: "아마존 (미국)", en: "Amazon", "zh-TW": "Amazon（美國）" },
  shopee: { ko: "쇼피 (대만)", en: "Shopee (Taiwan)", "zh-TW": "蝦皮購物" },
};
/** Each program's own disclosure sentence, shown when the page holds one of its tracking links. */
export const DISCLOSURES: Record<Market, Text> = {
  coupang: {
    ko: "이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.",
    en: "This page is part of the Coupang Partners program, and LukeMap receives a commission on purchases made through its links.",
    "zh-TW": "本頁面為 Coupang Partners 推廣活動的一部分，透過連結購買時本站會獲得一定佣金。",
  },
  amazon: {
    ko: "아마존 어소시에이트로서 루크맵은 조건을 충족하는 구매에 대해 수수료를 받습니다. (As an Amazon Associate I earn from qualifying purchases.)",
    en: "As an Amazon Associate I earn from qualifying purchases.",
    "zh-TW": "身為 Amazon 聯盟會員，本站會從符合資格的購買中獲得收益。（As an Amazon Associate I earn from qualifying purchases.）",
  },
  shopee: {
    ko: "이 페이지는 쇼피 제휴 프로그램에 참여하고 있어, 링크를 통해 구매하시면 루크맵이 수수료를 받습니다.",
    en: "This page is part of the Shopee affiliate program, and LukeMap receives a commission on purchases made through its links.",
    "zh-TW": "本頁面參與蝦皮分潤計畫，透過連結購買時本站會獲得分潤。",
  },
};
export const SEASON_LABELS: Record<Season, { title: Text; summary: Text }> = {
  "new-year": {
    title: { ko: "신년·새 학기 준비", en: "New year", "zh-TW": "新年" },
    summary: { ko: "신년 예배와 성경 읽기 결심, 교회 학교 새 반을 시작할 때.", en: "New Year services, Bible reading plans and new Sunday school classes.", "zh-TW": "新年禮拜、讀經計畫，以及主日學新班級開始的時候。" },
  },
  "lent-easter": {
    title: { ko: "사순절·부활절", en: "Lent and Easter", "zh-TW": "大齋期與復活節" },
    summary: { ko: "재의 수요일부터 고난주간, 부활주일까지 묵상과 부활절 행사.", en: "From Ash Wednesday through Holy Week to Easter Sunday.", "zh-TW": "從聖灰星期三、受難週到復活節主日的默想與活動。" },
  },
  family: {
    title: { ko: "가정의 달·어린이주일", en: "Family month and Mother's Day", "zh-TW": "家庭月與母親節" },
    summary: { ko: "어린이주일과 어버이주일, 가정 예배를 준비할 때.", en: "Children's Sunday, Mother's Day and family worship.", "zh-TW": "兒童主日、母親節與家庭禮拜。" },
  },
  summer: {
    title: { ko: "여름성경학교·수련회", en: "Vacation Bible School and summer camp", "zh-TW": "暑期聖經學校與夏令營" },
    summary: { ko: "여름성경학교, 수련회, 단기선교를 떠나기 전에.", en: "Before VBS, youth camps and short-term mission trips.", "zh-TW": "暑期聖經學校、夏令營與短宣出發之前。" },
  },
  autumn: {
    title: { ko: "가을 학기·종교개혁주일", en: "Autumn and Reformation Sunday", "zh-TW": "秋季與宗教改革主日" },
    summary: { ko: "가을 교회 학교 학기와 10월 종교개혁주일.", en: "The autumn Sunday school term and Reformation Sunday in October.", "zh-TW": "秋季主日學學期與十月的宗教改革主日。" },
  },
  thanksgiving: {
    title: { ko: "추수감사절", en: "Thanksgiving", "zh-TW": "感恩節" },
    summary: { ko: "추수감사주일 장식과 감사 나눔.", en: "Thanksgiving decorations and gratitude crafts.", "zh-TW": "感恩節佈置與感恩分享。" },
  },
  "advent-christmas": {
    title: { ko: "대림절·성탄절", en: "Advent and Christmas", "zh-TW": "將臨期與聖誕節" },
    summary: { ko: "대림절 초를 켜고 성탄 예배와 성탄 선물을 준비할 때.", en: "Advent candles, Christmas services and gifts.", "zh-TW": "點將臨期蠟燭，準備聖誕禮拜與禮物。" },
  },
};
/** The page's own copy, kept here with the rest of the section's text. */
export const PICK_COPY = {
  title: { ko: "교회 시즌별 추천템", en: "Church season picks", "zh-TW": "教會節期推薦好物" },
  intro: {
    ko: "교회력 시즌마다 교회와 교회 학교에서 쓰기 좋은 물건을 골랐어요. 지금 시즌이 맨 위에 있어요.",
    en: "Things churches and Sunday schools use in each season of the church year. The current season comes first.",
    "zh-TW": "依教會年曆的各個節期，挑選教會與主日學好用的物品。目前的節期排在最上面。",
  },
  now: { ko: "지금 시즌", en: "Now", "zh-TW": "目前節期" },
  shop: { ko: "쇼핑몰", en: "Shop", "zh-TW": "購物網站" },
  view: { ko: "{shop}에서 보기", en: "See on {shop}", "zh-TW": "在{shop}查看" },
  also: { ko: "다른 쇼핑몰", en: "Other shops", "zh-TW": "其他購物網站" },
  prices: { ko: "가격과 재고는 쇼핑몰에서 확인해 주세요.", en: "Check prices and stock on the shop's site.", "zh-TW": "價格與庫存請以購物網站為準。" },
  home: { ko: "교회 홈", en: "Church home", "zh-TW": "教會首頁" },
} as const satisfies Record<string, Text>;
export function rangeLabel(range: SeasonRange, locale: Locale) {
  const format = new Intl.DateTimeFormat(locale, { month: "long", day: "numeric", timeZone: "UTC" });
  return `${format.format(range.start)} – ${format.format(range.end)}`;
}
