// LukeMap Church (.omc/plans/christian-map.md): Protestant churches by country, from
// OpenStreetMap (scripts/import-osm-churches.mjs) and approved member requests.
import { z } from "zod";
import type { CountryCode } from "./countries";
import type { Locale } from "./i18n";

export const CHURCH_COUNTRIES = ["kr", "tw", "fr"] as const satisfies readonly CountryCode[];
export type ChurchCountry = (typeof CHURCH_COUNTRIES)[number];
/** Countries whose churches show only as dots on the /church globe (no church map, no requests): scripts/church-osm-lib.mjs. */
export const CHURCH_DOT_COUNTRIES = ["jp", "ph", "nl", "ch"] as const;
export type ChurchDotCountry = (typeof CHURCH_DOT_COUNTRIES)[number];
export function hasChurchDots(iso: string): iso is ChurchDotCountry { return (CHURCH_DOT_COUNTRIES as readonly string[]).includes(iso); }
/**
 * What the festival map of a country can show of its churches:
 * "full" = dots with names (a church map country), "dots" = positions only, null = none.
 */
export function churchLayerKind(code: string): "full" | "dots" | null {
  return (CHURCH_COUNTRIES as readonly string[]).includes(code) ? "full" : hasChurchDots(code) ? "dots" : null;
}
/** Churches listed under a festival: this many, within this radius. */
export const NEARBY_CHURCH_LIMIT = 3;
export const NEARBY_CHURCH_KM = 10;
/** One church near a spot, as /api/churches?near= serves it. */
export type NearbyChurch = { id: string; name: string; denomination: Denomination | null; address: string | null; latitude: number; longitude: number; km: number };
/** The nearest churches to a spot, nearest first, within maxKm. */
export function nearestChurches<T extends { latitude: number; longitude: number }>(churches: readonly T[], spot: { latitude: number; longitude: number }, limit = NEARBY_CHURCH_LIMIT, maxKm = NEARBY_CHURCH_KM): (T & { km: number })[] {
  const out: (T & { km: number })[] = [];
  for (const church of churches) {
    // Cheap box check first: a degree of latitude is about 111 km.
    if (Math.abs(church.latitude - spot.latitude) > maxKm / 100) continue;
    const km = kmBetween(spot, church);
    if (km <= maxKm) out.push({ ...church, km });
  }
  return out.sort((a, b) => a.km - b.km).slice(0, limit);
}
export const CHURCH_HOME = "/church";
export const CHURCH_PATHS = { kr: "/church/korea", tw: "/church/taiwan", fr: "/church/france" } as const satisfies Record<ChurchCountry, string>;
const SLUGS: Record<string, ChurchCountry> = { korea: "kr", taiwan: "tw", france: "fr" };
export function churchCountryBySlug(slug: string): ChurchCountry | null { return Object.hasOwn(SLUGS, slug) ? SLUGS[slug] : null; }
export function isChurchPath(path: string) { return path === CHURCH_HOME || path.startsWith(`${CHURCH_HOME}/`); }

/** The section's name in the wordmark and titles. */
export function churchBrand(locale: Locale) { return locale === "ko" ? "루크맵 처치" : locale === "zh-TW" ? "路克地圖 教會" : "LukeMap Church"; }

export const DENOMINATIONS = ["presbyterian", "methodist", "baptist", "holiness", "pentecostal", "anglican", "lutheran", "reformed", "evangelical", "other"] as const;
export type Denomination = (typeof DENOMINATIONS)[number];
/** Translation keys. */
export const DENOMINATION_LABELS: Record<Denomination, string> = {
  presbyterian: "장로교", methodist: "감리교", baptist: "침례교", holiness: "성결교", pentecostal: "순복음·오순절",
  anglican: "성공회", lutheran: "루터교", reformed: "개혁교회", evangelical: "복음주의", other: "기타 교단",
};
export function isDenomination(value: unknown): value is Denomination { return typeof value === "string" && (DENOMINATIONS as readonly string[]).includes(value); }

export const REQUESTER_ROLES = ["pastor", "staff", "member", "other"] as const;
export const ROLE_LABELS: Record<(typeof REQUESTER_ROLES)[number], string> = { pastor: "담임목사·교역자", staff: "교회 직원", member: "교인", other: "기타" };

export type Church = {
  id: string; name: string; denomination: Denomination | null; latitude: number; longitude: number;
  address: string | null; region: string | null; website: string | null; phone: string | null; serviceTimes: string | null;
};
/** On the wire (/api/churches): one array per church, in Church's key order. */
export type ChurchRow = [string, string, Denomination | null, number, number, string | null, string | null, string | null, string | null, string | null];
export function churchFromRow(row: ChurchRow): Church {
  const [id, name, denomination, latitude, longitude, address, region, website, phone, serviceTimes] = row;
  return { id, name, denomination, latitude, longitude, address, region, website, phone, serviceTimes };
}

const optionalText = (max: number) => z.string().trim().max(max).optional().transform((value) => value || null);
/** A 등록 or 수정 요청 from the form (checked again by the database). */
export const churchRequestSchema = z.object({
  kind: z.enum(["new", "edit"]),
  churchId: z.uuid().optional().nullable(),
  country: z.enum(CHURCH_COUNTRIES),
  name: z.string().trim().min(1).max(120),
  denomination: z.enum(DENOMINATIONS).optional().nullable(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  // Required for a new church; an edit may leave it empty (many imported churches have none).
  address: z.string().trim().max(300),
  region: optionalText(60),
  website: z.string().trim().max(500).optional().transform((value) => value || null)
    .refine((value) => !value || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(value), { message: "website" }),
  phone: optionalText(40),
  serviceTimes: optionalText(500),
  role: z.enum(REQUESTER_ROLES),
  note: optionalText(500),
}).refine((value) => value.kind === "new" || !!value.churchId, { message: "churchId" })
  .refine((value) => value.kind === "edit" || !!value.address, { message: "address", path: ["address"] });
export type ChurchRequestInput = z.input<typeof churchRequestSchema>;

/**
 * Is a requested spot plausible for the country? Inside its map bounds, or (France's overseas
 * churches come from the import) within 30 km of the church being corrected.
 */
export function churchSpotFits(bounds: readonly [number, number, number, number], spot: { latitude: number; longitude: number }, original?: { latitude: number; longitude: number } | null) {
  const [west, south, east, north] = bounds;
  if (spot.longitude >= west && spot.longitude <= east && spot.latitude >= south && spot.latitude <= north) return true;
  return !!original && kmBetween(original, spot) <= 30;
}

/** Straight-line km between two points (good enough for "가까운 순"). */
export function kmBetween(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const x = (b.longitude - a.longitude) * Math.cos(((a.latitude + b.latitude) / 2) * Math.PI / 180) * 111.32;
  const y = (b.latitude - a.latitude) * 111.32;
  return Math.hypot(x, y);
}
