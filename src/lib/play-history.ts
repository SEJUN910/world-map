import { historyEvents } from "./play-history-data";
import type { Locale } from "./i18n";

export { historyEvents };
export type HistoryEvent = (typeof historyEvents)[number];

export function validHistoryDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
export function shiftHistoryDate(value: string, delta: -1 | 1): string {
  if (!validHistoryDate(value)) return value;
  const d = new Date(value + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + delta);
  const next = d.toISOString().slice(0, 10);
  return validHistoryDate(next) ? next : value;
}
export function historyToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  return ["year", "month", "day"].map(type => parts.find(p => p.type === type)?.value).join("-");
}
export function historyOnDate(date: string, events: readonly HistoryEvent[] = historyEvents) {
  if (!validHistoryDate(date)) return { exact: [], nearby: [] };
  const md = date.slice(5);
  const exact = events.filter(e => e.date.slice(5) === md).sort((a,b) => a.date.localeCompare(b.date));
  const nearby = events.filter(e => e.date.slice(5,7) === date.slice(5,7) && e.date.slice(5) !== md)
    .sort((a,b) => Math.abs(Number(a.date.slice(8)) - Number(date.slice(8))) - Math.abs(Number(b.date.slice(8)) - Number(date.slice(8))) || a.date.localeCompare(b.date));
  return { exact, nearby };
}
export function historyDateLabel(date: string, locale: Locale, includeYear = false) {
  return new Intl.DateTimeFormat(locale, { month: "long", day: "numeric", ...(includeYear ? { year: "numeric" } : {}), timeZone: "UTC" }).format(new Date(date+"T00:00:00Z"));
}
export function historyDateFromHash(hash: string) {
  const value = hash.startsWith("#date=") ? hash.slice(6) : "";
  return validHistoryDate(value) ? value : null;
}
