"use client";
// "지도 다트 던지기" (.omc/plans/map-dart.md): aim and shoot a dart at the map, see what is around
// the spot. Laid out like a country page (list panel + map) with the site's own chips and rows.
// Aiming: the direction swings; pressing locks it, holding runs the power gauge, releasing shoots.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import type { FeatureCollection, Geometry } from "geojson";
import { geoContains } from "d3-geo";
import { COUNTRY_CODES, countries, type CountryCode } from "@/lib/countries";
import { CATEGORY_COLORS, CATEGORY_LABELS, type EventCategory } from "@/lib/event-categories";
import { aimSpot, boxAround, circleRing, dartResult, formatSpot, launchSetup, nearestLand, parseSpot, powerAt, randomSpot, reachAt, settleInland, swingAt, type Box, type DartResult, type LatLng } from "@/lib/dart";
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
// How fast the direction and the gauge go back and forth (a multiplier on their periods).
const SPEEDS = { slow: 1.6, normal: 1, fast: 0.6 } as const;
type Speed = keyof typeof SPEEDS;
const SPEED_LABELS: Record<Speed, string> = { slow: "느리게", normal: "보통", fast: "빠르게" };
const INK = "#222222", BLUE = "#1f5fd1";
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// The dart, pointing up (static markup, no user data). White flights with an ink edge, so it
// does not read as the blue "my location" arrow of map apps.
const DART_SVG = `<svg viewBox="0 0 24 60" width="24" height="60" aria-hidden="true"><path d="M12 0 14.6 14H9.4z" fill="${INK}"/><rect x="10.4" y="12" width="3.2" height="28" rx="1.6" fill="${INK}"/><path d="M12 37 20.5 53 12 48.5 3.5 53z" fill="#fff" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
// The launcher: a base, the arc the dart swings over (its range), and the dart on a pivot.
// 120×120 with the pivot in the middle, so the marker's centre is the launch point.
function launcherMarkup(swingDeg: number) {
  const r = 50, at = (deg: number) => `${(60 + r * Math.sin(deg * Math.PI / 180)).toFixed(1)} ${(60 - r * Math.cos(deg * Math.PI / 180)).toFixed(1)}`;
  return `<svg class="dart-launcher__arc" viewBox="0 0 120 120" width="120" height="120" aria-hidden="true"><path d="M${at(-swingDeg)} A${r} ${r} 0 0 1 ${at(swingDeg)}" fill="none" stroke="${INK}" stroke-opacity=".28" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round"/><ellipse cx="60" cy="61" rx="13" ry="5" fill="${INK}" fill-opacity=".22"/><circle cx="60" cy="60" r="4" fill="${INK}"/></svg><span class="dart-launcher__dart">${DART_SVG}</span>`;
}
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
  const [speed, setSpeed] = useState<Speed>("normal");
  // On: a dart off the land is a splash and a retry. Off: it moves to the nearest land.
  const [sea, setSea] = useState(true);
  const [throws, setThrows] = useState<Throw[]>([]);
  const [shown, setShown] = useState(-1);
  const [phase, setPhase] = useState<Phase>(points ? "loading" : "failed");
  // "aim": the whole area with the launcher; "result": zoomed in on a dart with its events.
  const [view, setView] = useState<"aim" | "result">("aim");
  const [splash, setSplash] = useState<{ x: number; y: number; id: number } | null>(null);
  // Reduced motion: no swinging aim; the button throws at random.
  const [calm, setCalm] = useState(false);
  // Events by the ids they were asked for ("failed" when the request failed).
  const [posters, setPosters] = useState<Record<string, FestivalEvent[] | "failed">>({});
  const [copied, setCopied] = useState(false);
  // Phones: the choices panel under the top bar.
  const [panelOpen, setPanelOpen] = useState(false);
  const panel = useRef<HTMLDivElement | null>(null);
  const panelButton = useRef<HTMLButtonElement | null>(null);
  // It closes on a tap outside it or Escape (focus back on its button).
  useEffect(() => {
    if (!panelOpen) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && !panel.current?.contains(target) && !panelButton.current?.contains(target)) setPanelOpen(false);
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
  const gauge = useRef<HTMLDivElement | null>(null);
  const fireButton = useRef<HTMLButtonElement | null>(null);
  const phaseRef = useRef<Phase>(phase);
  const mark = useCallback((next: Phase) => { phaseRef.current = next; setPhase(next); }, []);
  const aimState = useRef({ swingFrom: 0, bearing: 0, locked: 0, chargeFrom: 0, power: 0, aimed: true });
  const pace = SPEEDS[speed];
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
  useEffect(() => {
    if (!placedShared.current && phase !== "ready") return;
    const url = localizedPath("/dart", locale, query(view === "result" ? current?.spot ?? null : null));
    if (pushNext.current && view === "result") {
      pushNext.current = false;
      if (!pushed.current) { window.history.pushState(null, "", url); pushed.current = true; return; }
    }
    window.history.replaceState(null, "", url);
  }, [query, current, view, phase, locale]);
  useEffect(() => {
    const onPop = () => {
      if (!pushed.current) return;
      pushed.current = false;
      setView("aim");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  // Back to aiming: through the history entry when there is one.
  const backToAim = useCallback(() => {
    if (pushed.current) window.history.back();
    else setView("aim");
  }, []);

  useEffect(() => { setCalm(still()); }, []);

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
        instance.addLayer({ id: "aim-line", type: "line", source: "aim", filter: ["==", ["geometry-type"], "LineString"], layout: { "line-cap": "round" }, paint: { "line-color": INK, "line-width": 2.5, "line-dasharray": [1, 2.2], "line-opacity": 0.7 } });
        instance.addLayer({ id: "aim-tip", type: "circle", source: "aim", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 7, "circle-color": "#ffffff", "circle-stroke-color": BLUE, "circle-stroke-width": 3 } });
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
    if (!source || phase === "loading") return;
    const showing = view === "result";
    const hits = new Set(showing && result && result.tier !== "empty" ? result.items.map((item) => item.id) : []);
    source.setData({ type: "FeatureCollection", features: active.map((point) => ({ type: "Feature", properties: { category: point.category, hit: hits.has(point.id) }, geometry: { type: "Point", coordinates: [point.longitude, point.latitude] } })) });
    const rings = map.current?.getSource("rings") as GeoJSONSource | undefined;
    rings?.setData({ type: "FeatureCollection", features: current && showing ? [50, 30, 10].map((km) => ({ type: "Feature", properties: { km }, geometry: { type: "Polygon", coordinates: [circleRing(current.spot, km)] } })) : [] });
  }, [active, current, result, view, phase]);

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
      padding: { top: Math.min(60, height / 6), bottom: Math.min(76, height * 0.3), left: side, right: side }, duration: animate && !still() ? 1600 : 0, maxZoom: 12,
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

  // The launcher swings, the dashed line shows where the dart would go; while charging the
  // direction is locked and the line follows the power gauge. Drawn outside React, every frame.
  useEffect(() => {
    const lib = libRef.current, instance = map.current;
    if (!mapReady || view !== "aim" || calm || !lib || !instance) return;
    const element = document.createElement("div");
    element.className = "dart-launcher";
    element.innerHTML = launcherMarkup(aim.swingDeg);
    const marker = new lib.Marker({ element }).setLngLat([aim.launch.longitude, aim.launch.latitude]).addTo(instance);
    const state = aimState.current;
    state.swingFrom = performance.now();
    let frame = 0, drawn = "";
    const tick = () => {
      const now = performance.now(), at = phaseRef.current;
      const held = at === "charging" || at === "flying";
      state.bearing = held ? state.locked : swingAt(now - state.swingFrom, aim.swingDeg, 1900 * pace);
      if (at === "charging") state.power = powerAt(now - state.chargeFrom, 1300 * pace);
      const power = held ? state.power : 0.28;
      const shown = at !== "flying" || state.aimed;
      const key = `${at}|${state.bearing}|${power}|${shown}`;
      if (key !== drawn) {
        drawn = key;
        const tip = aimSpot(aim.launch, state.bearing, reachAt(power, aim.reachKm));
        const svg = element.querySelector<HTMLElement>(".dart-launcher__dart");
        if (svg) svg.style.transform = `rotate(${state.bearing}deg)`;
        element.style.visibility = at === "flying" ? "hidden" : "";
        (instance.getSource("aim") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: !shown ? [] : [
          { type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: [[aim.launch.longitude, aim.launch.latitude], [tip.longitude, tip.latitude]] } },
          ...(held ? [{ type: "Feature" as const, properties: {}, geometry: { type: "Point" as const, coordinates: [tip.longitude, tip.latitude] } }] : []),
        ] });
        if (gauge.current) gauge.current.style.transform = `scaleX(${held ? state.power : 0})`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      marker.remove();
      (instance.getSource("aim") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: [] });
    };
  }, [mapReady, view, calm, aim, pace]);

  const landed = useCallback((spot: LatLng) => {
    pushNext.current = true;
    setView("result");
    zoomTo(spot, place(spot), true);
    mark("ready");
    // The control that threw may be gone (a disabled chip, a history row): keep focus on the button.
    requestAnimationFrame(() => { if (document.activeElement === document.body) fireButton.current?.focus({ preventScroll: true }); });
  }, [zoomTo, place, mark]);

  // A throw at random (also the only throw with reduced motion): the dart drops in from above.
  const throwRandom = useCallback(async () => {
    const instance = map.current, element = dart.current;
    if (phaseRef.current !== "ready" || !instance) return;
    aimState.current.aimed = false;
    mark("flying"); setCopied(false); setSplash(null);
    const spot = settleInland(randomSpot(box, onLand, Math.random, (points || []).filter((point) => !region || point.region === region)), onLand, outline.current);
    if (element && !still()) {
      const target = instance.project([spot.longitude, spot.latitude]);
      element.hidden = false;
      await element.animate([
        { transform: `translate(${target.x}px, ${target.y - 260}px) rotate(180deg) scale(2.2)`, opacity: 0 },
        { transform: `translate(${target.x}px, ${target.y - 130}px) rotate(180deg) scale(1.6)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${target.x}px, ${target.y}px) rotate(180deg) scale(1)`, opacity: 1 },
      ], { duration: 650, easing: "cubic-bezier(.4,0,.8,.4)" }).finished.catch(() => {});
      element.hidden = true;
    }
    if (map.current !== instance) return;
    landed(spot);
  }, [box, onLand, points, region, landed, mark]);

  // The aimed shot: an arc from the launcher to where direction and power point. Off the
  // country's land it is a splash and a retry, or (with that turned off) the nearest land.
  const fire = useCallback(async (power: number) => {
    const instance = map.current, element = dart.current, state = aimState.current;
    if (!instance) return;
    state.power = power; state.aimed = true;
    instance.stop();
    mark("flying"); setCopied(false); setSplash(null);
    const aimed = aimSpot(aim.launch, state.locked, reachAt(power, aim.reachKm));
    const onTarget = !!outline.current && onLand(aimed);
    const found = onTarget || sea ? aimed : nearestLand(aimed, onLand, outline.current);
    // On land by the simplified outline, then a few km inland so it is on the basemap's land too.
    const spot = found && (onTarget || !sea) ? settleInland(found, onLand, outline.current) : found;
    const lands = spot ?? aimed;
    const from = instance.project([aim.launch.longitude, aim.launch.latitude]), to = instance.project([lands.longitude, lands.latitude]);
    if (element) {
      const length = Math.hypot(to.x - from.x, to.y - from.y), height = Math.min(110, length * 0.22), steps = 24;
      const frames = Array.from({ length: steps + 1 }, (_, index) => {
        const at = index / steps, lift = Math.sin(Math.PI * at) * height;
        const vx = to.x - from.x, vy = to.y - from.y - Math.PI * Math.cos(Math.PI * at) * height;
        return { transform: `translate(${from.x + (to.x - from.x) * at}px, ${from.y + (to.y - from.y) * at - lift}px) rotate(${Math.atan2(vx, -vy) * 180 / Math.PI}deg) scale(${1 + Math.sin(Math.PI * at) * 0.8})` };
      });
      element.hidden = false;
      await element.animate(frames, { duration: Math.max(600, Math.min(1200, 450 + length * 0.9)), easing: "linear" }).finished.catch(() => {});
      element.hidden = true;
    }
    if (map.current !== instance) return;
    if (!spot || (!onTarget && sea)) {
      setSplash({ x: to.x, y: to.y, id: Date.now() });
      state.swingFrom = performance.now();
      mark("ready");
      return;
    }
    landed(spot);
  }, [aim, onLand, sea, landed, mark]);
  useEffect(() => {
    if (!splash) return;
    const timer = setTimeout(() => setSplash(null), 2400);
    return () => clearTimeout(timer);
  }, [splash]);

  // Press: lock the direction and start the gauge (from a result: back to aiming). Release: shoot.
  const press = useCallback(() => {
    if (view === "result") { backToAim(); return; }
    if (phaseRef.current !== "ready") return;
    if (calm) { void throwRandom(); return; }
    const state = aimState.current;
    state.locked = state.bearing; state.chargeFrom = performance.now(); state.power = 0;
    mark("charging");
  }, [view, calm, throwRandom, mark, backToAim]);
  const cancel = useCallback(() => {
    if (phaseRef.current !== "charging") return;
    aimState.current.swingFrom = performance.now();
    mark("ready");
  }, [mark]);
  const release = useCallback(() => {
    if (phaseRef.current !== "charging") return;
    void fire(powerAt(performance.now() - aimState.current.chargeFrom, 1300 * pace));
  }, [fire, pace]);

  // Space / Enter: hold and release like the button, unless typing, a dialog is open, or another
  // button or link was reached with the keyboard (then the key is that control's own). A button
  // last clicked with the pointer keeps focus, so Space still shoots instead of pressing it again.
  const clicked = useRef<Element | null>(null);
  useEffect(() => {
    const onPointer = (event: PointerEvent) => { clicked.current = (event.target as HTMLElement | null)?.closest("button, a") ?? null; };
    const ours = (event: KeyboardEvent) => {
      if (event.key !== " " && event.key !== "Enter") return false;
      if (document.querySelector("dialog[open]")) return false;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return false;
      const control = target?.closest("button, a, summary");
      return !control || (control === clicked.current && control.tagName === "BUTTON") || control.classList.contains("dart-fire");
    };
    const onDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") { clicked.current = null; return; }
      if (event.altKey || event.ctrlKey || event.metaKey || !ours(event)) return;
      event.preventDefault();
      if (!event.repeat) press();
    };
    const onUp = (event: KeyboardEvent) => {
      if (phaseRef.current !== "charging" || (event.key !== " " && event.key !== "Enter")) return;
      event.preventDefault();
      release();
    };
    // Leaving the window mid-charge cancels the shot.
    const onBlur = () => cancel();
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => { window.removeEventListener("pointerdown", onPointer, true); window.removeEventListener("keydown", onDown); window.removeEventListener("keyup", onUp); window.removeEventListener("blur", onBlur); };
  }, [press, release, cancel]);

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
  const fireLabel = phase === "loading" ? "불러오는 중…" : view === "result" ? "다시 던지기" : calm ? "던지기" : phase === "charging" ? "놓으면 발사!" : "꾹 눌러서 쏘기";

  return <div className="country-page country-page--split dart-page" data-view={view}>
    <section className="split-panel" aria-label={t("지도 다트 던지기")}>
      <div className="split-panel__top">
        <header className="home-masthead">
          <Link className="home-back" href={localizedPath(backHref, locale)} aria-label={t("루크맵으로 돌아가기")} title={t("뒤로가기")}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true"><path d="m14 6-6 6 6 6M8 12h11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </Link>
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
            <SelectChip display={t("속도: {speed}", { speed: t(SPEED_LABELS[speed]) })} active={speed !== "normal"} aria-label={t("왔다 갔다 하는 속도")} value={speed} disabled={busy} onChange={(change) => { setSpeed(change.target.value as Speed); change.target.blur(); }}>
              {(Object.keys(SPEEDS) as Speed[]).map((value) => <option key={value} value={value}>{t(SPEED_LABELS[value])}</option>)}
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
        <span aria-live="polite"><strong>{placeOf(current.spot, result)}</strong> · {headline(result)}</span>
        <button type="button" className="list-view__chip" onClick={() => void copyLink()}>{t(copied ? "링크를 복사했어요." : "링크 복사")}</button>
      </div> : <div className="split-panel__summary">
        <span aria-live="polite">{t("행사 {count}개가 기다려요", { count: waiting.toLocaleString(locale) })}</span>
        {!calm && <button type="button" className="list-view__chip" disabled={phase !== "ready"} onClick={() => void throwRandom()}>{t("랜덤으로 던지기")}</button>}
      </div>}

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
                <li>{t("다트가 좌우로 움직여요. 버튼이나 스페이스바를 누르면 방향이 정해져요.")}</li>
                <li>{t("누르고 있는 동안 세기가 오르내려요.")}</li>
                <li>{t("놓으면 날아가요. 꽂힌 곳 근처의 행사를 보여줘요.")}</li>
              </ol>}
              {throws.length > 0 && <nav className="dart-history" aria-label={t("던진 기록")}>
                <h2>{t("던진 기록")}</h2>
                <ol>
                  {throws.map((item, index) => <li key={item.n}>
                    <button type="button" disabled={busy} onClick={() => { pushNext.current = true; setShown(index); setView("result"); zoomTo(item.spot, results[index], true); }}>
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

    <div className="split-map">
      <div ref={container} className="dart-map" aria-label={t("지도")} role="region" />
      <div ref={dart} className="dart-flying" hidden aria-hidden="true" dangerouslySetInnerHTML={{ __html: DART_SVG }} />
      {splash && <div key={splash.id} className="dart-splash" style={{ left: splash.x, top: splash.y }} aria-hidden="true" />}
      {splash && <p className="dart-miss" role="status">{t("풍덩! 땅을 벗어났어요. 다시 쏴요")}</p>}
      {phase !== "failed" && <div className={`dart-hud${phase === "charging" ? " is-charging" : ""}`}>
        {view === "aim" && !calm && <div className="dart-gauge" aria-hidden="true"><div ref={gauge} className="dart-gauge__fill" /></div>}
        <button ref={fireButton} type="button" className="dart-fire" disabled={phase === "loading"} aria-disabled={phase === "flying" || undefined}
          onPointerDown={(down) => { if (down.button !== 0) return; if (view === "aim") down.currentTarget.setPointerCapture(down.pointerId); press(); }}
          onPointerUp={release} onPointerCancel={cancel} onContextMenu={(menu) => menu.preventDefault()}>
          {t(fireLabel)}
        </button>
        {view === "aim" && <div className="dart-hud__row">
          <p className="dart-hud__hint">{t(calm ? "스페이스바를 눌러도 던져요" : phase === "charging" ? "방향 고정! 세기를 보고 놓으세요" : "누르면 방향 고정 · 놓으면 발사")}</p>
          {!calm && <button type="button" className="dart-hud__random" disabled={phase !== "ready"} onClick={() => void throwRandom()}>{t("랜덤")}</button>}
        </div>}
      </div>}
    </div>
  </div>;
}
