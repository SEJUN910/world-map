"use client";
// "지도 다트 던지기" (.omc/plans/map-dart.md): aim and shoot a dart at the map, see what is around
// the spot. Laid out like a country page (list panel + map) with the site's own chips and rows.
// Aiming: press on the map and pull back (a slingshot); the dart goes the other way, letting go shoots.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import type { FeatureCollection, Geometry } from "geojson";
import { geoContains } from "d3-geo";
import { COUNTRY_CODES, countries, type CountryCode } from "@/lib/countries";
import { CATEGORY_COLORS, CATEGORY_LABELS, type EventCategory } from "@/lib/event-categories";
import { aimSpot, boxAround, circleRing, dartResult, formatSpot, launchSetup, LEVELS, nearestLand, parseSpot, pullAim, randomSpot, reachAt, scatter, settleInland, spreadKm, steadyAfter, type Box, type DartResult, type LatLng, type Level } from "@/lib/dart";
import { discoveryDateRange, emptyDiscoveryFilters } from "@/lib/discovery-filters";
import type { FestivalEvent } from "@/lib/events";
import { formatDistance } from "@/lib/nearby";
import { BASEMAP_BACKGROUND, BASEMAP_GLYPHS, BASEMAP_SOURCE, LOCAL_IDEOGRAPH_FONTS, basemapLayers, basemapSource, fadeOut } from "@/lib/map-style";
import { localizedPath } from "@/lib/seo";
import type { DartEventPoint } from "@/lib/event-repository";
import { useTranslations } from "./language-provider";
import { CategoryChips } from "./category-chips";
import { EventListItem } from "./event-list-item";
import { SelectChip } from "./select-chip";

type Category = EventCategory | "";
/** A dart: where it landed. What is around it follows the current choices. */
type Throw = { n: number; spot: LatLng };
type Phase = "loading" | "ready" | "charging" | "flying" | "failed";
const SHOWN = 12;
// How wide the landing circle is (a multiplier on it).
const LEVEL_LABELS: Record<Level, string> = { easy: "쉬움", normal: "보통", hard: "어려움" };
const INK = "#222222", BLUE = "#1f5fd1";
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// The dart, pointing up (static markup, no user data): a steel point, a knurled barrel, a
// shaft and kite flights with the third flight seen edge-on as a spine.
const DART_SVG = `<svg viewBox="0 0 24 60" width="24" height="60" aria-hidden="true"><path d="M12 0 12.9 11.5H11.1z" fill="#6b7280"/><rect x="8.8" y="10.5" width="6.4" height="14.5" rx="2.4" fill="${INK}"/><path d="M9.4 14.2h5.2M9.4 17.2h5.2M9.4 20.2h5.2" stroke="#fff" stroke-opacity=".4" stroke-width=".9"/><rect x="10.9" y="24.5" width="2.2" height="15" rx="1.1" fill="#4b5563"/><path d="M12 36 20.6 47.5 20 58.5 12 55 4 58.5 3.4 47.5z" fill="${BLUE}" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/><path d="M12 37v17.5" stroke="#0b3a8a" stroke-width="1.7" stroke-linecap="round"/></svg>`;
const BACK_ICON = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true"><path d="m14 6-6 6 6 6M8 12h11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
// The launcher: a base and the dart on a pivot; pulling draws the dart back along its axis.
// 120×120 with the pivot in the middle, so the marker's centre is the launch point.
const LAUNCHER_MARKUP = `<svg class="dart-launcher__base" viewBox="0 0 120 120" width="120" height="120" aria-hidden="true"><ellipse cx="60" cy="62" rx="15" ry="6" fill="${INK}" fill-opacity=".2"/></svg><span class="dart-launcher__dart">${DART_SVG}</span>`;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
// Korea's aim view: the mainland, Jeju and Ulleungdo (not the far bounds around Dokdo), so the
// country fills more of a phone's map.
const AIM_BOXES: Partial<Record<CountryCode, Box>> = { kr: [125.9, 33.1, 131.0, 38.65] };

