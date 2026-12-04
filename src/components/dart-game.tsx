"use client";
// "지도 다트 던지기" (.omc/plans/map-dart.md): aim and shoot a dart at the map, see what is around
// the spot. One full screen, big type and Space to shoot, so a group can play on one screen.
// Aiming: the direction swings; pressing locks it, holding runs the power gauge, releasing shoots.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import type { FeatureCollection, Geometry } from "geojson";
import { geoContains } from "d3-geo";
import { COUNTRY_CODES, countries, type CountryCode } from "@/lib/countries";
import { CATEGORY_COLORS, CATEGORY_LABELS } from "@/lib/event-categories";
import { aimSpot, boxAround, circleRing, cleanPlayers, dartResult, formatSpot, launchSetup, parseSpot, powerAt, randomSpot, reachAt, swingAt, type Box, type DartResult, type LatLng } from "@/lib/dart";
import { discoveryDateRange, emptyDiscoveryFilters } from "@/lib/discovery-filters";
import { eventDate, eventPath, type FestivalEvent } from "@/lib/events";
import { formatDistance } from "@/lib/nearby";
import { BASEMAP_BACKGROUND, BASEMAP_GLYPHS, BASEMAP_SOURCE, LOCAL_IDEOGRAPH_FONTS, basemapLayers, basemapSource, fadeOut } from "@/lib/map-style";
import { fallBackToOriginal, posterSrc } from "@/lib/poster-image";
import { localizedPath } from "@/lib/seo";
import type { DartEventPoint } from "@/lib/event-repository";
import { useTranslations } from "./language-provider";
import { EventPosterDialog } from "./event-poster-dialog";

