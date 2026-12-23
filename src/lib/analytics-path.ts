import { countryByPath } from "./countries";

// Only suppress telemetry. Do not alter page access, indexing or link previews.
export function isAnalyticsCrawler(userAgent: string) {
  return /\b(?:meta-webindexer|meta-externalagent|seranking-backlinks)\b/i.test(userAgent);
}
// "/dart" is the map dart game (.omc/plans/map-dart.md). Every LukeMap Church page counts as one
// path, "/church"; every 루크 커뮤니티 page is "/community" (same test as isChurchPath in ./churches, kept here so this file stays light).
export function analyticsPath(path: string) {
  if (path === "/church" || path.startsWith("/church/")) return "/church";
  if (path === "/community" || path.startsWith("/community/")) return "/community";
  return path === "/" || path === "/dart" || countryByPath(path) ? path : path.startsWith("/regions/") ? "/regions" : null;
}
export function isLocalHost(host: string) { return /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host); }
