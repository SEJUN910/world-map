import { z } from "zod";
import { COUNTRY_CODES, COUNTRY_PATHS } from "./countries";
import { PLAY_PATHS, validPlaySignal } from "./analytics-path";

// What the browser may send. Every kind is a strict shape; the server adds the
// visitor country and device class itself and never trusts the client for them.
const base = {
  id: z.uuid(),
  path: z.enum(["/", ...COUNTRY_PATHS, "/regions", "/dart", "/church", "/community", "/festivals", ...PLAY_PATHS]), country: z.enum(COUNTRY_CODES).nullable(),
  locale: z.enum(["ko", "en", "zh-TW"]), referrer: z.string().max(253).regex(/^$|^[a-zA-Z0-9.-]+$/),
};
export const FILTER_KEYS = ["when", "category", "tag", "theme", "sort", "view", "play"] as const;
export type FilterKey = typeof FILTER_KEYS[number];
export const LINK_TYPES = ["official", "directions", "calendar_google", "calendar_ics", "source"] as const;
export type LinkType = typeof LINK_TYPES[number];
export const analyticsInput = z.discriminatedUnion("kind", [
  z.object({ ...base, kind: z.literal("page_view"), eventId: z.null() }).strict(),
  z.object({ ...base, kind: z.literal("event_view"), eventId: z.uuid(), via: z.enum(["suggestion", "now", "popular", "swipe", "dart"]).optional() }).strict(),
  // The raw query is normalized (and possibly dropped) on the server.
  z.object({ ...base, kind: z.literal("search"), eventId: z.null(), query: z.string().min(1).max(100), resultCount: z.number().int().min(0).max(1_000_000) }).strict(),
  z.object({ ...base, kind: z.literal("filter"), eventId: z.null(), filterKey: z.enum(FILTER_KEYS), filterValue: z.string().regex(/^[a-z0-9_-]{1,40}$/) }).strict(),
  z.object({ ...base, kind: z.literal("outbound"), eventId: z.uuid(), linkType: z.enum(LINK_TYPES), linkService: z.string().regex(/^[a-z0-9_-]{1,20}$/).nullable() }).strict(),
]).superRefine((value, ctx) => {
  if (value.kind === "filter" && value.filterKey === "play" && !validPlaySignal(value.path, value.filterValue)) {
    ctx.addIssue({ code: "custom", message: "Invalid play signal" });
  }
});
export type AnalyticsInput = z.infer<typeof analyticsInput>;

// Search terms are stored only in a normalized, bounded form, and not at all
// when they look like personal data (emails, phone numbers, URLs, long digit runs).
export function normalizeSearchQuery(raw: string): string | null {
  const text = raw.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
  if (!text) return null;
  if (/\S+@\S+\.\S+/.test(text)) return null;
  if (/(https?:\/\/|www\.)/.test(text)) return null;
  if (/\d{6,}/.test(text)) return null;
  for (const match of text.match(/[+\d][\d\s().-]{7,}\d/g) ?? []) if ((match.match(/\d/g)?.length ?? 0) >= 9) return null;
  return Array.from(text).slice(0, 60).join("").trim() || null;
}

// Device class only; the user agent itself is never stored.
export function deviceFromUserAgent(ua: string | null): "mobile" | "tablet" | "desktop" | null {
  if (!ua) return null;
  if (/iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(ua)) return "tablet";
  if (/Mobi|iPhone|iPod|Android|Windows Phone|IEMobile|Opera Mini/i.test(ua)) return "mobile";
  return "desktop";
}

// Vercel's x-vercel-ip-country: an ISO 3166-1 alpha-2 code. Anything else
// (missing outside Vercel, "XX" for unknown) becomes null.
export function visitorCountryFromHeader(value: string | null): string | null {
  const code = value?.trim().toUpperCase() ?? "";
  return /^[A-Z]{2}$/.test(code) && code !== "XX" ? code : null;
}

// Raw-hit retention in days (ANALYTICS_RETENTION_DAYS); the daily rollup is kept.
export function analyticsRetentionDays(value: string | undefined): number {
  const days = Number(value);
  return Number.isInteger(days) && days >= 30 && days <= 365 ? days : 90;
}

export { analyticsPath, isLocalHost } from "./analytics-path";
