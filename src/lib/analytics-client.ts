"use client";
import { analyticsPath, isAnalyticsCrawler } from "./analytics-path";
import { countryByPath } from "./countries";
import type { Locale } from "./i18n";
let lastPage = "";
let pending = Promise.resolve();
const viewedEvents = new Map<string, number>();
// Searches, filter values and links already sent from this tab (the server also keeps one row per session).
const sentOnce = new Set<string>();
let filtersSent = 0;
const MAX_FILTERS_PER_TAB = 50;

type Extra =
  | { kind: "page_view"; eventId: null }
  | { kind: "event_view"; eventId: string; via?: EventVia }
  | { kind: "search"; eventId: null; query: string; resultCount: number }
  | { kind: "filter"; eventId: null; filterKey: string; filterValue: string }
  | { kind: "outbound"; eventId: string; linkType: string; linkService: string | null };

function optedOut() {
  return navigator.doNotTrack === "1" || !!(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
}
// Shared by every kind: tracked public route, page country, locale and referrer host only.
function send(locale: Locale, path: string, extra: Extra) {
  let referrer = "";
  try { const url = new URL(document.referrer); if (url.host !== location.host) referrer = url.hostname; } catch { /* Direct visit */ }
  const body = JSON.stringify({ id: crypto.randomUUID(), ...extra, path, country: path === "/regions" ? "kr" : countryByPath(path), locale, referrer });
  pending = pending.then(() => fetch("/api/analytics", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true })).then(() => {}).catch(() => { /* Analytics must never block the UI. */ });
}
function trackedPath() {
  if (optedOut() || isAnalyticsCrawler(navigator.userAgent)) return null;
  const path = analyticsPath(location.pathname);
  return path && document.visibilityState === "visible" ? path : null;
}

/** Where an opened event was picked from: an empty result's picks, "good to go now" or "popular now". */
export type EventVia = "suggestion" | "now" | "popular" | "swipe" | "dart";
// via marks an event view opened from one of those strips.
export function sendAnalytics(kind: "page_view" | "event_view", locale: Locale, eventId: string | null = null, via?: EventVia) {
  const path = trackedPath();
  if (!path) return;
  if (kind === "page_view") {
    if (lastPage === location.pathname) return;
    lastPage = location.pathname;
    send(locale, path, { kind, eventId: null });
    return;
  }
  if (!eventId) return;
  const last = viewedEvents.get(eventId) || 0;
  if (Date.now() - last < 30 * 60_000) return;
  viewedEvents.set(eventId, Date.now());
  if (viewedEvents.size > 500) viewedEvents.delete(viewedEvents.keys().next().value!);
  send(locale, path, via ? { kind, eventId, via } : { kind, eventId });
}
export function leaveAnalyticsPage() { lastPage = ""; }

function once(key: string) {
  if (sentOnce.has(key)) return false;
  sentOnce.add(key);
  if (sentOnce.size > 1000) sentOnce.delete(sentOnce.values().next().value!);
  return true;
}
// A search result page: the query (normalized and possibly dropped by the server) and how many results it had.
export function sendSearch(locale: Locale, query: string, resultCount: number) {
  const path = trackedPath();
  const text = query.trim().slice(0, 100);
  if (!path || !text || !Number.isSafeInteger(resultCount) || resultCount < 0 || !once(`search|${location.pathname}|${text}|${resultCount}`)) return;
  send(locale, path, { kind: "search", eventId: null, query: text, resultCount });
}
// One applied (non-default) filter, sort or view value.
export function sendFilter(locale: Locale, filterKey: string, filterValue: string) {
  const path = trackedPath();
  if (!path || filtersSent >= MAX_FILTERS_PER_TAB || !/^[a-z0-9_-]{1,40}$/.test(filterValue) || !once(`filter|${location.pathname}|${filterKey}|${filterValue}`)) return;
  filtersSent++;
  send(locale, path, { kind: "filter", eventId: null, filterKey, filterValue });
}
// A click that leaves for the official site, directions, a calendar or the data source.
// Never prevents the click itself.
export function sendOutbound(locale: Locale, eventId: string, linkType: "official" | "directions" | "calendar_google" | "calendar_ics" | "source", linkService: string | null = null) {
  const path = trackedPath();
  if (!path || !once(`outbound|${eventId}|${linkType}|${linkService ?? ""}`)) return;
  send(locale, path, { kind: "outbound", eventId, linkType, linkService });
}
