import "server-only";
import { publicClient } from "./event-repository";
import { individualDates, todayInCountry } from "./events";
import { resolveSchedule, type ListingDate, type Schedule, type ScheduleState } from "./guide-schedule";
import { guideCountry, guideDateLabel, type Copy, type Guide, type GuideSection } from "./reading-guides";
import type { Locale } from "./i18n";

const badges: Record<ScheduleState, Copy> = {
  live: { ko: "진행 중", en: "On now", "zh-TW": "進行中" },
  ended: { ko: "종료", en: "Ended", "zh-TW": "已結束" },
  cancelled: { ko: "취소", en: "Cancelled", "zh-TW": "已取消" },
  postponed: { ko: "연기", en: "Postponed", "zh-TW": "已延期" },
  updated: { ko: "일정 변경", en: "Dates changed", "zh-TW": "日期已變更" },
  announced: { ko: "날짜 발표", en: "Dates announced", "zh-TW": "日期已公布" },
  unavailable: { ko: "일정 재확인 필요", en: "Check with organiser", "zh-TW": "請向主辦方確認" },
};

export function scheduleLabel(section: GuideSection, locale: Locale, schedule?: Schedule) {
  if (!schedule) return guideDateLabel(section, locale);
  const state = schedule.state;
  if (state === "cancelled" || state === "postponed" || state === "unavailable") return badges[state][locale];
  const label = schedule.replacement ?? guideDateLabel({ ...section, pending: schedule.pending }, locale);
  return state ? badges[state][locale] + " · " + label : label;
}

export async function festivalSchedules(guides: Guide[]) {
  const entries = guides.filter(g => g.path.startsWith("/festivals/"));
  const ids = [...new Set(entries.flatMap(g => g.sections.flatMap(s => s.event ? [s.event] : [])))];
  const rows = new Map<string, ListingDate>();
  if (ids.length) {
    // One public read for all linked sections, never a query per card.
    try {
      const { data, error } = await publicClient().from("events")
        .select("id,country_code,event_status,start_date,end_date,date_approximate")
        .eq("publication_status", "published").in("id", ids).abortSignal(AbortSignal.timeout(3500));
      if (!error && data) for (const row of data) {
        rows.set(row.id, { ...row, days: individualDates({ id: row.id, startDate: row.start_date,
          endDate: row.end_date, dateApproximate: row.date_approximate }) });
      }
      if (error) console.warn("Festival guide calendar lookup failed");
    } catch {
      console.warn("Festival guide calendar unavailable");
    }
  }
  const result = new Map<GuideSection, Schedule>();
  for (const guide of entries) for (const section of guide.sections) {
    const country = guideCountry(guide, section);
    if (!country) continue;
    result.set(section, resolveSchedule({ when: section.when, pending: section.pending, country,
      year: /-(\d{4})$/.exec(guide.path)?.[1] ?? "", today: todayInCountry(country),
      linked: !!section.event, listing: section.event ? rows.get(section.event) : undefined }));
  }
  return result;
}
