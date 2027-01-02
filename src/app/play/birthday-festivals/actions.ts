"use server";
import { todayInCountry } from "@/lib/events";
import { isCountryCode } from "@/lib/countries";
import { isLocale } from "@/lib/i18n";
import { nextOccurrence, upcomingWeekend } from "@/lib/play-festivals";
import { playFestivalPool, type PlayFestivalCard } from "@/lib/play-festivals-data";

type Input = { mode: "birthday"; month: number; day: number; country: string; locale: string }
  | { mode: "weekend"; country: string; locale: string };
export type FestivalLookup = { status: "ok"; from: string; to: string; items: PlayFestivalCard[] }
  | { status: "invalid" | "error" };

export async function findPlayFestivals(input: Input): Promise<FestivalLookup> {
  if (!input || typeof input !== "object" || !isLocale(input.locale)
    || (input.country !== "" && !isCountryCode(input.country))) return { status: "invalid" };
  const country = input.country === "" ? "" : isCountryCode(input.country) ? input.country : "";
  const today = todayInCountry(country || "kr");
  let range: { from: string; to: string } | null = null;
  if (input.mode === "birthday") {
    const date = nextOccurrence(input.month, input.day, today);
    range = date ? { from: date, to: date } : null;
  } else if (input.mode === "weekend" && country) range = upcomingWeekend(today);
  if (!range) return { status: "invalid" };
  try {
    const items = await playFestivalPool(range.from, range.to, country, input.locale);
    return { status: "ok", ...range, items };
  } catch { return { status: "error" }; }
}