export function DartGame({ country, points, regions, initial, backHref }: {
  country: CountryCode;
  /** null when the events could not be loaded. */
  points: DartEventPoint[] | null;
  regions: { code: string; name: string }[];
  initial: { region: string; category: Category; weekend: boolean; at: string };
  backHref: string;
}) {
  const { t, locale } = useTranslations();
  const router = useRouter();
  const [region, setRegion] = useState(initial.region);
  const [category, setCategory] = useState<Category>(initial.category);
  const [weekend, setWeekend] = useState(initial.weekend);
  const [level, setLevel] = useState<Level>("normal");
  // On: a dart off the land is a splash and a retry. Off: it moves to the nearest land.
  const [sea, setSea] = useState(true);
  const [throws, setThrows] = useState<Throw[]>([]);
  const [shown, setShown] = useState(-1);
  const [phase, setPhase] = useState<Phase>(points ? "loading" : "failed");
  // "aim": the whole area with the launcher; "result": zoomed in on a dart with its events.
  const [view, setView] = useState<"aim" | "result">("aim");
  const [splash, setSplash] = useState<{ x: number; y: number; id: number } | null>(null);
  // Reduced motion: no aiming; the button throws at random.
  const [calm, setCalm] = useState(false);
  // A touch screen (the hint speaks of dragging, not of keys).
  const [coarse, setCoarse] = useState(false);
  // While pulling: whether the pull is past the dead zone (the hint changes).
  const [armed, setArmed] = useState(false);
  // Events by the ids they were asked for ("failed" when the request failed).
  const [posters, setPosters] = useState<Record<string, FestivalEvent[] | "failed">>({});
  const [copied, setCopied] = useState(false);
  // Phones: the choices panel under the top bar.
  const [panelOpen, setPanelOpen] = useState(false);
  const panel = useRef<HTMLDivElement | null>(null);
  const panelButton = useRef<HTMLButtonElement | null>(null);
  // The pointerdown that closed the panel (its timeStamp): that press is not a pull.
  const closedBy = useRef(-1);
  // It closes on a tap outside it or Escape (focus back on its button).
  useEffect(() => {
    if (!panelOpen) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && !panel.current?.contains(target) && !panelButton.current?.contains(target)) { closedBy.current = event.timeStamp; setPanelOpen(false); }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setPanelOpen(false);
      panelButton.current?.focus({ preventScroll: true });
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("pointerdown", onDown, true); window.removeEventListener("keydown", onKey); };
  }, [panelOpen]);
  const container = useRef<HTMLDivElement | null>(null);
  const dart = useRef<HTMLDivElement | null>(null);
  const map = useRef<MapLibreMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const libRef = useRef<typeof import("maplibre-gl") | null>(null);
  const outline = useRef<Geometry | null>(null);
  const placedShared = useRef(false);
  // Set when a shared spot is placed: the aim fit queued in the same commit is skipped.
  const skipFit = useRef(false);
  const shadow = useRef<HTMLDivElement | null>(null);
  const stuck = useRef<HTMLDivElement | null>(null);
  const dust = useRef<HTMLDivElement | null>(null);
  // On a result, the top bar's ← goes back to aiming (and keeps focus after a throw).
  const againButton = useRef<HTMLButtonElement | null>(null);
  const phaseRef = useRef<Phase>(phase);
  const mark = useCallback((next: Phase) => { phaseRef.current = next; setPhase(next); }, []);
  // The aim: kept between throws, so the next one starts from the last. Pulling changes it;
  // so do the arrow keys. `moved` collects the pointer's movement until the next frame.
  const aimState = useRef({ bearing: 0, power: 0.55, wobble: 0, moved: 0, pulling: false, armed: false, startX: 0, startY: 0, x: 0, y: 0, pointer: -1, maxPull: 160 });
  const levelRef = useRef<Level>(level);
  useEffect(() => { levelRef.current = level; }, [level]);
  const busy = phase === "flying" || phase === "charging";
  const mapReady = phase !== "loading" && phase !== "failed";

  // Events that count: the chosen kind and, with "이번 주말", those on that weekend.
  const active = useMemo(() => {
    const range = weekend ? discoveryDateRange({ ...emptyDiscoveryFilters, when: "weekend" }, country) : null;
    return (points || []).filter((point) => (!category || point.category === category)
      && (!range || ((point.startDate || "0000-00-00") <= range.to && (point.endDate || point.startDate || "9999-12-31") >= range.from)));
  }, [points, category, weekend, country]);
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const point of points || []) counts[point.category] = (counts[point.category] ?? 0) + 1;
    return counts;
  }, [points]);
  // Where darts land: the 시·도's events (Korea), the area with events (France: Paris), else the country.
  const box: Box = useMemo(() => {
    const all = points || [];
    if (region) return boxAround(all.filter((point) => point.region === region), 8) ?? countries[country].bounds as Box;
    if (country === "fr") return boxAround(all, 15) ?? countries.fr.bounds as Box;
    return AIM_BOXES[country] ?? countries[country].bounds as Box;
  }, [points, region, country]);
  const aim = useMemo(() => launchSetup(box), [box]);
  const regionName = regions.find((item) => item.code === region)?.name || "";
  const waiting = region ? active.filter((point) => point.region === region).length : active.length;

  // Results follow the current choices, so the list, the map dots and a shared link always agree.
  const results = useMemo(() => throws.map((item) => dartResult(active, item.spot)), [throws, active]);
  const current = shown >= 0 ? throws[shown] : null;
  const result: DartResult | null = shown >= 0 ? results[shown] : null;
  const keyOf = (found: DartResult) => found.items.slice(0, SHOWN).map((item) => item.id).join(",");
  const posterKey = result && view === "result" ? keyOf(result) : "";
  const events = !result ? null : !posterKey ? [] : posters[posterKey] ?? null;

  const asked = useRef(new Set<string>());
  useEffect(() => {
    if (!posterKey || asked.current.has(posterKey)) return;
    asked.current.add(posterKey);
    (async () => {
      try {
        const response = await fetch(`/api/map-posters?ids=${posterKey}`);
        if (!response.ok) throw new Error("posters");
        const byId = new Map((await response.json() as FestivalEvent[]).map((event) => [event.id, event]));
        const list = posterKey.split(",").map((id) => byId.get(id)).filter((event): event is FestivalEvent => !!event);
        setPosters((cache) => ({ ...cache, [posterKey]: list }));
      } catch (error) {
        console.error(error);
        setPosters((cache) => ({ ...cache, [posterKey]: "failed" }));
      }
    })();
  }, [posterKey]);

  // The URL keeps the choices (and the shown spot), so a result can be shared or reloaded.
  // A shared spot stays in it until it has been placed.
  const query = useCallback((spot: LatLng | null) => ({
    country: country === "kr" ? undefined : country, region: region || undefined, category: category || undefined,
    when: weekend ? "weekend" : undefined, at: spot ? formatSpot(spot) : undefined,
  }), [country, region, category, weekend]);
  // Showing a dart (a landing or a history row) is a history entry, so the phone's back button
  // returns to aiming instead of leaving the game and its throws.
  const pushNext = useRef(false);
  const pushed = useRef(false);
  // The URL of what is shown, for entries reached with back or forward.
  const wanted = useRef("");
  useEffect(() => {
    if (!placedShared.current && phase !== "ready") return;
    const url = localizedPath("/dart", locale, query(view === "result" ? current?.spot ?? null : null));
    if (pushNext.current && view === "result") {
      pushNext.current = false;
      if (!pushed.current) { window.history.pushState(null, "", url); pushed.current = true; return; }
    }
    wanted.current = url;
    if (url !== window.location.pathname + window.location.search) window.history.replaceState(null, "", url);
  }, [query, current, view, phase, locale]);
  useEffect(() => {
    const onPop = () => {
      if (pushed.current) { pushed.current = false; leftResult.current = performance.now(); setView("aim"); return; }
      // Our own back (← or Space), or forward onto a result entry while aiming: the entry gets
      // the URL of what is shown (no spot that is not on screen, the choices made since).
      if (wanted.current && wanted.current !== window.location.pathname + window.location.search) window.history.replaceState(null, "", wanted.current);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  // Back to aiming: through the history entry when there is one.
  // The view changes at once (a quick second press must not go back twice), and the ← link that
  // takes the button's place ignores clicks for a moment (a double tap must not leave the game).
  const leftResult = useRef(0);
  const backToAim = useCallback(() => {
    leftResult.current = performance.now();
    setView("aim");
    if (pushed.current) { pushed.current = false; window.history.back(); }
  }, []);


  useEffect(() => { setCalm(still()); setCoarse(window.matchMedia("(pointer: coarse)").matches); }, []);

  // The map: land, the country's outline, the detailed basemap from zoom 4, event dots, rings.
  useEffect(() => {
    if (!points || !container.current) return;
    let disposed = false;
    let instance: MapLibreMap | null = null;
    const controller = new AbortController();
    (async () => {
      const [lib, world, boundary] = await Promise.all([
        import("maplibre-gl"),
        fetch("/assets/world.json", { signal: controller.signal }).then((response) => response.ok ? response.json() as Promise<{ t: Geometry["type"]; c: unknown }[]> : Promise.reject(new Error("world"))),
        fetch(countries[country].boundary, { signal: controller.signal }).then((response) => response.ok ? response.json() as Promise<Geometry> : Promise.reject(new Error("outline"))),
      ]);
      if (disposed || !container.current) return;
      libRef.current = lib;
      outline.current = boundary;
      lib.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());
      const land: FeatureCollection = { type: "FeatureCollection", features: world.map((feature) => ({ type: "Feature", properties: {}, geometry: { type: feature.t, coordinates: feature.c } as Geometry })) };
      instance = new lib.Map({
        container: container.current,
        style: {
          version: 8, glyphs: BASEMAP_GLYPHS,
          sources: { land: { type: "geojson", data: land }, outline: { type: "geojson", data: { type: "Feature", properties: {}, geometry: boundary } } },
          layers: [
            { id: "space", type: "background", paint: { "background-color": "#dbe8f7" } },
            { id: "land-fill", type: "fill", source: "land", paint: { "fill-color": "#f4f1ea", "fill-opacity": 1 } },
          ],
        },
        bounds: [[box[0], box[1]], [box[2], box[3]]],
        fitBoundsOptions: { padding: 40 },
        maxZoom: 15, minZoom: 2,
        renderWorldCopies: false, attributionControl: false,
        localIdeographFontFamily: LOCAL_IDEOGRAPH_FONTS,
        locale: { "NavigationControl.ZoomIn": t("확대"), "NavigationControl.ZoomOut": t("축소"), "Map.Title": t("지도 다트 던지기") },
      });
      map.current = instance;
      instance.dragRotate.disable();
      instance.touchZoomRotate.disableRotation();
      instance.addControl(new lib.AttributionControl({ compact: true }), "top-right");
      instance.on("load", () => {
        if (!instance) return;
        // The credit opens itself once the basemap's sources are known; fold it then (the "i"
        // opens it again), so it does not cover a small map.
        instance.once("idle", () => instance?.getContainer().querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"));
        // Detailed basemap (roads, water, names); if its tiles fail, land and outline remain.
        try {
          instance.addSource(BASEMAP_SOURCE, basemapSource);
          for (const layer of basemapLayers(locale)) instance.addLayer(layer);
          instance.setPaintProperty("space", "background-color", BASEMAP_BACKGROUND);
          instance.setPaintProperty("land-fill", "fill-opacity", fadeOut(1));
          // Country names only get clipped at the map's edge or sit on the event dots here.
          // Province names (경기도, 황해북도…) only crowd the event dots in this view.
          for (const id of ["basemap-place-country", "basemap-place-state"]) instance.setLayoutProperty(id, "visibility", "none");
        } catch (error) { console.error(error); }
        // The landing area's edge. The outline files are simplified, so the line fades out close up.
        instance.addLayer({ id: "outline", type: "line", source: "outline", paint: { "line-color": BLUE, "line-width": 1.5, "line-opacity": ["interpolate", ["linear"], ["zoom"], 6, 0.45, 8, 0] } });
        instance.addSource("rings", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        instance.addLayer({ id: "ring-fill", type: "fill", source: "rings", filter: ["==", ["get", "km"], 10], paint: { "fill-color": BLUE, "fill-opacity": 0.07 } });
        instance.addLayer({ id: "ring-line", type: "line", source: "rings", paint: { "line-color": BLUE, "line-width": 1.5, "line-dasharray": [3, 2], "line-opacity": ["match", ["get", "km"], 10, 0.9, 30, 0.55, 0.35] } });
        instance.addSource("aim", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        // The aim: a dotted line to the aimed spot and the circle the dart will land in ("live" while pulling).
        const live: ExpressionSpecification = ["case", ["get", "live"], 1, 0.45];
        instance.addLayer({ id: "aim-spread", type: "fill", source: "aim", filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": BLUE, "fill-opacity": ["case", ["get", "live"], 0.16, 0.07] } });
        instance.addLayer({ id: "aim-spread-edge", type: "line", source: "aim", filter: ["==", ["geometry-type"], "Polygon"], paint: { "line-color": BLUE, "line-width": 2, "line-opacity": live } });
        instance.addLayer({ id: "aim-line", type: "line", source: "aim", filter: ["==", ["geometry-type"], "LineString"], layout: { "line-cap": "round" }, paint: { "line-color": INK, "line-width": 2.5, "line-dasharray": [1, 2.2], "line-opacity": ["case", ["get", "live"], 0.75, 0.3] } });
        instance.addLayer({ id: "aim-tip", type: "circle", source: "aim", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 4, "circle-color": BLUE, "circle-stroke-color": "#ffffff", "circle-stroke-width": 2, "circle-opacity": live, "circle-stroke-opacity": live } });
        instance.addSource("events", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        const color: ExpressionSpecification = ["match", ["get", "category"], "festival", CATEGORY_COLORS.festival, "exhibition", CATEGORY_COLORS.exhibition, "performance", CATEGORY_COLORS.performance, CATEGORY_COLORS.other];
        instance.addLayer({ id: "event-dots", type: "circle", source: "events", paint: { "circle-color": color, "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, ["case", ["get", "hit"], 4, 2.5], 11, ["case", ["get", "hit"], 9, 5]], "circle-stroke-color": "#ffffff", "circle-stroke-width": ["case", ["get", "hit"], 2, 1], "circle-opacity": ["case", ["get", "hit"], 1, 0.75] } });
        mark("ready");
      });
      instance.on("error", (event) => console.warn("map", event.error?.message));
    })().catch((error) => { if (!disposed) { console.error(error); mark("failed"); } });
    return () => {
      disposed = true; controller.abort();
      for (const marker of markers.current) marker.remove();
      markers.current = [];
      instance?.remove(); map.current = null;
    };
    // The map is made once per country (the page re-mounts on a country change).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dots: the counting events, the shown dart's results larger; rings around the shown dart.
  useEffect(() => {
    const source = map.current?.getSource("events") as GeoJSONSource | undefined;
    if (!source || !mapReady) return;
    const showing = view === "result";
    const hits = new Set(showing && result && result.tier !== "empty" ? result.items.map((item) => item.id) : []);
    source.setData({ type: "FeatureCollection", features: active.map((point) => ({ type: "Feature", properties: { category: point.category, hit: hits.has(point.id) }, geometry: { type: "Point", coordinates: [point.longitude, point.latitude] } })) });
    const rings = map.current?.getSource("rings") as GeoJSONSource | undefined;
    rings?.setData({ type: "FeatureCollection", features: current && showing ? [50, 30, 10].map((km) => ({ type: "Feature", properties: { km }, geometry: { type: "Polygon", coordinates: [circleRing(current.spot, km)] } })) : [] });
  }, [active, current, result, view, mapReady]);

  // Pins: every dart of this visit, numbered, the shown one marked.
  useEffect(() => {
    const lib = libRef.current, instance = map.current;
    if (!lib || !instance) return;
    for (const marker of markers.current) marker.remove();
    markers.current = throws.map((item, index) => {
      const element = document.createElement("div");
      element.className = `dart-pin${view === "result" && index === shown ? " is-current" : ""}`;
      const label = document.createElement("span");
      label.textContent = String(item.n);
      element.append(label);
      return new lib.Marker({ element, anchor: "bottom" }).setLngLat([item.spot.longitude, item.spot.latitude]).addTo(instance);
    });
  }, [throws, shown, view, mapReady]);

  const onLand = useCallback((point: LatLng) => {
    const geometry = outline.current;
    return !geometry || geoContains(geometry, [point.longitude, point.latitude]);
  }, []);

  const zoomTo = useCallback((spot: LatLng, found: DartResult, animate: boolean) => {
    const instance = map.current;
    if (!instance) return;
    // After the commit and its layout (two frames: a flight's end can resolve inside a frame,
    // before React renders): on phones the map changes size between the two views.
    requestAnimationFrame(() => requestAnimationFrame(() => {
    if (map.current !== instance) return;
    instance.resize();
    const reach = found.tier === "empty" && found.nearestMeters ? Math.min(found.nearestMeters / 1000 + 5, 400) : found.radiusKm;
    const ring = circleRing(spot, reach, 16);
    const lngs = ring.map((point) => point[0]), lats = ring.map((point) => point[1]);
    const { clientWidth: width, clientHeight: height } = instance.getContainer();
    const side = Math.min(60, width / 8);
    instance.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], {
      padding: { top: Math.min(60, height / 6), bottom: Math.min(40, height / 6), left: side, right: side }, duration: animate && !still() ? 1600 : 0, maxZoom: 12,
    });
    }));
  }, []);

  const place = useCallback((spot: LatLng) => {
    const n = throws.length + 1;
    setThrows((list) => [...list, { n, spot }]);
    setShown(n - 1);
    return dartResult(active, spot);
  }, [active, throws.length]);

  // A shared link's spot is the first dart.
  useEffect(() => {
    if (phase !== "ready" || placedShared.current) return;
    placedShared.current = true;
    const spot = parseSpot(initial.at, countries[country].bounds as Box);
    if (spot) { skipFit.current = true; setView("result"); zoomTo(spot, place(spot), false); }
  }, [phase, initial.at, country, place, zoomTo]);

  // Aim view: the whole landing area with the launcher below it.
  const fitAim = useCallback((animate: boolean) => {
    const instance = map.current;
    if (!instance) return;
    instance.stop();
    instance.resize();
    const { clientHeight: height } = instance.getContainer();
    instance.fitBounds([[box[0], aim.launch.latitude], [box[2], box[3]]], {
      // Bottom: the shoot button and its hint (about 120px) plus the launcher's base.
      padding: { top: Math.min(40, height / 8), bottom: Math.min(165, height * 0.34), left: 24, right: 24 }, duration: animate && !still() ? 700 : 0,
    });
  }, [box, aim]);
  useEffect(() => {
    if (skipFit.current) { skipFit.current = false; return; }
    if (mapReady && view === "aim") fitAim(true);
  }, [mapReady, view, fitAim]);

  // Aiming the map is the slingshot: it does not pan or zoom then (the result view does).
  useEffect(() => {
    const instance = map.current;
    if (!mapReady || !instance) return;
    const on = view === "result";
    for (const handler of [instance.dragPan, instance.scrollZoom, instance.touchZoomRotate, instance.doubleClickZoom, instance.keyboard, instance.boxZoom]) {
      if (on) handler.enable(); else handler.disable();
    }
    if (on) instance.touchZoomRotate.disableRotation();
  }, [mapReady, view]);

  // The launcher points along the aim; the dotted line and the landing circle follow it. While
  // pulling, the circle shrinks as the hand holds still. Drawn outside React, every frame.
  useEffect(() => {
    const lib = libRef.current, instance = map.current;
    if (!mapReady || view !== "aim" || calm || !lib || !instance) return;
    const element = document.createElement("div");
    element.className = "dart-launcher";
    element.innerHTML = LAUNCHER_MARKUP;
    const marker = new lib.Marker({ element }).setLngLat([aim.launch.longitude, aim.launch.latitude]).addTo(instance);
    const arrow = element.querySelector<HTMLElement>(".dart-launcher__dart");
    const state = aimState.current;
    let frame = 0, last = performance.now(), drawn = "";
    const tick = () => {
      const now = performance.now(), at = phaseRef.current;
      state.wobble = steadyAfter(state.wobble, state.moved, now - last);
      state.moved = 0; last = now;
      const live = state.pulling && state.armed;
      const hidden = at === "flying";
      const tip = aimSpot(aim.launch, state.bearing, reachAt(state.power, aim.reachKm));
      const spread = spreadKm(aim.reachKm, state.power, live ? state.wobble : 0, levelRef.current);
      const key = `${hidden}|${live}|${state.bearing.toFixed(2)}|${state.power.toFixed(3)}|${spread.toFixed(1)}`;
      if (key !== drawn) {
        drawn = key;
        // Pulled back along its own axis, up to 26px at full power.
        if (arrow) arrow.style.transform = `rotate(${state.bearing}deg) translateY(${live ? state.power * 26 : 0}px)`;
        element.style.visibility = hidden ? "hidden" : "";
        (instance.getSource("aim") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: hidden ? [] : [
          { type: "Feature" as const, properties: { live }, geometry: { type: "Polygon" as const, coordinates: [circleRing(tip, spread, 48)] } },
          { type: "Feature" as const, properties: { live }, geometry: { type: "LineString" as const, coordinates: [[aim.launch.longitude, aim.launch.latitude], [tip.longitude, tip.latitude]] } },
          { type: "Feature" as const, properties: { live }, geometry: { type: "Point" as const, coordinates: [tip.longitude, tip.latitude] } },
        ] });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      marker.remove();
      (instance.getSource("aim") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: [] });
    };
  }, [mapReady, view, calm, aim]);

  const landed = useCallback((spot: LatLng) => {
    pushNext.current = true;
    setView("result");
    zoomTo(spot, place(spot), true);
    mark("ready");
    focusAfter.current = true;
  }, [zoomTo, place, mark]);
  // After a throw the control that threw may be gone (a disabled chip, a history row): focus goes
  // to the ← button once the result view is in place. Leaving the result: to the map.
  const focusAfter = useRef(false);
  useEffect(() => {
    const lost = document.activeElement === document.body || document.activeElement === null;
    if (view === "result" && focusAfter.current) {
      focusAfter.current = false;
      if (lost) againButton.current?.focus({ preventScroll: true });
    } else if (view === "aim" && leftResult.current && lost) container.current?.focus({ preventScroll: true });
  }, [view]);

  // The flight, in screen pixels: the shadow slides along the ground from `from` to `to` while
  // the dart rises over it and comes down (a parabola), turned along its path, larger when high.
  const fly = useCallback(async (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const element = dart.current, ground = shadow.current;
    if (!element || !ground || still()) return;
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const peak = clamp(length * 0.3, 50, 150), steps = 30;
    const points = Array.from({ length: steps + 1 }, (_, index) => {
      const at = index / steps, lift = 4 * peak * at * (1 - at), high = lift / peak;
      const x = from.x + (to.x - from.x) * at, y = from.y + (to.y - from.y) * at;
      const vx = to.x - from.x, vy = to.y - from.y - 4 * peak * (1 - 2 * at);
      return { x, y, lift, high, angle: Math.atan2(vx, -vy) * 180 / Math.PI };
    });
    const duration = clamp(480 + length * 0.9, 700, 1300);
    element.hidden = false; ground.hidden = false;
    await Promise.all([
      element.animate(points.map((p) => ({ transform: `translate(${p.x}px, ${p.y - p.lift}px) rotate(${p.angle}deg) scale(${1 + 0.55 * p.high})` })), { duration, easing: "linear" }).finished,
      ground.animate(points.map((p) => ({ transform: `translate(${p.x}px, ${p.y}px) scale(${1 - 0.55 * p.high})`, opacity: 0.5 - 0.3 * p.high })), { duration, easing: "linear" }).finished,
    ]).catch(() => {});
    element.hidden = true; ground.hidden = true;
  }, []);

  // The landing: the dart sticks (squashed, then its tail shakes), dust rings, a short shake of
  // the map. Then the result view zooms in.
  const impact = useCallback(async (to: { x: number; y: number }, angle: number) => {
    const element = stuck.current, ring = dust.current, frame = container.current;
    if (!element || !ring || still()) return;
    element.hidden = false; ring.hidden = false;
    const at = `translate(${to.x}px, ${to.y}px)`;
    const tilt = clamp(angle, -35, 35);
    frame?.animate([{ transform: "translate(0, 0)" }, { transform: "translate(0, 3px)" }, { transform: "translate(-2px, -1px)" }, { transform: "translate(1px, 1px)" }, { transform: "translate(0, 0)" }], { duration: 200, easing: "ease-out" });
    ring.animate([{ transform: `${at} scale(.3)`, opacity: 0.9 }, { transform: `${at} scale(1.6)`, opacity: 0 }], { duration: 520, easing: "cubic-bezier(.2,.7,.3,1)" });
    await element.animate([
      { transform: `${at} rotate(${tilt}deg) scale(1.08, .7)` },
      { transform: `${at} rotate(${tilt + 9}deg) scale(.96, 1.06)`, offset: 0.22 },
      { transform: `${at} rotate(${tilt - 6}deg) scale(1)`, offset: 0.45 },
      { transform: `${at} rotate(${tilt + 3}deg) scale(1)`, offset: 0.68 },
      { transform: `${at} rotate(${tilt}deg) scale(1)`, opacity: 1, offset: 0.85 },
      { transform: `${at} rotate(${tilt}deg) scale(1)`, opacity: 0 },
    ], { duration: 620, easing: "ease-out" }).finished.catch(() => {});
    element.hidden = true; ring.hidden = true;
  }, []);

  // A shot from the launcher at `aimed`: off the country's land it is a splash and a retry, or
  // (with that turned off) the nearest land. Aimed and random throws both fly this way.
  const shoot = useCallback(async (aimed: LatLng) => {
    const instance = map.current;
    if (!instance) return;
    instance.stop();
    mark("flying"); setCopied(false); setSplash(null);
    const onTarget = !!outline.current && onLand(aimed);
    const found = onTarget || sea ? aimed : nearestLand(aimed, onLand, outline.current);
    // On land by the simplified outline, then a few km inland so it is on the basemap's land too.
    const spot = found && (onTarget || !sea) ? settleInland(found, onLand, outline.current) : found;
    const lands = spot ?? aimed;
    const from = instance.project([aim.launch.longitude, aim.launch.latitude]), to = instance.project([lands.longitude, lands.latitude]);
    await fly(from, to);
    if (map.current !== instance) return;
    if (!spot || (!onTarget && sea)) {
      setSplash({ x: to.x, y: to.y, id: Date.now() });
      mark("ready");
      return;
    }
    await impact(to, Math.atan2(to.x - from.x, from.y - to.y) * 180 / Math.PI);
    if (map.current !== instance) return;
    landed(spot);
  }, [aim, onLand, sea, landed, mark, fly, impact]);

  // The aimed shot: somewhere in the landing circle around where the aim points.
  const fire = useCallback(() => {
    const state = aimState.current;
    const tip = aimSpot(aim.launch, state.bearing, reachAt(state.power, aim.reachKm));
    void shoot(scatter(tip, spreadKm(aim.reachKm, state.power, state.wobble, levelRef.current)));
  }, [aim, shoot]);

  // A throw at random (the only throw with reduced motion: no flight, it just lands).
  const throwRandom = useCallback(async () => {
    const instance = map.current;
    if (phaseRef.current !== "ready" || !instance) return;
    await shoot(randomSpot(box, onLand, Math.random, (points || []).filter((point) => !region || point.region === region)));
  }, [box, onLand, points, region, shoot]);
  useEffect(() => {
    if (!splash) return;
    const timer = setTimeout(() => setSplash(null), 2400);
    return () => clearTimeout(timer);
  }, [splash]);

  // Pull and release, anywhere on the map: press, drag back (the dart goes the other way, the
  // longer the farther), hold still to steady the circle, let go to shoot.
  const pullStart = (event: React.PointerEvent<HTMLDivElement>) => {
    const pulling = aimState.current;
    if (pulling.pulling && event.pointerId !== pulling.pointer) {
      Object.assign(pulling, { pulling: false, armed: false });
      setArmed(false); mark("ready");
      return;
    }
    if (!event.isPrimary || event.timeStamp === closedBy.current) return;
    if (view !== "aim" || calm || phaseRef.current !== "ready" || event.button !== 0) return;
    if ((event.target as HTMLElement).closest("button, a, .maplibregl-ctrl, .dart-hud")) return;
    const state = aimState.current, box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.setPointerCapture(event.pointerId);
    Object.assign(state, { pulling: true, armed: false, pointer: event.pointerId, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, wobble: 0.6, maxPull: clamp(Math.min(box.width, box.height) * 0.38, 110, 220) });
    setArmed(false);
    mark("charging");
  };
  const pullMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = aimState.current;
    if (!state.pulling || event.pointerId !== state.pointer) return;
    state.moved += Math.hypot(event.clientX - state.x, event.clientY - state.y);
    state.x = event.clientX; state.y = event.clientY;
    const pulled = pullAim(state.x - state.startX, state.y - state.startY, state.maxPull);
    if (pulled) { state.bearing = pulled.bearing; state.power = pulled.power; }
    if (!!pulled !== state.armed) { state.armed = !!pulled; setArmed(!!pulled); }
  };
  const pullEnd = (event: React.PointerEvent<HTMLDivElement>, shot: boolean) => {
    const state = aimState.current;
    if (!state.pulling || event.pointerId !== state.pointer) return;
    state.pulling = false;
    const go = shot && state.armed;
    state.armed = false; setArmed(false);
    if (go) fire(); else mark("ready");
  };

  // From a result: back to aiming. With reduced motion: a random throw.
  const press = useCallback(() => {
    if (view === "result") { backToAim(); return; }
    if (phaseRef.current !== "ready") return;
    if (calm) void throwRandom(); else fire();
  }, [view, calm, throwRandom, fire, backToAim]);

  // Keys: ←/→ turn the aim, ↑/↓ change the power (Shift: bigger steps), Space/Enter shoots (a
  // still hand: the smallest circle). Not while typing, in a dialog, or when another button or
  // link was reached with the keyboard (the key is that control's own). A button last clicked
  // with the pointer keeps focus, so Space still shoots instead of pressing it again.
  const clicked = useRef<Element | null>(null);
  useEffect(() => {
    const onPointer = (event: PointerEvent) => { clicked.current = (event.target as HTMLElement | null)?.closest("button, a") ?? null; };
    const free = (event: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return false;
      const target = event.target as HTMLElement | null;
      return !target?.closest("input, textarea, select, [contenteditable='true']");
    };
    const onDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") { clicked.current = null; return; }
      if (event.altKey || event.ctrlKey || event.metaKey || !free(event)) return;
      const state = aimState.current;
      const turn = { ArrowLeft: -1, ArrowRight: 1 }[event.key], push = { ArrowUp: 1, ArrowDown: -1 }[event.key];
      if ((turn || push) && view === "aim" && !calm && phaseRef.current === "ready") {
        const target = event.target as HTMLElement | null;
        if (target?.closest("button, a, summary") && target !== clicked.current) return;
        if (target?.closest(".split-panel__list")) return;
        event.preventDefault();
        if (turn) state.bearing = ((state.bearing + turn * (event.shiftKey ? 6 : 1.5) + 540) % 360) - 180;
        if (push) state.power = clamp(state.power + push * (event.shiftKey ? 0.1 : 0.025), 0, 1);
        state.wobble = 0;
        return;
      }
      if (event.key !== " " && event.key !== "Enter") return;
      const control = (event.target as HTMLElement | null)?.closest("button, a, summary");
      if (control && !(control === clicked.current && control.tagName === "BUTTON") && !control.matches(".dart-fire, .dart-back")) return;
      event.preventDefault();
      if (event.repeat) return;
      state.wobble = 0;
      press();
    };
    // Leaving the window mid-pull cancels the shot.
    const onBlur = () => {
      const state = aimState.current;
      if (!state.pulling) return;
      state.pulling = false; state.armed = false; setArmed(false);
      mark("ready");
    };
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onDown);
    window.addEventListener("blur", onBlur);
    return () => { window.removeEventListener("pointerdown", onPointer, true); window.removeEventListener("keydown", onDown); window.removeEventListener("blur", onBlur); };
  }, [press, view, calm, mark]);

  async function copyLink() {
    if (!current) return;
    const url = `${window.location.origin}${localizedPath("/dart", locale, query(current.spot))}`;
    try { await navigator.clipboard.writeText(url); setCopied(true); } catch { window.prompt(t("이 링크를 복사해 공유하세요"), url); }
  }
  const changeCountry = (next: CountryCode) => {
    if (next !== country) router.push(localizedPath("/dart", locale, next === "kr" ? {} : { country: next }));
  };

  // The nearest loaded event with a place ("서울특별시 종로구"), once the list has loaded.
  const nearestPlace = (found: DartResult) => {
    const list = posters[keyOf(found)];
    const first = Array.isArray(list) ? list.find((event) => event.region) : undefined;
    return first ? (first.district ? `${first.region} ${first.district}` : first.region) : "";
  };
  const headline = (found: DartResult) => {
    if (found.tier === "hit") return t("명중! 반경 10km에 행사 {count}개", { count: found.items.length });
    if (found.tier === "near") return t("근처에 행사 {count}개 (반경 {km}km)", { count: found.items.length, km: found.radiusKm });
    if (found.nearestMeters == null) return t("조건에 맞는 행사가 없어요");
    const place = nearestPlace(found), distance = formatDistance(found.nearestMeters);
    return place ? t("가장 가까운 행사는 {place}, {distance}", { place, distance }) : t("가장 가까운 행사까지 {distance}", { distance });
  };
  // The spot's name comes from the nearest event (once loaded); far from any, "허허벌판".
  const placeOf = (spot: LatLng, found: DartResult) => {
    if (found.tier === "empty") return t("허허벌판");
    const place = nearestPlace(found);
    if (!place) return `${Math.abs(spot.latitude).toFixed(2)}°${spot.latitude < 0 ? "S" : "N"} ${Math.abs(spot.longitude).toFixed(2)}°${spot.longitude < 0 ? "W" : "E"}`;
    return t("{place} 근처", { place });
  };
  // Phones fold the choices behind one button that says what is chosen.
  const choiceSummary = [t(countries[country].name), regionName, category ? t(CATEGORY_LABELS[category]) : "", weekend ? t("이번 주말") : ""].filter(Boolean).join(" · ");
  const showing = view === "result" && current && result;
  const fireLabel = phase === "loading" ? "불러오는 중…" : "던지기";

  return <div className="country-page country-page--split dart-page" data-view={view}>
    <section className="split-panel" aria-label={t("지도 다트 던지기")}>
      <div className="split-panel__top">
        <header className="home-masthead">
          {view === "result"
            ? <button ref={againButton} type="button" className="home-back dart-back" onClick={backToAim} aria-label={t("조준 화면으로 돌아가기")} title={t("조준 화면으로 돌아가기")}>{BACK_ICON}</button>
            : <Link className="home-back" href={localizedPath(backHref, locale)} onClick={(click) => { if (performance.now() - leftResult.current < 500) click.preventDefault(); }} aria-label={t("루크맵으로 돌아가기")} title={t("뒤로가기")}>{BACK_ICON}</Link>}
          <Link className="home-wordmark" href={localizedPath("/", locale)} aria-label={t("루크맵 홈")}>LukeMap<span className="home-brand-mark" aria-hidden="true">✳</span></Link>
        </header>
        <div className="dart-intro">
          <h1>{t("지도 다트 던지기")}</h1>
          <p>{t("다트가 꽂힌 곳 근처의 행사를 찾아요")}</p>
        </div>
        <button ref={panelButton} type="button" className="dart-choices-toggle" aria-expanded={panelOpen} aria-controls="dart-choices" disabled={busy} onClick={() => setPanelOpen((open) => !open)}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /><circle cx="16" cy="7" r="2" stroke="currentColor" strokeWidth="1.6" /><circle cx="10" cy="17" r="2" stroke="currentColor" strokeWidth="1.6" /></svg>
          <span>{choiceSummary}</span>
          <span className="dart-choices-toggle__count">{t("{count}개", { count: waiting.toLocaleString(locale) })}</span>
        </button>
        <div ref={panel} id="dart-choices" className="dart-choices" data-open={panelOpen || undefined}>
        <p className="dart-group-label">{t("찾을 행사")}</p>
        <CategoryChips value={category} counts={categoryCounts} disabled={busy} onChange={setCategory} />
        <div className="dart-options">
          <SelectChip display={t(countries[country].name)} aria-label={t("나라")} value={country} disabled={busy} onChange={(change) => changeCountry(change.target.value as CountryCode)}>
            {COUNTRY_CODES.map((code) => <option key={code} value={code}>{t(countries[code].name)}</option>)}
          </SelectChip>
          {country === "kr" && regions.length > 0 && <SelectChip display={regionName || t("전국")} active={!!region} aria-label={t("지역")} value={region} disabled={busy} onChange={(change) => { setRegion(change.target.value); change.target.blur(); }}>
            <option value="">{t("전국")}</option>
            {regions.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
          </SelectChip>}
          <button type="button" className={`dart-toggle${weekend ? " is-on" : ""}`} aria-pressed={weekend} disabled={busy} onClick={() => setWeekend((value) => !value)}>{t("이번 주말")}</button>
        </div>
        {!calm && <>
          <p className="dart-group-label" id="dart-settings-label">{t("게임 설정")}</p>
          <div className="dart-options" role="group" aria-labelledby="dart-settings-label">
            <SelectChip display={t("난이도: {level}", { level: t(LEVEL_LABELS[level]) })} active={level !== "normal"} aria-label={t("착지 원의 크기")} value={level} disabled={busy} onChange={(change) => { setLevel(change.target.value as Level); change.target.blur(); }}>
              {(Object.keys(LEVELS) as Level[]).map((value) => <option key={value} value={value}>{t(LEVEL_LABELS[value])}</option>)}
            </SelectChip>
            <SelectChip display={t("바다에 빠지면: {mode}", { mode: t(sea ? "다시 쏘기" : "가까운 땅에") })} active={!sea} aria-label={t("땅을 벗어났을 때")} value={sea ? "retry" : "land"} disabled={busy} onChange={(change) => { setSea(change.target.value === "retry"); change.target.blur(); }}>
              <option value="retry">{t("다시 쏘기")}</option>
              <option value="land">{t("가까운 땅에")}</option>
            </SelectChip>
          </div>
        </>}
        </div>
      </div>

      {showing ? <div className="split-panel__summary is-selection">
        <span><strong>{placeOf(current.spot, result)}</strong> · {headline(result)}</span>
        <button type="button" className="list-view__chip" onClick={() => void copyLink()}>{t(copied ? "링크를 복사했어요." : "링크 복사")}</button>
      </div> : <div className="split-panel__summary">
        <span>{t("행사 {count}개가 기다려요", { count: waiting.toLocaleString(locale) })}</span>
        {!calm && <button type="button" className="list-view__chip" disabled={phase !== "ready"} onClick={() => void throwRandom()}>{t("랜덤으로 던지기")}</button>}
      </div>}

      <p className="visually-hidden" aria-live="polite">{showing ? `${placeOf(current.spot, result)} · ${headline(result)}` : ""}</p>

      <div className="split-panel__list" tabIndex={-1}>
        {phase === "failed" ? <div className="split-panel__notice" role="alert"><p>{t("지도를 불러오지 못했어요.")}</p><button type="button" className="list-view__chip" onClick={() => window.location.reload()}>{t("다시 시도")}</button></div>
          : showing ? (events === null ? <p className="split-panel__notice" role="status">{t("불러오는 중…")}</p>
            : events === "failed" ? <p className="split-panel__notice" role="alert">{t("행사를 불러오지 못했어요.")}</p>
              : <>
                {result.tier === "empty" && events.length > 0 && <p className="dart-list-note">{t("가장 가까운 행사")}</p>}
                <div className="split-panel__rows">
                  {events.map((event) => <EventListItem key={event.id} event={event} via="dart" distance={formatDistance(result.items.find((item) => item.id === event.id)?.meters ?? 0)} />)}
                </div>
                {result.tier !== "empty" && result.items.length > SHOWN && <p className="dart-list-note">{t("가까운 순으로 {count}개만 보여요", { count: SHOWN })}</p>}
              </>)
            : <>
              {!calm && <ol className="dart-howto">
                <li>{t("지도를 누른 채 뒤로 당기세요. 당긴 반대쪽으로, 길게 당길수록 멀리 날아가요.")}</li>
                <li>{t("다트는 파란 원 안 어딘가에 꽂혀요. 손을 멈추고 기다리면 원이 작아져요.")}</li>
                <li>{t("놓으면 날아가요. 꽂힌 곳 근처의 행사를 보여줘요.")}</li>
                <li>{t("키보드: ←→ 방향, ↑↓ 세기, 스페이스바로 쏴요.")}</li>
              </ol>}
              {throws.length > 0 && <nav className="dart-history" aria-label={t("던진 기록")}>
                <h2>{t("던진 기록")}</h2>
                <ol>
                  {throws.map((item, index) => <li key={item.n}>
                    <button type="button" disabled={busy} onClick={() => { pushNext.current = true; setCopied(false); setShown(index); setView("result"); zoomTo(item.spot, results[index], true); }}>
                      <b>{item.n}</b>
                      <span>{placeOf(item.spot, results[index])}</span>
                      <em>{results[index].tier === "empty" ? "—" : t("{count}개", { count: results[index].items.length })}</em>
                    </button>
                  </li>)}
                </ol>
              </nav>}
            </>}
      </div>
    </section>

    <div className="split-map" onPointerDown={pullStart} onPointerMove={pullMove} onPointerUp={(up) => pullEnd(up, true)} onPointerCancel={(cancelled) => pullEnd(cancelled, false)} onLostPointerCapture={(lost) => pullEnd(lost, false)} onContextMenu={(menu) => { if (view === "aim") menu.preventDefault(); }}>
      <div ref={container} className="dart-map" aria-label={t("지도")} role="region" tabIndex={-1} />
      <div ref={shadow} className="dart-shadow" hidden aria-hidden="true" />
      <div ref={dart} className="dart-flying" hidden aria-hidden="true" dangerouslySetInnerHTML={{ __html: DART_SVG }} />
      <div ref={dust} className="dart-dust" hidden aria-hidden="true" />
      <div ref={stuck} className="dart-stuck" hidden aria-hidden="true" dangerouslySetInnerHTML={{ __html: DART_SVG }} />
      {splash && <div key={splash.id} className="dart-splash" style={{ left: splash.x, top: splash.y }} aria-hidden="true" />}
      {splash && <p className="dart-miss" role="status">{t("풍덩! 땅을 벗어났어요. 다시 쏴요")}</p>}
      {phase !== "failed" && <div className="dart-hud">
        {calm && view === "aim" && <button type="button" className="dart-fire" disabled={phase === "loading"} aria-disabled={phase === "flying" || undefined}
          onClick={() => press()}>
          {t(fireLabel)}
        </button>}
        {view === "aim" && <div className="dart-hud__row">
          <p className="dart-hud__hint">{t(calm ? "스페이스바를 눌러도 던져요" : phase === "loading" ? "불러오는 중…" : phase === "charging" ? (armed ? "손을 멈추면 원이 작아져요 · 놓으면 발사" : "뒤로 더 당겨요") : coarse ? "지도를 누른 채 뒤로 당겼다 놓으세요" : "지도를 끌어당겼다 놓거나 방향키 + 스페이스바")}</p>
          {!calm && <button type="button" className="dart-hud__random" disabled={phase !== "ready"} onClick={() => void throwRandom()}>{t("랜덤")}</button>}
        </div>}
      </div>}
    </div>
  </div>;
}
