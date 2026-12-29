import type { RichDocument } from "./rich-text";
import type { Locale } from "./i18n";
import { countries, type CountryCode } from "./countries";
import type { EventCategory } from "./event-categories";

export type FestivalEvent = {
  countryCode?: CountryCode;
  id: string;
  slug: string;
  title: string;
  description: string;
  descriptionContent?: RichDocument | null;
  region: string;
  regionCode: string;
  /** 시·군·구 from the address (Korea), for district pages. */
  district?: string;
  venue: string;
  address: string;
  latitude: number;
  longitude: number;
  poster: string;
  startDate: string | null;
  endDate: string | null;
  officialUrl: string;
  isSample: boolean;
  sourceName?: string | null;
  sourceUrl?: string | null;
  sourceProvider?: string | null;
  sourceReferenceDate?: string | null;
  sourceImageLicense?: string | null;
  sourceImageCredit?: string | null;
  /** Who runs it and what it costs, as the importing feed gives them (TourAPI 주최·이용요금 and the like); user events have neither. */
  organizer?: string | null;
  priceInfo?: string | null;
  category?: EventCategory;
  tags?: string[];
  eventStatus?: string;
  /** One of the country's major recurring festivals: its id in data/major-festivals (.omc/plans/major-festivals.md). */
  majorFestival?: string | null;
  /** Next dates not announced yet: startDate..endDate are the festival's usual months. */
  dateApproximate?: boolean;
  /** Public ♥ and visible comment counts (event_reaction_counts); absent = 0. */
  hearts?: number;
  comments?: number;
};
// Reuse the formatter, never the date. Long-lived workers must cross local midnight.
const dateFormatters = new Map<CountryCode, Intl.DateTimeFormat>();
export function todayInCountry(country: CountryCode = "kr") {
  let formatter = dateFormatters.get(country);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: countries[country].timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    dateFormatters.set(country, formatter);
  }
  return formatter.format(new Date());
}
export function todayInSeoul() { return todayInCountry("kr"); }
export function eventPath(event: Pick<FestivalEvent, "id" | "countryCode">, locale?: Locale) {
  return `${countries[event.countryCode || "kr"].path}?event=${encodeURIComponent(event.id)}` + (locale ? "&lang=" + locale : "");
}
export function decodeRouteSegment(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
export function isEventId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}
export type EventBadge = { label: string; values?: Record<string, number>; tone: "live" | "closing" | "upcoming" | "ended" | "inactive" };
const dayDiff = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
// Progress badge for list rows. `today` is the event country's local date.
// The tourism feed stores the outer dates of two separate releases as one range.
// https://www.tad.gov.tw/m1.aspx?lid=081958&sNo=0001019
export const pingxi2027 = { id: "16e39386-4728-4232-a890-d3bc0c2370c8", days: ["2027-02-20", "2027-02-27"] };
type DisplayDates = Pick<FestivalEvent, "startDate" | "endDate" | "dateApproximate"> & { id?: string };
export function individualDates(event: DisplayDates) {
  const { id, days } = pingxi2027;
  return event.id === id && !event.dateApproximate && event.startDate === days[0] && event.endDate === days[1] ? days : null;
}
export function eventBadge(event: DisplayDates & Pick<FestivalEvent, "eventStatus">, today: string): EventBadge | null {
  if (event.eventStatus === "cancelled") return { label: "취소됨", tone: "inactive" };
  if (event.eventStatus === "postponed") return { label: "연기됨", tone: "inactive" };
  if (!event.startDate) return null;
  const last = event.endDate || event.startDate;
  if (last < today) return { label: "종료", tone: "ended" };
  // Only the usual months are known: no countdown or "on now" until dates are announced.
  if (event.dateApproximate) return { label: "날짜 발표 전", tone: "upcoming" };
  const next = individualDates(event)?.find(day => day >= today);
  if (next && next > today) {
    const days = dayDiff(today, next);
    return days <= 14 ? { label: "D-{days}", values: { days }, tone: "upcoming" } : { label: "예정", tone: "upcoming" };
  }
  if (event.startDate <= today) {
    if (last === today) return { label: "오늘 종료", tone: "closing" };
    return dayDiff(today, last) <= 3 ? { label: "종료 임박", tone: "closing" } : { label: "진행 중", tone: "live" };
  }
  const days = dayDiff(today, event.startDate);
  return days <= 14 ? { label: "D-{days}", values: { days }, tone: "upcoming" } : { label: "예정", tone: "upcoming" };
}
export function eventDate(event: DisplayDates) {
  if (!event.startDate) return "일정 미정";
  if (event.dateApproximate) {
    // Usual months only ("2027.07", "2027.12 — 2028.01"); the badge says the dates are not announced.
    const month = (date: string) => date.slice(0, 7).replace("-", ".");
    const [from, to] = [month(event.startDate), month(event.endDate || event.startDate)];
    return from === to ? from : `${from} — ${to}`;
  }
  const format = (date: string) => date.replaceAll("-", ".");
  const days = individualDates(event);
  if (days) return days.map(format).join(" · ");
  return `${format(event.startDate)}${event.endDate && event.endDate !== event.startDate ? ` — ${format(event.endDate)}` : ""}`;
}
