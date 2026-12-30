"use client";
import { decodeMarkers } from "@/lib/map-wire";
import { useMemo, useCallback, useEffect, useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "./language-provider";
import { explorerHeading, localizedPath, regionPath } from "@/lib/seo";
import { DistrictChips } from "./district-chips";
import { countries, type CountryCode } from "@/lib/countries";
import { todayInCountry, type FestivalEvent } from "@/lib/events";
import { mapWeatherDay } from "@/lib/weather";
import { DEFAULT_SORT, discoveryDateRange, discoveryParams, emptyDiscoveryFilters, normalizeView, validDate, viewParams, type DateChoice, type DiscoveryFilters, type EventSort, type ExplorerView, type MapBounds } from "@/lib/discovery-filters";
import { EventListItem } from "./event-list-item";
import { EventMap, type MapFocusTarget } from "./event-map";
import { MinimalMasthead } from "./minimal-masthead";
import { LinkedEventDialog } from "./event-poster-dialog";
import { EventGuideLinks } from "./event-guide-links";
import { TrafficCounter } from "./traffic-counter";
import { SiteTools } from "./site-tools";
import { MobileMenu } from "./mobile-menu";
import { DiscoverBar, type PickKind } from "./discover-bar";
import type { EventTheme } from "@/lib/event-themes";
import { AreaSummary } from "./area-summary";
import type { AreaSummaryData, QuickCounts } from "@/lib/explorer-page";
import type { HotEvent, RecentComment } from "@/lib/event-repository";
import { EventCreateButton } from "./event-create-button";
import { useMobileAtlas } from "./mobile-atlas-controls";
import { CountrySwitch } from "./country-switch";
import { SourceNotice } from "./source-notice";
import { CategoryChips } from "./category-chips";
import { TagChips } from "./tag-chips";
import { useGroupEvents } from "./use-group-events";
import type { EventTag } from "@/lib/event-tags";
import { sendFilter, sendSearch } from "@/lib/analytics-client";
import type { FilterKey } from "@/lib/analytics";
import type { ZeroResult } from "@/lib/zero-result";
import { ZeroResultHelp } from "./zero-result-help";
import { NowStrips } from "./featured-strip";
import { DartIcon, SwipeIcon } from "./swipe-icon";
import type { NowPick } from "@/lib/weather";
import { APPROXIMATE_METERS, NO_DISTANCE_METERS, countryAt, formatDistance, handOffPosition, nearbyEvents, takeHandedOffPosition, zoomForAccuracy, type Position } from "@/lib/nearby";
const MobileEventSheet = dynamic(() => import("./mobile-event-sheet").then(module => module.MobileEventSheet), { ssr: false });
const PosterSwipe = dynamic(() => import("./poster-swipe").then(module => module.PosterSwipe), { ssr: false });

export function Explorer({ country = "kr", events, mapPoints: encodedMarkers, total, regions, initialRegion = "", initialQuery = "", page = 1, initialEvent = null, filters = emptyDiscoveryFilters, initialView = "map", sort = DEFAULT_SORT, tagChips = [], featured = [], zeroResult = null, chipCounts = null, quickCounts = null, seasons = [], weekendShort = null, areaSummary = null, nowPicks = [], hot = [], recentComments = [], majors = [], districts = [], initialDistrict = "", relatedGuide }: {
  country?: CountryCode; events: FestivalEvent[]; mapPoints: string; total: number;
  regions: { code: string; name: string }[]; initialRegion?: string; initialQuery?: string; page?: number;
  initialEvent?: FestivalEvent | null; filters?: DiscoveryFilters; initialView?: ExplorerView; sort?: EventSort; tagChips?: EventTag[]; featured?: FestivalEvent[];
  zeroResult?: ZeroResult | null;
  /** Per-country counts that hide empty category/theme chips (null = show all). */
  chipCounts?: { categories: Partial<Record<string, number>> | null; themes: Partial<Record<string, number>> | null } | null;
  /** Desktop quick chips: how many events each chip would list (null = no numbers). */
  quickCounts?: QuickCounts | null;
  /** Season themes on today (the country's date), offered in the desktop bar. */
  seasons?: EventTheme[];
  /** With "this weekend": how many matches are short (3 days or less). */
  weekendShort?: number | null;
  /** "This area at a glance" for a chosen region or map area (first page, not yet narrowed). */
  areaSummary?: AreaSummaryData | null;
  /** Plain first page: "good to go now" (weather-aware), "실시간 HOT" and the newest comments. */
  nowPicks?: { event: FestivalEvent; pick: NowPick }[]; hot?: HotEvent[]; recentComments?: RecentComment[]; majors?: FestivalEvent[];
  /** The 시·도's 시·군·구 with listed events, and the one this page shows (.omc/plans/district-pages.md). */
  districts?: { name: string; count: number }[]; initialDistrict?: string; relatedGuide?: React.ReactNode;
}) {
  const { t, locale } = useTranslations();
  const router = useRouter();
  const isMobile = useMobileAtlas();
  const root = useRef<HTMLDivElement>(null);
  const createOpener = useRef<HTMLSpanElement>(null);
  const mapPoints = useMemo(() => decodeMarkers(encodedMarkers), [encodedMarkers]);
  const latestPoints = useRef(mapPoints); latestPoints.current = mapPoints;
  const [query, setQuery] = useState(initialQuery);
  const [catalogOpen, setCatalogOpen] = useState(true);
  const listRef = useRef<HTMLDivElement>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  // Hovering a list card only highlights; scrolling the list there would make it jump under the cursor.
  function handleCardHighlight(id: string | null) {
    setHighlightedId(id);
  }
  // Hovering a map marker highlights its card and brings it into view.
  function handleMapHighlight(id: string | null) {
    setHighlightedId(id);
    if (id) {
      const card = listRef.current?.querySelector<HTMLElement>(`[data-event-id="${CSS.escape(id)}"]`);
      card?.scrollIntoView({ behavior: "instant", block: "nearest" });
    }
  }
  const [pending, startTransition] = useTransition();
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null);
  // A quick chip's picks ("good to go now" / "popular now") shown as a selection; active while those ids are selected.
  const [pick, setPick] = useState<{ kind: PickKind; ids: string[] } | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [viewportBounds, setViewportBounds] = useState<MapBounds | null>(null);
  const [viewportDirty, setViewportDirty] = useState(false);
  const [customDates, setCustomDates] = useState(false);
  const [from, setFrom] = useState(filters.from || todayInCountry(country));
  const [to, setTo] = useState(filters.to || todayInCountry(country));
  const [dateError, setDateError] = useState(false);
  // Map or list. Switching only rewrites the URL (?view=list); the data is the same.
  const [view, setView] = useState<ExplorerView>(initialView);
  const viewRef = useRef(view); viewRef.current = view;
  const [focus, setFocus] = useState<MapFocusTarget | null>(null);
  // The URL is the source of truth: back/forward and replaceState both update it.
  const urlView = normalizeView(useSearchParams().get("view"));
  useEffect(() => { viewRef.current = urlView; setView(urlView); }, [urlView]);
  // "포스터 넘겨보기" (.omc/plans/poster-swipe.md): ?swipe=1 is the deck, so it can be shared, and
  // opening it is a history entry, so the phone's back button closes it.
  const urlSwipe = useSearchParams().get("swipe") === "1";
  const [swipeOpen, setSwipeOpen] = useState(false);
  const swipeOpener = useRef<HTMLButtonElement | null>(null);
  const swipePushed = useRef(false);
  useEffect(() => {
    setSwipeOpen(urlSwipe);
    if (!urlSwipe) swipePushed.current = false;
  }, [urlSwipe]);
  // Closing returns focus to the button that opened it.
  const swipeWasOpen = useRef(false);
  useEffect(() => {
    if (swipeWasOpen.current && !swipeOpen) swipeOpener.current?.focus({ preventScroll: true });
    swipeWasOpen.current = swipeOpen;
  }, [swipeOpen]);
  const toggleSwipe = useCallback((open: boolean) => {
    const url = new URL(window.location.href);
    if (open) {
      url.searchParams.set("swipe", "1");
      window.history.pushState(null, "", `${url.pathname}${url.search}${url.hash}`);
      swipePushed.current = true;
    } else if (swipePushed.current) {
      window.history.back();
      return;
    } else {
      url.searchParams.delete("swipe");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }
    setSwipeOpen(open);
  }, []);
  useEffect(() => { setQuery(initialQuery); }, [initialQuery]);
  // Analytics: a search result page (query + result count) and each applied
  // non-default filter/sort/view value. Defaults are never sent.
  useEffect(() => {
    if (!initialQuery.trim()) return;
    const timer = setTimeout(() => sendSearch(locale, initialQuery, total), 300);
    return () => clearTimeout(timer);
  }, [initialQuery, total, locale]);
  useEffect(() => {
    const applied: [FilterKey, string][] = [["when", filters.when === "all" ? "" : filters.when], ["category", filters.category], ["tag", filters.tag], ["theme", filters.theme], ["sort", sort === DEFAULT_SORT ? "" : sort], ["view", urlView === "map" ? "" : urlView]];
    const timer = setTimeout(() => { for (const [key, value] of applied) if (value) sendFilter(locale, key, value); }, 300);
    return () => clearTimeout(timer);
  }, [filters.when, filters.category, filters.tag, filters.theme, sort, urlView, locale]);
  useEffect(() => {
    setSelectedIds(null); setSelectedId(""); setViewportDirty(false); setFocus(null);
    listRef.current?.scrollTo({ top: 0 });
    setFrom(filters.from || todayInCountry(country)); setTo(filters.to || todayInCountry(country));
  }, [country, initialRegion, initialQuery, filters.when, filters.from, filters.to, filters.bounds, filters.category, filters.tag, filters.theme, page]);
  const changeView = useCallback((next: ExplorerView) => {
    if (viewRef.current === next) return;
    viewRef.current = next;
    setView(next);
    // A focus target is used once; leaving the map must not replay it on return.
    if (next === "list") setFocus(null);
    const url = new URL(window.location.href);
    if (next === "list") url.searchParams.set("view", "list"); else url.searchParams.delete("view");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);
  // Desktop keeps a map selection in the list while flying to one of its events.
  const showOnMap = useCallback((event: FestivalEvent) => {
    if (isMobile) setSelectedIds(null);
    setSelectedId(event.id); setHighlightedId(event.id);
    setFocus({ latitude: event.latitude, longitude: event.longitude, nonce: Date.now() });
    changeView("map");
  }, [changeView, isMobile]);
  // The mobile sheet renders in a portal on <body>; the floating view switch
  // there needs the sheet height too.
  const onHeight = useCallback((height: number) => {
    const value = `${Math.max(76, height)}px`;
    root.current?.classList.toggle("is-sheet-tall", height > window.innerHeight * 0.48);
    root.current?.style.setProperty("--mobile-sheet-height", value);
    document.documentElement.style.setProperty("--mobile-sheet-height", value);
  }, []);
  useEffect(() => () => { document.documentElement.style.removeProperty("--mobile-sheet-height"); }, []);
  const selectMapEvents = useCallback((ids: string[]) => {
    const allowed = new Set(latestPoints.current.map(point => point.id));
    const next = [...new Set(ids)].filter(id => allowed.has(id));
    if (!next.length) return;
    setSelectedIds(next); setSelectedId(next[0]);
  }, []);
  // Desktop: a clicked group replaces the list panel (in map order) until cleared
  // or the filters change. The panel opens if it was folded.
  const selectDesktopGroup = useCallback((ids: string[]) => {
    const order = new Map(latestPoints.current.map((point, index) => [point.id, index]));
    const next = [...new Set(ids)].filter(id => order.has(id)).sort((a, b) => order.get(a)! - order.get(b)!);
    if (!next.length) return;
    setSelectedIds(next); setSelectedId(""); setHighlightedId(null); setCatalogOpen(true);
    listRef.current?.scrollTo({ top: 0 });
  }, []);
  const group = useGroupEvents(isMobile ? null : selectedIds, events);
  useEffect(() => { listRef.current?.scrollTo({ top: 0 }); }, [group.groupPage]);
  // "Near me": the position stays in this component (never stored or sent). The
  // nearby list reuses the selection list, so it ends like a map group does.
  const [userLocation, setUserLocation] = useState<Position | null>(null);
  const [locating, setLocating] = useState(false);
  const [nearby, setNearby] = useState<{ ids: string[]; radiusKm: number; distances: Map<string, string> | null } | null>(null);
  // Notices are translated when shown, so switching the UI language updates them.
  type Notice = { text: (tr: typeof t) => string; alert?: boolean; action?: { label: (tr: typeof t) => string; run: () => void } };
  const [notice, setNotice] = useState<Notice | null>(null);
  const locateRequest = useRef(0);
  const nearbyActive = !!nearby && nearby.ids === selectedIds;
  const activePick = pick && pick.ids === selectedIds ? pick.kind : null;
  // The strip shows "good to go now" from three picks up (fewer falls back to this weekend's strip).
  const pickIds: Record<PickKind, string[]> = { now: nowPicks.length >= 3 ? nowPicks.map(({ event }) => event.id) : [], popular: hot.map(({ event }) => event.id) };
  function choosePick(kind: PickKind) {
    if (activePick === kind) { setSelectedIds(null); setSelectedId(""); setPick(null); return; }
    const ids = pickIds[kind];
    setPick({ kind, ids }); setSelectedIds(ids); setSelectedId(""); setHighlightedId(null); setCatalogOpen(true);
    listRef.current?.scrollTo({ top: 0 });
  }
  const partialView = !!(initialRegion || filters.bounds || initialEvent);
  useEffect(() => {
    if (!notice || notice.action) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  function showNearby(position: Position) {
    const here = countryAt(position);
    if (here !== country) {
      setNotice(here
        ? { text: (tr) => tr("현재 위치가 {current} 밖에 있어요. {target} 지도로 이동할까요?", { current: tr(countries[country].name), target: tr(countries[here].name) }), action: { label: (tr) => tr("{country} 지도로 이동", { country: tr(countries[here].name) }), run: () => { handOffPosition(position); setNotice(null); router.push(localizedPath(countries[here].path, locale)); } } }
        : { text: (tr) => tr("현재 위치는 아직 지원하지 않는 지역이에요.") });
      return;
    }
    // A region page, an area search or a shared event link only has part of the
    // country's events: look in the whole country.
    if (partialView) {
      handOffPosition(position);
      startTransition(() => router.push(pathFor("", initialQuery, { ...filters, bounds: "" }), { scroll: false }));
      return;
    }
    setUserLocation(position); setViewportDirty(false);
    setFocus({ latitude: position.latitude, longitude: position.longitude, nonce: Date.now(), zoom: zoomForAccuracy(position.accuracy) });
    const result = nearbyEvents(latestPoints.current, position);
    if (!result.items.length) {
      setNearby(null); setSelectedIds(null);
      setNotice({ text: (tr) => tr("반경 {km}km 안에 행사가 없어요.", { km: result.radiusKm }) });
      return;
    }
    const ids = result.items.map(item => item.id);
    setNearby({ ids, radiusKm: result.radiusKm, distances: position.accuracy > NO_DISTANCE_METERS ? null : new Map(result.items.map(item => [item.id, formatDistance(item.meters)])) });
    setSelectedIds(ids); setSelectedId(""); setHighlightedId(null); setCatalogOpen(true);
    listRef.current?.scrollTo({ top: 0 });
    setNotice(position.accuracy > APPROXIMATE_METERS ? { text: (tr) => tr("대략적인 위치로 이동했어요. 지도를 움직여 원하는 곳을 찾아보세요.") } : null);
  }
  // A late answer must act on the current page, not the one where the button was pressed.
  const showNearbyRef = useRef(showNearby); showNearbyRef.current = showNearby;
  function locate() {
    if (typeof navigator === "undefined" || !("geolocation" in navigator) || !window.isSecureContext) {
      setNotice({ text: (tr) => tr("이 브라우저에서는 위치 기능을 사용할 수 없어요."), alert: true });
      return;
    }
    // A second tap while looking restarts; the older answer is ignored.
    const request = ++locateRequest.current;
    setLocating(true); setNotice(null);
    const done = (found: GeolocationPosition) => {
      if (request !== locateRequest.current) return;
      setLocating(false);
      showNearbyRef.current({ latitude: found.coords.latitude, longitude: found.coords.longitude, accuracy: found.coords.accuracy });
    };
    const fail = (error: GeolocationPositionError) => {
      if (request !== locateRequest.current) return;
      setLocating(false);
      const retry = { label: (tr: typeof t) => tr("다시 시도"), run: () => { setNotice(null); locateRef.current(); } };
      setNotice(error.code === error.PERMISSION_DENIED
        ? { text: (tr) => tr("위치 접근이 거부되었어요. 브라우저 설정에서 위치 권한을 허용해 주세요."), alert: true }
        : error.code === error.TIMEOUT
          ? { text: (tr) => tr("위치를 찾는 데 시간이 오래 걸리고 있어요. 잠시 후 다시 시도해 주세요."), alert: true, action: retry }
          : { text: (tr) => tr("현재 위치를 확인할 수 없어요. 기기의 위치 설정과 네트워크를 확인해 주세요."), alert: true, action: retry });
    };
    // Phones try GPS first and fall back to a quicker network fix; desktops go straight to the network fix.
    const network = () => navigator.geolocation.getCurrentPosition(done, fail, { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 });
    if (window.matchMedia("(pointer: coarse)").matches) navigator.geolocation.getCurrentPosition(done, (error) => { if (error.code === error.PERMISSION_DENIED) fail(error); else if (request === locateRequest.current) network(); }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 });
    else network();
  }
  const locateRef = useRef(locate); locateRef.current = locate;
  // Leaving this view (another country, region, area or event, or unmounting)
  // drops a pending answer and any notice tied to the old view.
  useEffect(() => () => { locateRequest.current++; setLocating(false); setNotice(null); }, [country, initialRegion, filters.bounds, initialEvent?.id]);
  // Arriving with a position in hand: from another country's page or a region page
  // (a new mount), or on this page after an area search was dropped (same mount).
  // Declared after the reset effect so its state wins.
  useEffect(() => {
    if (partialView) return;
    const position = takeHandedOffPosition();
    if (position) showNearby(position);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRegion, filters.bounds, initialEvent?.id]);
  const onViewportChange = useCallback((bounds: MapBounds, userChanged: boolean) => {
    setViewportBounds(bounds);
    if (userChanged) setViewportDirty(true);
  }, []);
  // Anything narrowing the list (used to offer a way back from an empty result).
  const filtered = !!(initialRegion || initialQuery || filters.when !== "all" || filters.bounds || filters.category || filters.theme);
  // The district stays while the 시·도 stays; choosing another 시·도 drops it.
  function pathFor(region: string, text: string, nextFilters: DiscoveryFilters, targetPage = 1, nextSort: EventSort = sort) {
    return placePath(region, region && region === initialRegion ? initialDistrict : "", text, nextFilters, targetPage, nextSort);
  }
  function placePath(region: string, district: string, text: string, nextFilters: DiscoveryFilters, targetPage = 1, nextSort: EventSort = sort) {
    const path = country === "kr" && region && !text.trim() ? regionPath(region, district) : countries[country].path;
    return localizedPath(path, locale, {
      ...discoveryParams(nextFilters), ...(text.trim() ? { q: text.trim() } : {}),
      ...(region && !path.startsWith("/regions/") ? { region, ...(district ? { district } : {}) } : {}), ...(targetPage > 1 ? { page: targetPage } : {}),
      ...viewParams(isMobile ? viewRef.current : "map", nextSort),
    });
  }
  function apply(region: string, text: string, nextFilters: DiscoveryFilters) {
    // Applying also settles the search box (a reset clears text that was typed but not submitted).
    setQuery(text);
    setSelectedIds(null); setSelectedId(""); setViewportDirty(false);
    startTransition(() => router.push(pathFor(region, text, nextFilters), { scroll: false }));
  }
  // An empty result's way out: the same page with other words, optionally without region and filters.
  function searchInstead(text: string, clearFilters: boolean) {
    apply(clearFilters ? "" : initialRegion, text, clearFilters ? emptyDiscoveryFilters : filters);
  }
  function applySort(next: EventSort) {
    setSelectedIds(null); setSelectedId("");
    startTransition(() => router.push(pathFor(initialRegion, initialQuery, filters, 1, next), { scroll: false }));
  }
  const pageHref = (nextPage: number) => pathFor(initialRegion, initialQuery, filters, nextPage);
  const options = [...regions];
  // The page's one <h1>, the same words as its <title> ("서울특별시의 축제와 행사", "대한민국 축제").
  const regionName = regions.find(item => item.code === initialRegion)?.name;
  const placeName = regionName && initialDistrict ? `${regionName} ${initialDistrict}` : regionName;
  // The deck takes the page's own conditions (place, search, filters).
  const swipeQuery = new URLSearchParams({ ...discoveryParams(filters), ...(initialRegion ? { region: initialRegion } : {}), ...(initialRegion && initialDistrict ? { district: initialDistrict } : {}), ...(initialQuery ? { q: initialQuery } : {}) }).toString();
  // "지도 다트 던지기" with this page's country, 시·도, category and weekend choice.
  const dartHref = localizedPath("/dart", locale, { country: country === "kr" ? undefined : country, region: country === "kr" ? initialRegion || undefined : undefined, category: filters.category && filters.category !== "other" ? filters.category : undefined, when: filters.when === "weekend" ? "weekend" : undefined });
  const openSwipe = (button: HTMLButtonElement) => { swipeOpener.current = button; toggleSwipe(true); };
  // "넘겨보기" and "다트": top right, beside saved/account (desktop) or at the end of the chips row (phone).
  const playButtons = (compact: boolean) => <>
    {total > 0 && <button type="button" className="swipe-open" title={t("포스터를 한 장씩 넘겨보기")} aria-label={compact ? t("포스터 넘겨보기") : undefined} onClick={(click) => openSwipe(click.currentTarget)}><SwipeIcon />{!compact && <span className="atlas-play__label">{t("넘겨보기")}</span>}</button>}
    <Link prefetch={false} className="dart-open" href={dartHref} title={t("지도 다트 던지기")} aria-label={compact ? t("지도 다트 던지기") : undefined}><DartIcon />{!compact && <span className="atlas-play__label">{t("다트")}</span>}</Link>
  </>;
  const pageHeading = explorerHeading(t, country, placeName, filters, initialQuery);
  // "동네별로 보기" on a 시·도 or 시·군·구 page. Links keep only the topic filters (category, theme,
  // this weekend), so crawlers are not led through every filter × district; counts are the
  // district's whole listing, so they are hidden while anything narrows the page.
  const chipFilters: DiscoveryFilters = { ...emptyDiscoveryFilters, category: filters.category, theme: filters.theme, when: filters.when === "weekend" ? "weekend" : "all" };
  const districtNav = country === "kr" && regionName && (initialDistrict || districts.length > 1)
    ? <DistrictChips regionName={regionName} districts={districts} current={initialDistrict} showCounts={!initialQuery && !Object.keys(discoveryParams(filters)).length}
      allHref={placePath(initialRegion, "", "", chipFilters, 1, DEFAULT_SORT)} hrefFor={district => placePath(initialRegion, district, "", chipFilters, 1, DEFAULT_SORT)} />
    : null;
  for (const event of events) if (event.region.trim() && !options.some(item => item.code === event.regionCode)) options.push({ code: event.regionCode, name: event.region });

  const searchForm = <form className="search-field country-search" onSubmit={event => { event.preventDefault(); apply(initialRegion, query, filters); }}>
    <input aria-label={t("행사명, 지역, 장소 검색")} placeholder={t("행사, 지역, 장소 검색")} type="search" maxLength={100} value={query} onChange={event => setQuery(event.target.value)} />
    <button type="submit" className="country-search-submit" disabled={pending} aria-label={t("검색")} title={t("검색")}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" strokeWidth="1.5"/><path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
    </button>
  </form>;
  const dateFilter = <div className="desktop-date-filter">
    <select aria-label={t("기간 필터")} value={customDates ? "custom" : filters.when} disabled={pending} onChange={event => {
      const when = event.target.value as DateChoice;
      setCustomDates(when === "custom");
      if (when !== "custom") apply(initialRegion, initialQuery, { ...filters, when, from: "", to: "" });
    }}>
      <option value="all">{t("기간 전체")}</option><option value="today">{t("오늘")}</option><option value="weekend">{t("이번 주말")}</option><option value="ending">{t("곧 끝나요")}</option><option value="month">{t("이번 달")}</option><option value="custom">{t("기간 선택")}</option>
    </select>
    {customDates && <form onSubmit={event => {
      event.preventDefault();
      if (!validDate(from) || !validDate(to) || from > to) { setDateError(true); return; }
      setDateError(false); setCustomDates(false); apply(initialRegion, initialQuery, { ...filters, when: "custom", from, to });
    }}>
      <input type="date" aria-label={t("시작일")} value={from} onChange={event => setFrom(event.target.value)} required />
      <input type="date" aria-label={t("종료일")} value={to} min={from} onChange={event => setTo(event.target.value)} required />
      <button type="submit">{t("적용")}</button>{dateError && <p role="alert">{t("시작일과 종료일을 확인해주세요.")}</p>}
    </form>}
  </div>;
  const discoverBar = <DiscoverBar country={country} regions={options} region={initialRegion} regionHref={code => pathFor(code, initialQuery, { ...filters, bounds: "" })}
    filters={filters} counts={quickCounts} seasons={seasons} picks={{ now: pickIds.now.length, popular: pickIds.popular.length }} activePick={activePick} onPick={choosePick} disabled={pending}
    onChange={next => { if (next.when !== "custom") setCustomDates(false); apply(initialRegion, initialQuery, next); }} />;
  const pages = Math.max(1, Math.ceil(total / 24));
  // Weather layer: today, or the coming weekend's first day under the weekend filter.
  const weatherDay = mapWeatherDay(todayInCountry(country), filters.when === "weekend" ? discoveryDateRange(filters, country)?.from ?? null : null);

  const sortSelect = <select className="list-view__sort" aria-label={t("정렬")} value={sort} disabled={pending || (!isMobile && !!selectedIds)} onChange={event => applySort(event.target.value as EventSort)}>
    <option value="recommended">{t("추천순")}</option><option value="soon">{t("일정 빠른 순")}</option><option value="ending">{t("종료 임박순")}</option><option value="latest">{t("새로 추가된 순")}</option>
  </select>;
  const searchAreaButton = viewportDirty && viewportBounds && !(isMobile && (locating || notice)) && <button type="button" className="atlas-search-area" disabled={pending} onClick={() => apply(initialRegion, initialQuery, { ...filters, bounds: viewportBounds.map(n => Number(n.toFixed(5))).join(",") })}>{t("이 지역에서 검색")}</button>;
  const panelLabel = t(catalogOpen ? "목록 접기" : "목록 펼치기");

  // Desktop: a list panel on the left and the map on the right, like a map app.
  // Mobile: full-screen map with the bottom sheet (snapped to the top = list view).
  // Both share one tree shape so the map is not remounted when the viewport
  // check flips to mobile after hydration (the server renders desktop).
  // ?view=list only matters on mobile; on desktop the list is always beside the map.
  return <div ref={root} className={isMobile ? "country-page country-page--atlas is-mobile-atlas has-event-sheet" : `country-page country-page--split${catalogOpen ? "" : " is-panel-closed"}`}>
    {initialEvent && <LinkedEventDialog key={initialEvent.id} event={initialEvent} />}
    {isMobile
      ? <>
        {/* Phones: one floating search bar (back, search, menu) and the category chips over the map — no header band. */}
        <div className="atlas-top" data-view={view}>
          {!initialEvent && <h1 className="visually-hidden">{pageHeading}</h1>}
          {/* The menu is a sibling of the search form: its account dialog has forms of its own. */}
          <div className="atlas-top__bar">
          <form className="atlas-top__search" role="search" onSubmit={event => { event.preventDefault(); (event.currentTarget.querySelector("input") as HTMLInputElement | null)?.blur(); apply(initialRegion, query, filters); }}>
            <Link className="atlas-top__back" href={localizedPath("/", locale)} aria-label={t("지구본으로 돌아가기")} title={t("뒤로가기")}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true"><path d="m14 6-6 6 6 6M8 12h11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </Link>
            <input aria-label={t("행사명, 지역, 장소 검색")} placeholder={t("{country} 행사·지역·장소 검색", { country: t(countries[country].name) })} type="search" enterKeyHint="search" maxLength={100} value={query} onChange={event => setQuery(event.target.value)} />
            {(query || initialQuery) && <button type="button" className="atlas-top__clear" aria-label={t("검색어 지우기")} onClick={() => { setQuery(""); if (initialQuery) apply(initialRegion, "", filters); }}>×</button>}
          </form>
          <MobileMenu country={country} onCreate={() => createOpener.current?.querySelector("a")?.click()} />
          </div>
          <div className="atlas-top__chips"><CategoryChips value={filters.category} counts={chipCounts?.categories} disabled={pending} onChange={category => apply(initialRegion, initialQuery, { ...filters, category, tag: "" })} /><div className="atlas-top__play">{playButtons(true)}</div></div>
        </div>
        {/* The one "post an event" dialog on phones: opened from the menu or by ?create=1. */}
        <span ref={createOpener}><EventCreateButton openFromQuery className="atlas-create-opener" /></span>
      </>
      : <section id="atlas-catalog" className="split-panel" aria-label={t("행사 목록")} hidden={!catalogOpen}>
        <div className="split-panel__top">
          {!initialEvent && <h1 className="visually-hidden">{pageHeading}</h1>}
          <MinimalMasthead back actions={<CountrySwitch country={country} heading="p" />} />
          {searchForm}
          <CategoryChips value={filters.category} counts={chipCounts?.categories} disabled={pending} onChange={category => apply(initialRegion, initialQuery, { ...filters, category, tag: "" })} />
          <TagChips tags={tagChips} value={filters.tag} disabled={pending} onChange={tag => apply(initialRegion, initialQuery, { ...filters, tag })} />
          <div className="split-panel__filters">{dateFilter}{sortSelect}</div>
        </div>
        <div className={`split-panel__summary${selectedIds ? " is-selection" : ""}`}>
          {selectedIds ? <>
            <span><strong>{activePick ? t(activePick === "now" ? "지금 가기 좋은" : "실시간 HOT") : nearbyActive ? t("내 주변 행사") : t("선택한 위치의 행사")}</strong>{nearbyActive && <> · {t("반경 {km}km", { km: nearby!.radiusKm })}</>} · {t("총 {count}개", { count: selectedIds.length })}</span>
            <button type="button" className="list-view__chip" onClick={() => { setSelectedIds(null); setSelectedId(""); listRef.current?.scrollTo({ top: 0 }); listRef.current?.focus({ preventScroll: true }); }}>{t("전체 목록")}</button>
          </> : <span>{t("총 {count}개", { count: total })}{weekendShort != null && total > 0 && <> · {t("주말 기간 행사 {count}개", { count: weekendShort })}</>}</span>}
          {filters.bounds && <button type="button" className="list-view__chip" onClick={() => apply(initialRegion, initialQuery, { ...filters, bounds: "" })}>{t("현재 지도 영역")} <span aria-hidden="true">×</span><span className="visually-hidden">{t("영역 해제")}</span></button>}
        </div>
        <div ref={listRef} className="split-panel__list" aria-busy={pending || group.loading} tabIndex={-1}>
          {selectedIds ? <>
            {group.loading ? <p className="split-panel__notice" role="status">{t("불러오는 중…")}</p>
              : group.error ? <div className="split-panel__notice" role="alert"><p>{t("행사를 불러오지 못했어요.")}</p><button type="button" className="button button-secondary" onClick={group.retry}>{t("다시 시도")}</button></div>
              : !group.groupEvents.length ? <p className="split-panel__notice">{t("아직 발견하지 못했어요.")}</p>
              : <div className="split-panel__rows">{group.groupEvents.map(event => <EventListItem key={event.id} event={event} selected={selectedId === event.id} highlighted={highlightedId === event.id} onHover={handleCardHighlight} onShowOnMap={showOnMap} distance={nearbyActive ? nearby!.distances?.get(event.id) : undefined} />)}</div>}
            {selectedIds.length > 24 && <nav className="pagination" aria-label={t("행사 목록 페이지")}>
              {group.groupPage > 0 && <button type="button" className="button button-secondary" onClick={() => { group.setGroupPage(value => value - 1); listRef.current?.focus({ preventScroll: true }); }}>{t("← 이전")}</button>}
              <span className="list-view__page">{t("{current} / {total} 페이지", { current: group.groupPage + 1, total: Math.ceil(selectedIds.length / 24) })}</span>
              {(group.groupPage + 1) * 24 < selectedIds.length && <button type="button" className="button button-secondary" onClick={() => { group.setGroupPage(value => value + 1); listRef.current?.focus({ preventScroll: true }); }}>{t("다음 →")}</button>}
            </nav>}
          </> : <>
          {districtNav}
          {areaSummary && <AreaSummary summary={areaSummary} place={placeName || t("이 지도 영역")} filters={filters} disabled={pending} onShowOnMap={showOnMap} onChange={next => apply(initialRegion, initialQuery, next)} />}
          {!filtered && page === 1 && sort === DEFAULT_SORT && <NowStrips nowPicks={nowPicks} hot={hot} recentComments={recentComments} featured={featured} majors={majors} onShowOnMap={showOnMap} />}
          {events.length
            ? <div className="split-panel__rows">{events.map(event => <EventListItem key={event.id} event={event} selected={selectedId === event.id} highlighted={highlightedId === event.id} onHover={handleCardHighlight} onShowOnMap={showOnMap} />)}</div>
            : <div className="empty-state"><span aria-hidden="true">✳</span><h2>{t("아직 발견하지 못했어요.")}</h2>
              {filtered && <Link className="button button-secondary empty-state__reset" href={pathFor("", "", emptyDiscoveryFilters)} onClick={() => setQuery("")}>{t("검색·필터 지우기")}</Link>}
              <ZeroResultHelp help={zeroResult} onSearch={searchInstead} onShowOnMap={showOnMap} /></div>}
          {(page > 1 || page * 24 < total) && <nav className="pagination" aria-label={t("행사 목록 페이지")}>
            {page > 1 && <Link className="button button-secondary" href={pageHref(page - 1)}>{t("← 이전")}</Link>}
            <span className="list-view__page">{t("{current} / {total} 페이지", { current: page, total: pages })}</span>
            {page * 24 < total && <Link className="button button-secondary" href={pageHref(page + 1)}>{t("다음 →")}</Link>}
          </nav>}
          </>}
          {!selectedIds && !selectedId && !filtered && page === 1 && sort === DEFAULT_SORT && relatedGuide}
          {!selectedId && !initialEvent && page === 1 && <EventGuideLinks />}
          <SourceNotice country={country} />
          <TrafficCounter inline />
        </div>
      </section>}
    <div className={isMobile ? "country-content" : "split-map"}>
      {!isMobile && <button type="button" className="split-panel-toggle" aria-controls="atlas-catalog" aria-expanded={catalogOpen} aria-label={panelLabel} title={panelLabel} onClick={() => setCatalogOpen(value => !value)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d={catalogOpen ? "m14 6-6 6 6 6" : "m10 6 6 6-6 6"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>}
      {!isMobile && discoverBar}
      <div className="country-split" aria-busy={pending}>
        <aside className="country-map" aria-label={t("지역 지도")}>
          {/* Fit once per region page; a bounds search must not rebuild the map and lose the user's viewport. */}
          <EventMap country={country} points={mapPoints} fitToPoints={!!initialRegion}
            onSelectEvents={isMobile ? selectMapEvents : undefined} onSelectGroup={isMobile ? undefined : selectDesktopGroup} selectedEventId={selectedId} onViewportChange={onViewportChange} focusTarget={focus}
            onEventHighlight={isMobile ? undefined : handleMapHighlight} highlightedId={isMobile ? undefined : highlightedId}
            onLocate={locate} locating={locating} userLocation={userLocation} weatherDay={weatherDay} />
          {searchAreaButton}
          {locating && <p className="map-notice" role="status">{t("내 위치 찾는 중…")}</p>}
          {!locating && notice && <div className={`map-notice${notice.alert ? " is-alert" : ""}`} role={notice.alert ? "alert" : "status"}>
            <p>{notice.text(t)}</p>
            {notice.action && <button type="button" onClick={notice.action.run}>{notice.action.label(t)}</button>}
            <button type="button" className="map-notice__close" aria-label={t("닫기")} onClick={() => setNotice(null)}>×</button>
          </div>}
          {total > mapPoints.length && <p className="map-help">{t("지도에는 최대 5,000개의 행사만 표시돼요.")}</p>}
        </aside>
      </div>
    </div>
    {isMobile ? <>
      <MobileEventSheet country={country} events={events} total={total} page={page} regions={options} region={initialRegion} query={initialQuery} filters={filters} pending={pending} tagChips={tagChips} featured={featured} zeroResult={zeroResult} onSearchInstead={searchInstead} themeCounts={chipCounts?.themes} weekendShort={weekendShort} nowPicks={nowPicks} hot={hot} recentComments={recentComments} majors={majors} areaSummary={areaSummary} districtNav={districtNav} placeName={placeName} relatedGuide={!initialEvent && !selectedId && !filtered && sort === DEFAULT_SORT ? relatedGuide : null}
        selectedIds={selectedIds} selectedId={selectedId} onSelect={setSelectedId}
        selectionLabel={nearbyActive ? t("내 주변 {km}km", { km: nearby!.radiusKm }) : undefined}
        distanceOf={nearbyActive && nearby!.distances ? (id) => nearby!.distances!.get(id) : undefined} onSelectionClear={() => { setSelectedIds(null); setSelectedId(""); }}
        onApply={apply} pageHref={pageHref} onHeight={onHeight}
        view={view} onViewChange={changeView} sort={sort} onSort={applySort} onShowOnMap={showOnMap} />
    </> : <div className="atlas-play">{playButtons(false)}<SiteTools atlas /></div>}
    {swipeOpen && <PosterSwipe country={country} query={swipeQuery} place={placeName || t(countries[country].name)} byRegion={!initialRegion} onClose={() => toggleSwipe(false)} />}
  </div>;
}

