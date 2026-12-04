import { countryByPath } from "./countries";
// "/dart" is the map dart game (.omc/plans/map-dart.md).
export function analyticsPath(path: string) { return path === "/" || path === "/dart" || countryByPath(path) ? path : path.startsWith("/regions/") ? "/regions" : null; }
export function isLocalHost(host: string) { return /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host); }
