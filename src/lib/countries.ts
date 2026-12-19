// The supported countries. Everything country-specific in the app (routes,
// analytics, validation, sitemap, SEO, globe) derives from this list; the
// database keeps matching check constraints (see supabase/migrations).
export const countries = {
  kr: { path: "/korea", name: "대한민국", english: "SOUTH KOREA", iso: "KR", currency: "KRW", timezone: "Asia/Seoul", center: [127.8, 36.2] as [number, number], zoom: 5.5, bounds: [124, 33, 132, 39], boundary: "/assets/korea.json" },
  tw: { path: "/taiwan", name: "대만", english: "TAIWAN", iso: "TW", currency: "TWD", timezone: "Asia/Taipei", center: [120.9, 23.7] as [number, number], zoom: 6.4, bounds: [118, 21.8, 123, 26.5], boundary: "/assets/taiwan.json" },
  // Events come from Paris, so the page opens on the city; bounds cover metropolitan France.
  fr: { path: "/france", name: "프랑스", english: "FRANCE", iso: "FR", currency: "EUR", timezone: "Europe/Paris", center: [2.3522, 48.8566] as [number, number], zoom: 11.5, bounds: [-5.5, 41.3, 9.8, 51.2], boundary: "/assets/france.json" },
  // Bounds take in the outlying islands (Po Toi, the Soko Islands); outline: Natural Earth 10m.
  hk: { path: "/hongkong", name: "홍콩", english: "HONG KONG", iso: "HK", currency: "HKD", timezone: "Asia/Hong_Kong", center: [114.16, 22.33] as [number, number], zoom: 10.2, bounds: [113.8, 22.1, 114.5, 22.6], boundary: "/assets/hongkong.json" },
  // Major festivals only for now (no keyless events feed); outline: Natural Earth 10m.
  th: { path: "/thailand", name: "태국", english: "THAILAND", iso: "TH", currency: "THB", timezone: "Asia/Bangkok", center: [100.9, 13.2] as [number, number], zoom: 4.8, bounds: [97.3, 5.6, 105.7, 20.5], boundary: "/assets/thailand.json" },
  // Major festivals only for now (no keyless events feed); outline: Natural Earth 10m, small islets dropped.
  // Bounds take in Batanes and Tawi-Tawi, so Sabah's northern tip also counts as the Philippines.
  ph: { path: "/philippines", name: "필리핀", english: "PHILIPPINES", iso: "PH", currency: "PHP", timezone: "Asia/Manila", center: [122.0, 12.3] as [number, number], zoom: 4.6, bounds: [116.9, 4.5, 126.7, 21.2], boundary: "/assets/philippines.json" },
  // Major festivals only for now (no nationwide open events feed); outline: Natural Earth 50m, the
  // lower 48 states only (bounds leave out Alaska and Hawaii). "Today" is Eastern time; each
  // festival keeps its own time zone in the database.
  us: { path: "/usa", name: "미국", english: "UNITED STATES", iso: "US", currency: "USD", timezone: "America/New_York", center: [-98.5, 39.5] as [number, number], zoom: 3.3, bounds: [-125, 24.4, -66.9, 49.5], boundary: "/assets/usa.json", timezones: ["America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles"] },
} as const;
export type CountryCode = keyof typeof countries;
export const COUNTRY_CODES = Object.keys(countries) as [CountryCode, ...CountryCode[]];
export type CountryPath = (typeof countries)[CountryCode]["path"];
export const COUNTRY_PATHS = COUNTRY_CODES.map((code) => countries[code].path) as [CountryPath, ...CountryPath[]];
export function isCountryCode(value: unknown): value is CountryCode { return typeof value === "string" && Object.hasOwn(countries, value); }
export function countryByPath(path: string): CountryCode | null { return COUNTRY_CODES.find((code) => countries[code].path === path) ?? null; }
export function pointInCountry(country: CountryCode, point: { latitude: number; longitude: number } | null | undefined) {
  if (!point || !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude)) return false;
  const [west, south, east, north] = countries[country].bounds;
  return point.longitude >= west && point.longitude <= east && point.latitude >= south && point.latitude <= north;
}
