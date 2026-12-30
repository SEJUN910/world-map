import { guideDates, type DateRange } from "./guide-search";

export type ListingDate = {
  id: string; country_code: string; event_status: string;
  start_date: string | null; end_date: string | null; date_approximate: boolean;
  days?: string[] | null;
};
export type ScheduleState = "live" | "ended" | "cancelled" | "postponed" | "unavailable" | "updated" | "announced";
type ScheduleInput = {
  when: unknown; pending?: boolean; linked: boolean; country: string;
  year: string; today: string; listing?: ListingDate;
};
export type Schedule = {
  dates: DateRange[]; state?: ScheduleState; replacement?: string;
  pending?: boolean; hideLink?: boolean; inProgress?: boolean;
};

function format(ranges: DateRange[]) {
  return ranges.map(([from, to]) => (from === to ? from : from + "–" + to).replaceAll("-", ".")).join(" · ");
}

export function resolveSchedule({ when, pending, linked, country, year, today, listing }: ScheduleInput): Schedule {
  const original = pending ? [] : guideDates(when);
  let dates = original;
  let replacement: string | undefined;
  let state: ScheduleState | undefined;
  if (linked) {
    const unavailable: Schedule = { dates: [], state: "unavailable", hideLink: true };
    if (!listing || listing.country_code !== country) return unavailable;
    const { event_status: status, start_date: start, end_date: end, date_approximate: estimated } = listing;
    // Some recurring listings retain an ID across editions. Don't copy next
    // year's dates into this year's guide, even when the name is unchanged.
    if (year && start && start.slice(0, 4) !== year && (end ?? start).slice(0, 4) !== year) return unavailable;
    if (status === "cancelled" || status === "postponed") return { dates: [], state: status };
    if (status !== "scheduled" || typeof estimated !== "boolean") return unavailable;
    if (estimated || !start) return { dates: [], pending: true };
    const candidate = listing.days?.length ? listing.days.map(d => [d, d] as DateRange) : [[start, end ?? start] as DateRange];
    if (candidate.some(pair => pair.some(d => !/^\d{4}-\d\d-\d\d$/.test(d)))) return unavailable;
    const display = format(candidate);
    dates = guideDates(display);
    if (!dates.length || (original.length > 1 && dates.length === 1 && start !== (end ?? start))) return unavailable;
    if (display !== format(original)) {
      // Keep editorial performance times only while the calendar still agrees.
      replacement = display;
      state = original.length ? "updated" : "announced";
    }
  }
  const inProgress = dates.some(([start, end]) => start <= today && today <= end);
  if (dates.length && dates.every(([, end]) => end < today)) state = "ended";
  else if (!state && inProgress) state = "live";
  return { dates, state, replacement, inProgress, pending: pending && !dates.length };
}
