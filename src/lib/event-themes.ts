// Themes: ready-made filters such as "with kids" (?theme=kids). A theme matches
// an event that carries any of its tags or has any of its words in the title.
// Korean listings only carry genre tags (concert, theater, …), so the words do
// most of the work there; the Paris listings are tagged in more detail.
//
// To add or tune a theme, edit this table (and add the label to
// src/lib/i18n/messages.ts). Words must be plain text: no , . ( ) * % _ : " ' { }.
import type { EventTag } from "./event-tags";

export const EVENT_THEMES = {
  kids: {
    label: "아이랑", icon: "👶",
    tags: ["kids", "circus"],
    words: ["어린이", "가족", "키즈", "아동", "유아", "인형극", "동화", "enfant", "famille", "jeune public", "親子", "兒童"],
  },
  date: {
    label: "데이트", icon: "💑",
    tags: ["musical", "night", "photo", "painting"],
    words: ["재즈", "야경", "불빛", "빛축제", "크리스마스", "로맨틱", "jazz", "nocturne", "noël"],
  },
  tradition: {
    label: "전통·역사", icon: "🏯",
    tags: ["gugak", "history"],
    words: ["국악", "전통", "판소리", "한복", "궁중", "patrimoine", "傳統"],
  },
  night: {
    label: "밤 나들이", icon: "🌙",
    tags: ["night"],
    words: ["야경", "야간", "빛축제", "불빛", "불꽃", "별빛", "달빛", "등불", "일루미네이션", "루미나", "미디어파사드", "nocturne", "nuit", "燈會", "燈節", "光節", "夜間", "夜市"],
  },
  // Season themes: the desktop bar offers each only between its "MM-DD" days (local date,
  // every year; a window may wrap the new year). Their filter and URL work all year.
  // Words are matched inside titles, so avoid ones hiding in other words (국화 in 한국화,
  // 유채 in 유채화, 일출 in 성산일출봉, noel in names).
  christmas: {
    label: "크리스마스", icon: "🎄", season: ["11-20", "12-25"], tags: [],
    words: ["크리스마스", "성탄", "산타", "캐롤", "캐럴", "christmas", "noël", "聖誕", "耶誕"],
  },
  yearend: {
    label: "연말·새해", icon: "🎆", season: ["12-01", "01-03"], tags: [],
    words: ["송년", "제야", "해돋이", "해맞이", "일출제", "일출축제", "카운트다운", "타종", "신년", "réveillon", "nouvel an", "saint-sylvestre", "跨年", "元旦", "曙光"],
  },
  winter: {
    label: "겨울 축제", icon: "❄️", season: ["01-04", "02-29"], tags: [],
    words: ["눈꽃", "눈썰매", "얼음축제", "빙어", "송어", "산천어", "스케이트장", "patinoire", "冬季"],
  },
  spring: {
    label: "봄꽃", icon: "🌸", season: ["03-10", "04-30"], tags: [],
    words: ["벚꽃", "봄꽃", "매화", "유채꽃", "튤립", "진달래", "철쭉", "cerisier", "櫻花", "油菜花"],
  },
  summer: {
    label: "여름 축제", icon: "🎇", season: ["07-01", "08-31"], tags: [],
    words: ["불꽃", "물놀이", "해수욕", "머드", "artifice", "煙火"],
  },
  autumn: {
    label: "단풍·가을꽃", icon: "🍁", season: ["09-20", "11-19"], tags: [],
    words: ["단풍", "억새", "국화축제", "국화전시", "코스모스", "菊花", "楓"],
  },
} as const satisfies Record<string, ThemeDefinition>;
type ThemeDefinition = { label: string; tags: readonly EventTag[]; words: readonly string[]; icon?: string; season?: readonly [string, string] };
export type EventTheme = keyof typeof EVENT_THEMES;
export const THEME_KEYS = Object.keys(EVENT_THEMES) as EventTheme[];
const definition = (theme: EventTheme): ThemeDefinition => EVENT_THEMES[theme];
/** Themes offered all year (the list chips); season themes are offered only in their window. */
export const YEAR_ROUND_THEMES = THEME_KEYS.filter((theme) => !definition(theme).season);
export const isSeasonTheme = (theme: EventTheme) => Boolean(definition(theme).season);
export const themeIcon = (theme: EventTheme) => definition(theme).icon || "";

/** Season themes whose window contains `day` (YYYY-MM-DD, the country's local date). */
export function seasonThemesOn(day: string): EventTheme[] {
  const monthDay = day.slice(5, 10);
  return THEME_KEYS.filter((theme) => {
    const season = definition(theme).season;
    if (!season) return false;
    const [from, to] = season;
    return from <= to ? monthDay >= from && monthDay <= to : monthDay >= from || monthDay <= to;
  });
}

export function isEventTheme(value: unknown): value is EventTheme {
  return typeof value === "string" && Object.hasOwn(EVENT_THEMES, value);
}

// Same characters src/lib/event-search.ts keeps out of PostgREST filters.
const UNSAFE = /[\\%_,()."'{}*:\u0000-\u001f\u007f]/;

const safeWords = (theme: EventTheme) => EVENT_THEMES[theme].words.filter((word) => word && !UNSAFE.test(word));

/** One PostgREST `or` value: any tag of the theme, or any of its words in the title. */
export function themeClause(theme: EventTheme): string {
  return [
    ...EVENT_THEMES[theme].tags.map((tag) => `tags.cs.{${tag}}`),
    ...safeWords(theme).map((word) => `title.ilike.*${word}*`),
  ].join(",");
}

/** The same match as themeClause, as the p_themes argument of the theme_counts database function. */
export function themeCountsArgument(themes: readonly EventTheme[]) {
  return themes.map((key) => ({ key, tags: [...EVENT_THEMES[key].tags], words: safeWords(key) }));
}
