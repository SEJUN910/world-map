import { countryByPath } from "./countries";

// Only suppress telemetry. Do not alter page access, indexing or link previews.
export function isAnalyticsCrawler(userAgent: string) {
  return /\b(?:meta-webindexer|meta-externalagent|seranking-backlinks)\b/i.test(userAgent);
}
// "/dart" is the map dart game (.omc/plans/map-dart.md). Every LukeMap Church page counts as one
// path, "/church"; every 루크 커뮤니티 page is "/community" (same test as isChurchPath in ./churches, kept here so this file stays light).
export const PLAY_PATHS = ["/play", "/play/birthday-festivals", "/play/weekend-pick", "/play/country-quiz", "/play/bible-quiz", "/play/today-in-history", "/play/trip-finder"] as const;
export const PLAY_ACTIONS = ["start", "share", "festival", "church", "map-game", "complete", "directions"] as const;
// Only allow fixed action names and game slugs. Never include dates, answers, scores, hrefs or query values.
export function playSignal(path: string, action: string | null, target: string): string | null {
  const match = PLAY_PATHS.find(candidate => candidate === path);
  if (!match || match === "/play") return null;
  const slug = match.slice("/play/".length);
  if (action === "start" || action === "share" || (slug === "trip-finder" && action === "directions")) return slug + "-" + action;
  if (target === "/church" || target.startsWith("/church/")) return slug + "-church";
  if (target === "/festivals" || target.startsWith("/festivals/") || countryByPath(target) || target.startsWith("/regions/")) return slug + "-festival";
  if (target === "/dart") return slug + "-map-game";
  return null;
}
export function validPlaySignal(path: string, value: string) {
  return PLAY_PATHS.some(candidate => candidate === path && candidate !== "/play" && PLAY_ACTIONS.some(action => (action !== "complete" && action !== "directions" || candidate === "/play/trip-finder") && value === candidate.slice("/play/".length) + "-" + action));
}
export function analyticsPath(path: string) {
  if (PLAY_PATHS.some(candidate => candidate === path)) return path as (typeof PLAY_PATHS)[number];
  if (path === "/festivals" || path.startsWith("/festivals/")) return "/festivals";
  if (path === "/church" || path.startsWith("/church/")) return "/church";
  if (path === "/community" || path.startsWith("/community/")) return "/community";
  return path === "/" || path === "/dart" || countryByPath(path) ? path : path.startsWith("/regions/") ? "/regions" : null;
}
export function isLocalHost(host: string) { return /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host); }
