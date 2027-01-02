import "server-only";
import { unstable_cache } from "next/cache";
import { publicClient } from "./event-repository";
import { countries, isCountryCode, type CountryCode } from "./countries";
import { individualDates, eventDate, eventPath, todayInCountry } from "./events";
import { overlapsDates, safeEventLink } from "./play-festivals";
import type { Locale } from "./i18n";

export type PlayFestivalCard = {
  id: string;
  title: string;
  country: CountryCode;
  venue: string;
  dateLabel: string;
  href: string;
  source: string;
  official: boolean;
};
export const PLAY_FESTIVAL_POOL = 60;

/** A bounded, published, scheduled-only query. No attendee data or writes. */
async function readPlayFestivalPool(from: string, to: string, country: CountryCode | "", locale: Locale): Promise<PlayFestivalCard[]> {
  let query = publicClient().from("events")
    .select("id,title,country_code,region,venue,start_date,end_date,date_approximate,official_url,source_url")
    .eq("publication_status", "published").eq("event_status", "scheduled").eq("date_approximate", false)
    .lte("start_date",to).or(`end_date.gte.${from},and(end_date.is.null,start_date.gte.${from})`);
  if (country) query = query.eq("country_code",country);
  const { data, error } = await query.order("start_date").order("id").limit(PLAY_FESTIVAL_POOL).abortSignal(AbortSignal.timeout(4500));
  if (error) throw new Error("Festival lookup unavailable");
  return (data ?? []).flatMap(row => {
    if (!isCountryCode(row.country_code) || row.start_date == null || (row.end_date ?? row.start_date) < todayInCountry(row.country_code)) return [];
    const dates = { id: row.id, startDate: row.start_date, endDate: row.end_date, dateApproximate: row.date_approximate };
    const discrete = individualDates(dates);
    if (!overlapsDates(from, to, row.start_date, row.end_date, discrete)) return [];
    const official = safeEventLink(row.official_url);
    const source = official ?? safeEventLink(row.source_url);
    if (!source) return [];
    const code = row.country_code;
    return [{ id: row.id, title: row.title, country: code, venue: [row.region, row.venue].filter(Boolean).join(" · ") || countries[code].name,
      dateLabel: eventDate(dates), href: eventPath({ id: row.id, countryCode: code },locale), source, official: !!official }];
  });
}

// Cache public, bounded queries by their validated primitive arguments; no per-user state is retained.
export const playFestivalPool = unstable_cache(readPlayFestivalPool, ["play-festival-pool-v1"], { revalidate: 300 });