type Category = "" | "festival" | "exhibition" | "performance";
/** A dart: where it landed and who threw it. What is around it follows the current choices. */
type Throw = { n: number; player: string; spot: LatLng };
const SHOWN = 8;
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
type Phase = "loading" | "ready" | "charging" | "flying" | "failed";
// The dart, pointing up (static markup, no user data): also the launcher on the map.
const DART_SVG = '<svg viewBox="0 0 28 64" width="28" height="64" aria-hidden="true"><path d="M14 0 17.5 15h-7z" fill="#39424f"/><rect x="12" y="13" width="4" height="26" rx="2" fill="#ff6a3d"/><rect x="12.6" y="36" width="2.8" height="14" fill="#39424f"/><path d="M14 44 25 60l-11-5-11 5z" fill="#e4387a"/></svg>';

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
  const [players, setPlayers] = useState<string[]>([]);
  const [turnIndex, setTurnIndex] = useState(0);
  const [playersOpen, setPlayersOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [throws, setThrows] = useState<Throw[]>([]);
  const [shown, setShown] = useState(-1);
  const [phase, setPhase] = useState<Phase>(points ? "loading" : "failed");
  // "aim": the whole area with the launcher; "result": zoomed in on a dart with its card.
  const [view, setView] = useState<"aim" | "result">("aim");
  const [splash, setSplash] = useState<{ x: number; y: number; id: number } | null>(null);
  // Reduced motion: no swinging aim; the button throws at random as before.
  const [calm, setCalm] = useState(false);
  // Posters by the ids they were asked for ("failed" when the request failed).
  const [posters, setPosters] = useState<Record<string, FestivalEvent[] | "failed">>({});
  const [detail, setDetail] = useState<FestivalEvent | null>(null);
  const [copied, setCopied] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const container = useRef<HTMLDivElement | null>(null);
  const dart = useRef<HTMLDivElement | null>(null);
  const heading = useRef<HTMLHeadingElement | null>(null);
  const map = useRef<MapLibreMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const libRef = useRef<typeof import("maplibre-gl") | null>(null);
  const outline = useRef<Geometry | null>(null);
  const opener = useRef<HTMLAnchorElement | null>(null);
  const placedShared = useRef(false);
  // Set when a shared spot is placed: the aim fit queued in the same commit is skipped.
  const skipFit = useRef(false);
  const gauge = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<Phase>(phase);
  const mark = useCallback((next: Phase) => { phaseRef.current = next; setPhase(next); }, []);
  const aimState = useRef({ swingFrom: 0, bearing: 0, locked: 0, chargeFrom: 0, power: 0 });
  const flying = phase === "flying" || phase === "charging";
  const mapReady = phase !== "loading" && phase !== "failed";

  // Events that count: the chosen kind and, with "이번 주말", those on that weekend.
  const active = useMemo(() => {
    const range = weekend ? discoveryDateRange({ ...emptyDiscoveryFilters, when: "weekend" }, country) : null;
    return (points || []).filter((point) => (!category || point.category === category)
      && (!range || ((point.startDate || "0000-00-00") <= range.to && (point.endDate || point.startDate || "9999-12-31") >= range.from)));
  }, [points, category, weekend, country]);
  // Where darts land: the 시·도's events (Korea), the area with events (France: Paris), else the country.
  const box: Box = useMemo(() => {
    const all = points || [];
    if (region) return boxAround(all.filter((point) => point.region === region), 8) ?? countries[country].bounds as Box;
    if (country === "fr") return boxAround(all, 15) ?? countries.fr.bounds as Box;
    return countries[country].bounds as Box;
  }, [points, region, country]);
  const aim = useMemo(() => launchSetup(box), [box]);
  const regionName = regions.find((item) => item.code === region)?.name || "";
  const waiting = region ? active.filter((point) => point.region === region).length : active.length;

  // Results follow the current choices, so the card, the map dots and a shared link always agree.
  const results = useMemo(() => throws.map((item) => dartResult(active, item.spot)), [throws, active]);
  const current = shown >= 0 ? throws[shown] : null;
  const result: DartResult | null = shown >= 0 ? results[shown] : null;
  const posterKey = result ? result.items.slice(0, SHOWN).map((item) => item.id).join(",") : "";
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

  // The URL keeps the choices (and the shown spot), so a game can be shared or reloaded.
  // A shared spot stays in it until it has been placed.
  const query = useCallback((spot: LatLng | null) => ({
    country: country === "kr" ? undefined : country, region: region || undefined, category: category || undefined,
    when: weekend ? "weekend" : undefined, at: spot ? formatSpot(spot) : undefined,
  }), [country, region, category, weekend]);
  useEffect(() => {
    if (!placedShared.current && phase !== "ready") return;
    window.history.replaceState(null, "", localizedPath("/dart", locale, query(view === "result" ? current?.spot ?? null : null)));
  }, [query, current, view, phase, locale]);

  useEffect(() => {
    setCalm(still());
    setCanFullscreen(!!document.documentElement.requestFullscreen);
    const onChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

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
      instance.addControl(new lib.AttributionControl({ compact: true }), "bottom-right");
      instance.on("load", () => {
        if (!instance) return;
        // Detailed basemap (roads, water, names); if its tiles fail, land and outline remain.
        try {
          instance.addSource(BASEMAP_SOURCE, basemapSource);
          for (const layer of basemapLayers(locale)) instance.addLayer(layer);
          instance.setPaintProperty("space", "background-color", BASEMAP_BACKGROUND);
          instance.setPaintProperty("land-fill", "fill-opacity", fadeOut(1));
        } catch (error) { console.error(error); }
        // The outline files are simplified, so the line fades out close up.
        instance.addLayer({ id: "outline", type: "line", source: "outline", paint: { "line-color": "#d9480f", "line-width": 2, "line-opacity": ["interpolate", ["linear"], ["zoom"], 6, 0.7, 8, 0] } });
        instance.addSource("rings", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        instance.addLayer({ id: "ring-fill", type: "fill", source: "rings", filter: ["==", ["get", "km"], 10], paint: { "fill-color": "#e8590c", "fill-opacity": 0.08 } });
        instance.addLayer({ id: "ring-line", type: "line", source: "rings", paint: { "line-color": "#e8590c", "line-width": 2, "line-dasharray": [2, 2], "line-opacity": ["match", ["get", "km"], 10, 0.9, 30, 0.6, 0.4] } });
        instance.addSource("aim", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        instance.addLayer({ id: "aim-line", type: "line", source: "aim", filter: ["==", ["geometry-type"], "LineString"], layout: { "line-cap": "round" }, paint: { "line-color": "#1c2433", "line-width": 4, "line-dasharray": [0.6, 1.6], "line-opacity": 0.75 } });
        instance.addLayer({ id: "aim-tip", type: "circle", source: "aim", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 9, "circle-color": "#ff6a3d", "circle-stroke-color": "#ffffff", "circle-stroke-width": 3 } });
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
    const hits = new Set(result && result.tier !== "empty" ? result.items.map((item) => item.id) : []);
    source.setData({ type: "FeatureCollection", features: active.map((point) => ({ type: "Feature", properties: { category: point.category, hit: hits.has(point.id) }, geometry: { type: "Point", coordinates: [point.longitude, point.latitude] } })) });
    const rings = map.current?.getSource("rings") as GeoJSONSource | undefined;
    rings?.setData({ type: "FeatureCollection", features: current && view === "result" ? [50, 30, 10].map((km) => ({ type: "Feature", properties: { km }, geometry: { type: "Polygon", coordinates: [circleRing(current.spot, km)] } })) : [] });
  }, [active, current, result, view, phase]);

  // Pins: every dart of this game, numbered (and named), the shown one on top.
  useEffect(() => {
    const lib = libRef.current, instance = map.current;
    if (!lib || !instance) return;
    for (const marker of markers.current) marker.remove();
    markers.current = throws.map((item, index) => {
      const element = document.createElement("div");
      element.className = `dart-pin${view === "result" && index === shown ? " is-current" : ""}`;
      const label = document.createElement("span");
      label.textContent = item.player ? `${item.n} ${item.player}` : String(item.n);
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
    const reach = found.tier === "empty" && found.nearestMeters ? Math.min(found.nearestMeters / 1000 + 5, 400) : found.radiusKm;
    const ring = circleRing(spot, reach, 16);
    const lngs = ring.map((point) => point[0]), lats = ring.map((point) => point[1]);
    const { clientWidth: width, clientHeight: height } = instance.getContainer();
    // Room for the result card (left on wide screens, bottom on phones), never more than the map.
    const padding = width > 900
      ? { top: Math.min(120, height / 4), bottom: Math.min(60, height / 8), left: Math.min(460, width / 2), right: Math.min(300, width / 5) }
      : { top: Math.min(130, height / 4), bottom: Math.min(Math.round(height * 0.5), Math.max(0, height - 130 - 120)), left: 30, right: 30 };
    instance.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], {
      padding, duration: animate && !still() ? 1800 : 0, maxZoom: 12,
    });
  }, []);

  const place = useCallback((spot: LatLng, player: string) => {
    const n = throws.length + 1;
    setThrows((list) => [...list, { n, player, spot }]);
    setShown(n - 1);
    return dartResult(active, spot);
  }, [active, throws.length]);

  // A shared link's spot is the first dart.
  useEffect(() => {
    if (phase !== "ready" || placedShared.current) return;
    placedShared.current = true;
    const spot = parseSpot(initial.at, countries[country].bounds as Box);
    if (spot) { skipFit.current = true; setView("result"); zoomTo(spot, place(spot, ""), false); }
  }, [phase, initial.at, country, place, zoomTo]);

  // Aim view: the whole landing area with the launcher below it.
  const fitAim = useCallback((animate: boolean) => {
    const instance = map.current;
    if (!instance) return;
    const { clientHeight: height } = instance.getContainer();
    instance.stop();
    instance.fitBounds([[box[0], aim.launch.latitude], [box[2], box[3]]], {
      padding: { top: Math.min(120, height / 5), bottom: Math.min(290, height * 0.4), left: 30, right: 30 }, duration: animate && !still() ? 700 : 0,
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
    element.innerHTML = DART_SVG;
    const marker = new lib.Marker({ element }).setLngLat([aim.launch.longitude, aim.launch.latitude]).addTo(instance);
    const state = aimState.current;
    state.swingFrom = performance.now();
    let frame = 0, drawn = "";
    const tick = () => {
      const now = performance.now(), current = phaseRef.current;
      const held = current === "charging" || current === "flying";
      state.bearing = held ? state.locked : swingAt(now - state.swingFrom, aim.swingDeg);
      if (current === "charging") state.power = powerAt(now - state.chargeFrom);
      const power = held ? state.power : 0.28;
      const key = `${current}|${state.bearing}|${power}`;
      if (key === drawn) { frame = requestAnimationFrame(tick); return; }
      drawn = key;
      const tip = aimSpot(aim.launch, state.bearing, reachAt(power, aim.reachKm));
      const svg = element.firstElementChild as HTMLElement | null;
      if (svg) svg.style.transform = `rotate(${state.bearing}deg)`;
      element.style.visibility = current === "flying" ? "hidden" : "";
      (instance.getSource("aim") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: [
        { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[aim.launch.longitude, aim.launch.latitude], [tip.longitude, tip.latitude]] } },
        ...(held ? [{ type: "Feature" as const, properties: {}, geometry: { type: "Point" as const, coordinates: [tip.longitude, tip.latitude] } }] : []),
      ] });
      if (gauge.current) gauge.current.style.transform = `scaleX(${current === "charging" || current === "flying" ? state.power : 0})`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      marker.remove();
      (instance.getSource("aim") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: [] });
    };
  }, [mapReady, view, calm, aim]);

  const turn = players.length ? players[turnIndex % players.length] : "";
  const landed = useCallback((spot: LatLng) => {
    setView("result");
    zoomTo(spot, place(spot, turn), true);
    if (turn) setTurnIndex((index) => index + 1);
    mark("ready");
    // Keyboard users land on the result; Space goes back to aiming from there.
    if (!document.activeElement || document.activeElement === document.body || (document.activeElement as HTMLElement).closest(".dart-hud")) {
      requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
    }
  }, [zoomTo, place, turn, mark]);

  // A throw at random (also the only throw with reduced motion): the dart flies in from the corner.
  const throwRandom = useCallback(async () => {
    const instance = map.current, element = dart.current;
    if (phaseRef.current !== "ready" || !instance) return;
    mark("flying"); setCopied(false); setSplash(null);
    const spot = randomSpot(box, onLand, Math.random, (points || []).filter((point) => !region || point.region === region));
    const quick = still();
    if (element && !quick) {
      const target = instance.project([spot.longitude, spot.latitude]);
      const rect = instance.getContainer().getBoundingClientRect();
      element.hidden = false;
      await element.animate([
        { transform: `translate(${rect.width + 60}px, ${rect.height + 60}px) rotate(-45deg) scale(2.6)` },
        { transform: `translate(${target.x}px, ${target.y}px) rotate(-45deg) scale(1)` },
      ], { duration: 850, easing: "cubic-bezier(.25,.8,.35,1)" }).finished.catch(() => {});
      element.hidden = true;
    }
    if (map.current !== instance) return;
    landed(spot);
  }, [box, onLand, points, region, landed, mark]);

  // The aimed shot: an arc from the launcher to where direction and power point. Off the
  // country's land it is a splash, and the same player shoots again.
  const fire = useCallback(async (power: number) => {
    const instance = map.current, element = dart.current, state = aimState.current;
    if (!instance) return;
    state.power = power;
    instance.stop();
    mark("flying"); setCopied(false); setSplash(null);
    const spot = aimSpot(aim.launch, state.locked, reachAt(power, aim.reachKm));
    const from = instance.project([aim.launch.longitude, aim.launch.latitude]), to = instance.project([spot.longitude, spot.latitude]);
    if (element) {
      const length = Math.hypot(to.x - from.x, to.y - from.y), height = Math.min(110, length * 0.22), steps = 24;
      const frames = Array.from({ length: steps + 1 }, (_, index) => {
        const at = index / steps, lift = Math.sin(Math.PI * at) * height;
        const vx = to.x - from.x, vy = to.y - from.y - Math.PI * Math.cos(Math.PI * at) * height;
        return { transform: `translate(${from.x + (to.x - from.x) * at}px, ${from.y + (to.y - from.y) * at - lift}px) rotate(${Math.atan2(vx, -vy) * 180 / Math.PI}deg) scale(${1 + Math.sin(Math.PI * at) * 0.9})` };
      });
      element.hidden = false;
      await element.animate(frames, { duration: Math.max(650, Math.min(1300, 500 + length * 0.9)), easing: "linear" }).finished.catch(() => {});
      element.hidden = true;
    }
    if (map.current !== instance) return;
    if (!outline.current || !onLand(spot)) {
      setSplash({ x: to.x, y: to.y, id: Date.now() });
      state.swingFrom = performance.now();
      mark("ready");
      return;
    }
    landed(spot);
  }, [aim, onLand, landed, mark]);
  useEffect(() => {
    if (!splash) return;
    const timer = setTimeout(() => setSplash(null), 2600);
    return () => clearTimeout(timer);
  }, [splash]);

  // Press: lock the direction and start the gauge (from a result: back to aiming). Release: shoot.
  const press = useCallback(() => {
    if (view === "result") { setView("aim"); return; }
    if (phaseRef.current !== "ready") return;
    if (calm) { void throwRandom(); return; }
    const state = aimState.current;
    state.locked = state.bearing; state.chargeFrom = performance.now(); state.power = 0;
    mark("charging");
  }, [view, calm, throwRandom, mark]);
  const cancel = useCallback(() => {
    if (phaseRef.current !== "charging") return;
    aimState.current.swingFrom = performance.now();
    mark("ready");
  }, [mark]);
  const release = useCallback(() => {
    if (phaseRef.current !== "charging") return;
    void fire(powerAt(performance.now() - aimState.current.chargeFrom));
  }, [fire]);

  // Space / Enter: hold and release like the button (presenter friendly), unless typing, a dialog
  // is open, or another button or link was reached with the keyboard (then the key is that
  // control's own). A control last clicked with the pointer keeps focus, so Space still shoots.
  const clicked = useRef<Element | null>(null);
  useEffect(() => {
    const onPointer = (event: PointerEvent) => { clicked.current = (event.target as HTMLElement | null)?.closest("button, a") ?? null; };
    const ours = (event: KeyboardEvent) => {
      if (event.key !== " " && event.key !== "Enter") return false;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true'], dialog")) return false;
      const control = target?.closest("button, a");
      return !control || (control === clicked.current && control.tagName === "BUTTON") || control.classList.contains("dart-fire");
    };
    const onDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") { clicked.current = null; return; }
      if (detail || event.altKey || event.ctrlKey || event.metaKey || !ours(event)) return;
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
  }, [detail, press, release, cancel]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const changePlayers = (next: string[]) => { setPlayers(next); setTurnIndex(0); };
  const addPlayer = () => {
    changePlayers(cleanPlayers([...players, ...draft.split(",")]));
    setDraft("");
  };
  async function copyLink() {
    if (!current) return;
    const url = `${window.location.origin}${localizedPath("/dart", locale, query(current.spot))}`;
    try { await navigator.clipboard.writeText(url); setCopied(true); } catch { window.prompt(t("이 링크를 복사해 공유하세요"), url); }
  }
  const changeCountry = (next: CountryCode) => {
    if (next !== country) router.push(localizedPath("/dart", locale, next === "kr" ? {} : { country: next }));
  };

  const headline = (found: DartResult) => found.tier === "hit"
    ? t("🎯 명중! 반경 10km에 행사 {count}개", { count: found.items.length })
    : found.tier === "near" ? t("근처에 행사 {count}개 (반경 {km}km)", { count: found.items.length, km: found.radiusKm })
      : found.nearestMeters != null ? t("허허벌판… 가장 가까운 행사까지 {distance}", { distance: formatDistance(found.nearestMeters) }) : t("허허벌판… 조건에 맞는 행사가 없어요");
  const placeOf = (spot: LatLng, found: DartResult, list: FestivalEvent[] | null) => {
    const first = list?.find((event) => event.region);
    if (found.tier === "empty" || !first) return `${Math.abs(spot.latitude).toFixed(2)}°${spot.latitude < 0 ? "S" : "N"} ${Math.abs(spot.longitude).toFixed(2)}°${spot.longitude < 0 ? "W" : "E"}`;
    return t("{place} 근처", { place: first.district ? `${first.region} ${first.district}` : first.region });
  };
  const eventList = Array.isArray(events) ? events : null;

  return <main className="dart-page" id="main">
    <h1 className="visually-hidden">{t("지도 다트 던지기")}</h1>
    <div ref={container} className="dart-page__map" aria-label={t("지도 다트 던지기")} role="region" />
    <div ref={dart} className="dart-page__dart" hidden aria-hidden="true" dangerouslySetInnerHTML={{ __html: DART_SVG }} />
    {splash && <div key={splash.id} className="dart-splash" style={{ left: splash.x, top: splash.y }} aria-hidden="true">💦</div>}

    <header className="dart-page__top">
      <Link className="dart-page__back" href={localizedPath(backHref, locale)} aria-label={t("루크맵으로 돌아가기")}>←</Link>
      <div className="dart-page__title">
        <strong>{t("지도 다트 던지기")}</strong>
        <span>{t("다트가 꽂힌 곳 근처의 행사를 찾아요")}</span>
      </div>
      <div className="dart-page__tools">
        <button type="button" className={`dart-chip${playersOpen || players.length ? " is-on" : ""}`} aria-expanded={playersOpen} onClick={() => setPlayersOpen((value) => !value)}>👥 {t("함께 하기")}{players.length ? ` ${players.length}` : ""}</button>
        {canFullscreen && <button type="button" className="dart-chip" onClick={toggleFullscreen}>{t(fullscreen ? "전체 화면 끝내기" : "전체 화면")}</button>}
      </div>
    </header>

    <div className="dart-page__options">
      <div className="dart-seg" role="group" aria-label={t("나라")}>
        {COUNTRY_CODES.map((code) => <button key={code} type="button" disabled={flying} aria-pressed={code === country} onClick={() => changeCountry(code)}>{t(countries[code].name)}</button>)}
      </div>
      {country === "kr" && regions.length > 0 && <select className="dart-select" aria-label={t("지역")} value={region} disabled={flying} onChange={(change) => setRegion(change.target.value)}>
        <option value="">{t("전국")}</option>
        {regions.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
      </select>}
      <div className="dart-seg" role="group" aria-label={t("종류")}>
        {(["", "festival", "exhibition", "performance"] as const).map((value) => <button key={value || "all"} type="button" disabled={flying} aria-pressed={category === value} onClick={() => setCategory(value)}>{t(value ? CATEGORY_LABELS[value] : "전체")}</button>)}
      </div>
      <button type="button" className={`dart-chip${weekend ? " is-on" : ""}`} disabled={flying} aria-pressed={weekend} onClick={() => setWeekend((value) => !value)}>{t("이번 주말")}</button>
    </div>

    {playersOpen && <section className="dart-players" aria-label={t("함께 하기")}>
      <p>{t("이름을 넣으면 차례대로 던져요. (최대 8명)")}</p>
      <form onSubmit={(submit) => { submit.preventDefault(); addPlayer(); }}>
        <input value={draft} maxLength={60} placeholder={t("이름 (쉼표로 여러 명)")} aria-label={t("참가자 이름")} onChange={(change) => setDraft(change.target.value)} />
        <button type="submit" disabled={flying || !draft.trim() || players.length >= 8}>{t("추가")}</button>
      </form>
      {!!players.length && <ul>{players.map((name) => <li key={name}>{name}<button type="button" aria-label={t("{name} 빼기", { name })} disabled={flying} onClick={() => changePlayers(players.filter((item) => item !== name))}>×</button></li>)}</ul>}
    </section>}

    {turn && <p className="dart-page__turn" aria-live="polite">{t("{name} 차례!", { name: turn })}</p>}

    {phase === "failed" && <div className="dart-page__notice" role="alert"><p>{t("지도를 불러오지 못했어요.")}</p><button type="button" onClick={() => window.location.reload()}>{t("다시 시도")}</button></div>}

    {splash && <p className="dart-page__miss" role="status">{t("풍덩! 땅을 벗어났어요. 다시 쏴요")}</p>}

    {view === "result" && current && result && <section className="dart-result" aria-label={t("다트 결과")}>
      <div aria-live="polite">
        <p className="dart-result__who">{t("{n}번째 다트", { n: current.n })}{current.player && ` · ${current.player}`}{regionName && ` · ${regionName}`}</p>
        <h2 ref={heading} tabIndex={-1} className={`dart-result__headline is-${result.tier}`}>{headline(result)}</h2>
        <p className="dart-result__place">📍 {placeOf(current.spot, result, eventList)}</p>
      </div>
      {events === null ? <p className="dart-result__loading" role="status">{t("불러오는 중…")}</p>
        : events === "failed" ? <p className="dart-result__loading" role="alert">{t("포스터를 불러오지 못했어요.")}</p>
          : <ul className="dart-result__events">
            {events.map((event) => {
              const meters = result.items.find((item) => item.id === event.id)?.meters ?? 0;
              return <li key={event.id}>
                <Link prefetch={false} href={eventPath(event)} onClick={(click) => {
                  if (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
                  click.preventDefault(); opener.current = click.currentTarget; setDetail(event);
                }}>
                  {event.poster ? <img src={posterSrc(event.poster, "card")} {...fallBackToOriginal(event.poster)} alt="" loading="lazy" /> : <span className="dart-result__noposter" />}
                  <em>{formatDistance(meters)}</em>
                  <strong lang={event.sourceName === "paris_qfap" ? "fr" : undefined}>{event.title}</strong>
                  <span>{t(eventDate(event))}</span>
                </Link>
              </li>;
            })}
          </ul>}
      <div className="dart-result__actions">
        <button type="button" className="dart-throw dart-throw--again" disabled={phase !== "ready"} onClick={() => setView("aim")}>{t(players.length ? "다음 사람 던지기" : "다시 던지기")}</button>
        <button type="button" className="dart-chip" onClick={() => void copyLink()}>{t(copied ? "링크를 복사했어요." : "링크 복사")}</button>
      </div>
    </section>}

    {view === "aim" && phase !== "failed" && <div className={`dart-hud${phase === "charging" ? " is-charging" : ""}`}>
      {!calm && <div className="dart-gauge" aria-hidden="true"><span>{t("세기")}</span><div className="dart-gauge__bar"><div ref={gauge} className="dart-gauge__fill" /></div></div>}
      <button type="button" className="dart-fire" disabled={phase === "loading" || phase === "flying"}
        onPointerDown={(down) => { if (down.button !== 0) return; down.currentTarget.setPointerCapture(down.pointerId); press(); }}
        onPointerUp={release} onPointerCancel={cancel} onContextMenu={(menu) => menu.preventDefault()}>
        {t(phase === "loading" ? "불러오는 중…" : calm ? "던지기" : phase === "charging" ? "놓으면 발사!" : "꾹 눌러서 쏘기")}
      </button>
      <p className="dart-hud__hint">{calm ? t("스페이스바를 눌러도 던져요") : t(phase === "charging" ? "방향 고정! 세기를 보고 놓으세요" : "누르는 순간 방향 고정 · 놓으면 발사 · 스페이스바도 돼요")}</p>
      <p className="dart-hud__more">
        <span>{t("행사 {count}개가 기다려요", { count: waiting.toLocaleString(locale) })}</span>
        {!calm && <button type="button" disabled={phase !== "ready"} onClick={() => void throwRandom()}>{t("랜덤으로 던지기")}</button>}
      </p>
    </div>}

    {throws.length > 0 && <nav className="dart-history" aria-label={t("던진 기록")}>
      <h2>{t("던진 기록")} <span>{throws.length}</span></h2>
      <ol>
        {throws.map((item, index) => <li key={item.n}>
          <button type="button" disabled={flying} aria-current={(view === "result" && index === shown) || undefined} onClick={() => { setShown(index); setView("result"); zoomTo(item.spot, results[index], true); }}>
            <b>{item.n}</b>
            <span>{item.player || t("{n}번째 다트", { n: item.n })}</span>
            <em>{results[index].tier === "empty" ? "—" : t("{count}개", { count: results[index].items.length })}</em>
          </button>
        </li>)}
      </ol>
    </nav>}

    {detail && <EventPosterDialog event={detail} via="dart" opener={opener} onDismiss={() => setDetail(null)} />}
  </main>;
}
