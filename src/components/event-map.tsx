"use client";
import { accuracyCircle, type Position } from "@/lib/nearby";
import { useTranslations } from "@/components/language-provider";

import { countries, isCountryCode, pointInCountry, type CountryCode } from "@/lib/countries";
import { roundFlagSvg } from "@/lib/flags";
import { useEffect, useRef, useState } from "react";
import type { FeatureCollection, Geometry, LineString, Point } from "geojson";
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap, Marker, PointLike } from "maplibre-gl";
import { KoreaMap } from "./korea-map";
import { EventClusterDialog } from "./event-cluster-dialog";
import { EventMapPosters, type MapPosterGroup } from "./event-map-posters";
import { MapWeather } from "./map-weather";
import { eventPath, type FestivalEvent } from "@/lib/events";
import { EventPosterDialog } from "./event-poster-dialog";
import { MapChurches } from "./map-churches";
import { churchLayerKind } from "@/lib/churches";
import type { MapBounds } from "@/lib/discovery-filters";
import { CATEGORY_COLORS, EVENT_CATEGORIES, type EventCategory } from "@/lib/event-categories";
import { BASEMAP_ATTACH_ZOOM, BASEMAP_BACKGROUND, BASEMAP_FADE, BASEMAP_GLYPHS, BASEMAP_LABEL_LAYERS, BASEMAP_SOURCE, LOCAL_IDEOGRAPH_FONTS, basemapLayers, basemapSource, fadeOut, globeZoom, labelField, BASEMAP_CREDITS } from "@/lib/map-style";

// Changing `nonce` re-centres the map on the coordinates, even for the same event.
// zoom: exact zoom to fly to (e.g. "near me"); otherwise at least 10.
export type MapFocusTarget = { latitude: number; longitude: number; nonce: number; zoom?: number };
export type EventMapPoint = { countryCode?: CountryCode; id: string; slug: string; title: string; latitude: number; longitude: number; category?: EventCategory; majorFestival?: string | null };

// Marker colours by category (src/lib/event-categories.ts). A cluster takes the
// colour of a category with at least 60% of its events, else a neutral slate.
const SELECTED_MARKER = "#14213d";
const MIXED_CLUSTER = "#56657f";
const pointColor = ["match", ["get", "category"], ...EVENT_CATEGORIES.flatMap((category) => [category, CATEGORY_COLORS[category]]), CATEGORY_COLORS.other] as unknown as ExpressionSpecification;
const clusterColor = ["case", ...EVENT_CATEGORIES.flatMap((category) => [[">=", ["/", ["get", category], ["get", "point_count"]], 0.6], CATEGORY_COLORS[category]]), MIXED_CLUSTER] as unknown as ExpressionSpecification;
const clusterProperties: Record<string, unknown> = { ...Object.fromEntries(EVENT_CATEGORIES.map((category) => [category, ["+", ["case", ["==", ["get", "category"], category], 1, 0]]])), major: ["+", ["case", ["==", ["get", "major"], true], 1, 0]] };
// A major festival (대표 축제, data/major-festivals) is a bigger dot with a gold ring and glow;
// a cluster holding one gets the gold ring too.
const MAJOR_RING = "#f0a500";
const isMajor = ["==", ["get", "major"], true] as unknown as ExpressionSpecification;
const pointRadius = ["case", isMajor, 7, 5] as unknown as ExpressionSpecification;
const pointStroke = ["case", isMajor, MAJOR_RING, "#ffffff"] as unknown as ExpressionSpecification;
const pointStrokeWidth = ["case", isMajor, 3, 2] as unknown as ExpressionSpecification;
const clusterStroke = ["case", [">", ["get", "major"], 0], MAJOR_RING, "#ffffff"] as unknown as ExpressionSpecification;
type Coordinates = { latitude: number; longitude: number };
type Props = ({ points: EventMapPoint[]; fitToPoints?: boolean; point?: never; onPick?: never } | { points?: never; fitToPoints?: never; point: Coordinates | null; onPick: (point: Coordinates) => void }) & { country?: CountryCode; overview?: boolean; onReady?: (focusCountry: (country: CountryCode) => void) => void; onCountryFocused?: () => void; onSelectEvents?: (ids: string[]) => void; onSelectGroup?: (ids: string[]) => void; selectedEventId?: string; onViewportChange?: (bounds: MapBounds, userChanged: boolean) => void; onEventHighlight?: (id: string | null) => void; highlightedId?: string | null; onCountryClick?: (country: CountryCode) => void; focusTarget?: MapFocusTarget | null; onLocate?: () => void; locating?: boolean; userLocation?: Position | null; /** Country pages: the day the weather layer shows (it gets a toggle button). */ weatherDay?: string };

function collection(points: EventMapPoint[]): FeatureCollection<Point> {
  return {
    type: "FeatureCollection",
    features: points.filter((event) => Number.isFinite(event.longitude) && Number.isFinite(event.latitude) && Math.abs(event.longitude) <= 180 && Math.abs(event.latitude) <= 85)
      .map((event) => ({ type: "Feature", geometry: { type: "Point", coordinates: [event.longitude, event.latitude] }, properties: { id: event.id, slug: event.slug, title: event.title, countryCode: event.countryCode || "kr", category: event.category || "other", ...(event.majorFestival ? { major: true } : {}) } })),
  };
}

/** Below this zoom the home globe shows one flag badge per country instead of event dots. */
const FLAG_MAX_ZOOM = 4;

/** A country badge for the home globe: its round flag in a white ring, the event count under it.
 * Drawn at twice the size (pixelRatio 2), centred on the flag so the image's middle is the spot. */
async function flagBadge(code: CountryCode, count: number, locale: string): Promise<ImageData> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(roundFlagSvg(code))}`;
  await image.decode();
  const scale = 2, flag = 28, ring = 2.5, label = count.toLocaleString(locale);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  const font = `700 11px "Noto Sans KR", Arial, sans-serif`;
  context.font = font;
  const pillWidth = Math.ceil(context.measureText(label).width) + 12, pillHeight = 16;
  const width = Math.max(flag + ring * 2, pillWidth) + 8, height = 2 * (flag / 2 + 2 + pillHeight + 3);
  canvas.width = width * scale; canvas.height = height * scale;
  context.scale(scale, scale);
  const cx = width / 2, cy = height / 2, radius = flag / 2;
  context.shadowColor = "#182c4c40"; context.shadowBlur = 6; context.shadowOffsetY = 1.5;
  context.fillStyle = "#fff";
  context.beginPath(); context.arc(cx, cy, radius + ring, 0, Math.PI * 2); context.fill();
  context.shadowColor = "transparent";
  context.save();
  context.beginPath(); context.arc(cx, cy, radius, 0, Math.PI * 2); context.clip();
  context.drawImage(image, cx - radius, cy - radius, flag, flag);
  context.restore();
  // The count, on a pill that overlaps the bottom of the ring.
  const top = cy + radius - 4, left = cx - pillWidth / 2;
  context.fillStyle = "#14213d"; context.strokeStyle = "#fff"; context.lineWidth = 1.5;
  context.beginPath(); context.roundRect(left, top, pillWidth, pillHeight, pillHeight / 2); context.fill(); context.stroke();
  context.fillStyle = "#fff"; context.font = font; context.textAlign = "center"; context.textBaseline = "middle";
  context.fillText(label, cx, top + pillHeight / 2 + 0.5);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

function coordinateGrid(map: MapLibreMap): FeatureCollection<LineString> {
  const zoom = map.getZoom();
  const step = zoom < 3 ? 15 : zoom < 5 ? 5 : zoom < 7 ? 2 : zoom < 9 ? 0.5 : zoom < 11 ? 0.1 : zoom < 13 ? 0.025 : zoom < 15 ? 0.005 : 0.001;
  const bounds = map.getBounds();
  // Low zoom grids cover the whole sphere, including the date line.
  const global = zoom < 5;
  const west = global ? -180 : Math.max(-180, bounds.getWest() - step * 4);
  const east = global ? 180 : Math.min(180, bounds.getEast() + step * 4);
  const south = global ? -85 : Math.max(-85, bounds.getSouth() - step * 4);
  const north = global ? 85 : Math.min(85, bounds.getNorth() + step * 4);
  const features: FeatureCollection<LineString>["features"] = [];
  for (let x = Math.ceil(west / step); x * step <= east; x++) {
    features.push({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[x * step, south], [x * step, north]] } });
  }
  for (let y = Math.ceil(south / step); y * step <= north; y++) {
    const line: number[][] = [];
    const segments = Math.max(1, Math.ceil((east - west) / 2));
    for (let segment = 0; segment <= segments; segment++) line.push([west + (east - west) * segment / segments, y * step]);
    features.push({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: line } });
  }
  return { type: "FeatureCollection", features };
}

const WEATHER_KEY = "festiva-map-weather";
const CHURCHES_KEY = "festiva-map-churches";
export function EventMap({ points, point, onPick, fitToPoints = false, country = "kr", overview = false, onReady, onCountryFocused, onSelectEvents, onSelectGroup, selectedEventId, onViewportChange, onEventHighlight, highlightedId, onCountryClick, focusTarget, onLocate, locating = false, userLocation = null, weatherDay }: Props) {
  const locate = useRef(onLocate);
  locate.current = onLocate;
  const { t, locale } = useTranslations();
  const localeRef = useRef(locale);
  localeRef.current = locale;
  const translate = useRef(t);
  translate.current = t;
  const countryClick = useRef(onCountryClick);
  countryClick.current = onCountryClick;
  const container = useRef<HTMLDivElement>(null);
  const selection = useRef(onSelectEvents);
  // Desktop: a group (cluster or grouped poster) goes to the list panel instead of the popup.
  const groupSelection = useRef(onSelectGroup);
  groupSelection.current = onSelectGroup;
  const viewport = useRef(onViewportChange);
  const selected = useRef(selectedEventId);
  selection.current = onSelectEvents;
  viewport.current = onViewportChange;
  selected.current = selectedEventId;
  const coordinates = useRef<HTMLOutputElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const latestPoints = useRef(points || []);
  const latestPoint = useRef(point);
  const pick = useRef(onPick);
  latestPoints.current = points || [];
  latestPoint.current = point;
  pick.current = onPick;
  const [failed, setFailed] = useState(false);
  // Phones show the basemap credits behind an ⓘ button of our own: MapLibre's compact
  // control re-opened itself in in-app browsers (KakaoTalk) and covered the map.
  const [phoneCredits, setPhoneCredits] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [posterMap, setPosterMap] = useState<MapLibreMap | null>(null);
  const [openedEvent, setOpenedEvent] = useState<FestivalEvent | null>(null);
  const eventOpener = useRef<HTMLAnchorElement | null>(null);
  const [clusterIds, setClusterIds] = useState<string[] | null>(null);
  const openGroup = useRef<((group: MapPosterGroup) => void) | null>(null);
  const hoverGroup = useRef<((group: MapPosterGroup, position: [number, number]) => void) | null>(null);
  const leaveGroup = useRef<(() => void) | null>(null);
  const onEventHighlightRef = useRef(onEventHighlight);
  onEventHighlightRef.current = onEventHighlight;
  const [retry, setRetry] = useState(0);
  // Weather layer: off by default, the choice remembered in this browser.
  const hasWeather = useRef(!!weatherDay);
  hasWeather.current = !!weatherDay;
  const [weatherOn, setWeatherOn] = useState(false);
  useEffect(() => { try { setWeatherOn(localStorage.getItem(WEATHER_KEY) === "1"); } catch { /* storage blocked */ } }, []);
  const toggleWeather = useRef(() => {});
  toggleWeather.current = () => {
    const next = !weatherOn;
    setWeatherOn(next);
    try { if (next) localStorage.setItem(WEATHER_KEY, "1"); else localStorage.removeItem(WEATHER_KEY); } catch { /* storage blocked */ }
  };
  // Church layer (countries with church data): off by default, on with ?churches=1 (the trip
  // finder's link) or when turned on before in this browser.
  const hasChurches = useRef(false);
  hasChurches.current = !onPick && !overview && !!churchLayerKind(country);
  const [churchesOn, setChurchesOn] = useState(false);
  useEffect(() => {
    try { setChurchesOn(new URLSearchParams(window.location.search).get("churches") === "1" || localStorage.getItem(CHURCHES_KEY) === "1"); } catch { /* storage blocked */ }
  }, []);
  const toggleChurches = useRef(() => {});
  toggleChurches.current = () => {
    const next = !churchesOn;
    setChurchesOn(next);
    try { if (next) localStorage.setItem(CHURCHES_KEY, "1"); else localStorage.removeItem(CHURCHES_KEY); } catch { /* storage blocked */ }
  };
  const isPicker = !!onPick;
  const ready = useRef(onReady);
  const focused = useRef(onCountryFocused);
  ready.current = onReady;
  focused.current = onCountryFocused;

  useEffect(() => {
    let disposed = false;
    let observer: ResizeObserver | undefined;
    let instance: MapLibreMap | undefined;
    let cleanupHover: (() => void) | undefined;
    let cleanupBasemap: (() => void) | undefined;
    const controller = new AbortController();
    setFailed(false);
    // Set while a country flight runs, so hover and clicks cannot start a second one.
    let focusLock = false;
    let markCountry: ((country: CountryCode) => void) | undefined;
    async function start() {
      const [lib, response, worldResponse, boundaries] = await Promise.all([
        import("maplibre-gl"),
        isPicker ? fetch("/api/map-config", { signal: controller.signal }) : Promise.resolve(null),
        !isPicker ? fetch("/assets/world.json", { signal: controller.signal }) : Promise.resolve(null),
        // Country click targets are optional: a missing boundary only disables clicking that country.
        overview ? Promise.all((Object.keys(countries) as CountryCode[]).map((code) =>
          fetch(countries[code].boundary, { signal: controller.signal })
            .then(async (boundary) => boundary.ok ? { type: "Feature" as const, id: code, properties: { code }, geometry: await boundary.json() as Geometry } : null)
            .catch(() => null))) : Promise.resolve([]),
      ]);
      if (worldResponse && !worldResponse.ok) throw new Error("World geometry unavailable");
      const world: { t: Geometry["type"]; c: unknown }[] = worldResponse ? await worldResponse.json() : [];
      const land: FeatureCollection = { type: "FeatureCollection", features: world.map((feature) => ({ type: "Feature", properties: {}, geometry: { type: feature.t, coordinates: feature.c } as Geometry })) };
      if (response && !response.ok) throw new Error("Map configuration unavailable");
      const config: { tiles: string; attribution: string; openStreetMap: boolean } | null = response ? await response.json() : null;
      if (disposed || !container.current) return;
      lib.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());
      const attribution = config?.openStreetMap
        ? '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>'
        : escapeHtml(config?.attribution || "");
      instance = new lib.Map({
        container: container.current,
        style: {
          version: 8,
          ...(isPicker ? {} : { glyphs: BASEMAP_GLYPHS }),
          projection: { type: isPicker ? "mercator" : "globe" },
          sources: config ? { basemap: { type: "raster", tiles: [config.tiles], tileSize: 256, maxzoom: 19, attribution } } : { land: { type: "geojson", data: land } },
          layers: [
            { id: "space", type: "background", paint: { "background-color": "#ffffff" } },
            ...(config ? [{ id: "basemap", type: "raster" as const, source: "basemap", paint: { "raster-saturation": -1, "raster-contrast": 0.05, "raster-brightness-min": 0.55, "raster-brightness-max": 1, "raster-opacity": 0.8 } }] : []),
            ...(!isPicker ? [
              { id: "land-fill", type: "fill" as const, source: "land", paint: { "fill-color": "#d9e6f7", "fill-opacity": 1 } },
              { id: "land-outline", type: "line" as const, source: "land", paint: { "line-color": "#5d8bd0", "line-width": 0.9, "line-opacity": 0.85 } },
            ] : []),
          ],
        },
        center: latestPoint.current ? [latestPoint.current.longitude, latestPoint.current.latitude] : overview ? [115, 25] : countries[country].center,
        zoom: latestPoint.current ? 13 : overview ? globeZoom(container.current) : countries[country].zoom,
        minZoom: isPicker ? 2 : -0.5,
        maxZoom: 19,
        locale: { "NavigationControl.ZoomIn": t("확대"), "NavigationControl.ZoomOut": t("축소"), "Map.Title": t("행사 지도") },
        renderWorldCopies: false,
        attributionControl: false,
        ...(isPicker ? {} : { localIdeographFontFamily: LOCAL_IDEOGRAPH_FONTS }),
      });
      map.current = instance;
      instance.on("moveend", event => {
        if (!instance || isPicker || overview) return;
        const b = instance.getBounds();
        const bounds: MapBounds = [Math.max(-180,b.getWest()),Math.max(-85,b.getSouth()),Math.min(180,b.getEast()),Math.min(85,b.getNorth())];
        if (bounds[0] < bounds[2] && bounds[1] < bounds[3]) viewport.current?.(bounds, !!(event as unknown as { originalEvent?: unknown }).originalEvent);
      });
      if (config) instance.addControl(new lib.AttributionControl({ compact: false }), "bottom-right");
      instance.addControl(new lib.NavigationControl({ showCompass: false, visualizePitch: false }), "top-right");
      // Phones pinch to zoom, so the zoom buttons are hidden there (CSS, by this class).
      instance.getContainer().querySelector(".maplibregl-ctrl-zoom-in")?.parentElement?.classList.add("map-zoom");
      instance.on("movestart", () => setCreditsOpen(false));
      if (!isPicker) {
        const control = document.createElement("div");
        control.className = "maplibregl-ctrl maplibregl-ctrl-group";
        // "Near me" (country pages only), above "whole globe". Static SVG markup, no user data.
        if (!overview && locate.current) {
          const near = document.createElement("button");
          near.type = "button";
          near.dataset.locateMe = "true";
          near.className = "map-locate";
          near.title = t("내 주변 보기");
          near.setAttribute("aria-label", near.title);
          near.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="6.5" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
          near.onclick = () => locate.current?.();
          control.appendChild(near);
        }
        if (!overview && hasWeather.current) {
          const weather = document.createElement("button");
          weather.type = "button";
          weather.dataset.weather = "true";
          weather.className = "map-weather-toggle";
          weather.title = t("날씨 보기");
          weather.setAttribute("aria-label", weather.title);
          weather.setAttribute("aria-pressed", "false");
          weather.innerHTML = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="9" cy="8.5" r="3.2" stroke="currentColor" stroke-width="1.6"/><path d="M9 2.5v1.3M3 8.5h1.3M4.8 4.3l.9.9M13.2 4.3l-.9.9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M8.5 19.5h9a3.5 3.5 0 0 0 .3-7 4.6 4.6 0 0 0-8.6 1.3 2.9 2.9 0 0 0-.7 5.7Z" fill="#fff" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
          weather.onclick = () => toggleWeather.current();
          control.appendChild(weather);
        }
        if (!overview && hasChurches.current) {
          const churches = document.createElement("button");
          churches.type = "button";
          churches.dataset.churches = "true";
          churches.className = "map-churches-toggle";
          churches.title = t("교회 보기");
          churches.setAttribute("aria-label", churches.title);
          churches.setAttribute("aria-pressed", "false");
          churches.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2v4M10 4h4M12 6l-6 5v10h12V11l-6-5Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 21v-4a2 2 0 0 1 4 0v4" stroke="currentColor" stroke-width="1.6"/></svg>';
          churches.onclick = () => toggleChurches.current();
          control.appendChild(churches);
        }
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.globeReset = "true";
        button.className = "map-globe-reset";
        button.title = t("지구 전체 보기");
        button.setAttribute("aria-label", button.title);
        button.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.6"/><path d="M3.5 12h17M12 3.5c-2.6 2.4-3.9 5.2-3.9 8.5s1.3 6.1 3.9 8.5M12 3.5c2.6 2.4 3.9 5.2 3.9 8.5s-1.3 6.1-3.9 8.5" stroke="currentColor" stroke-width="1.4"/></svg>';
        button.onclick = () => {
          if (instance && container.current) instance.flyTo({ zoom: globeZoom(container.current), duration: 1200, pitch: 0, bearing: 0 });
        };
        control.appendChild(button);
        instance.addControl({ onAdd: () => control, onRemove: () => control.remove() }, "top-right");
      }
      instance.dragRotate.disable();
      instance.touchZoomRotate.disableRotation();
      observer = new ResizeObserver(() => instance?.resize());
      observer.observe(container.current);

      const updateCoordinates = () => {
        if (!instance || !coordinates.current) return;
        const center = instance.getCenter();
        const longitude = ((center.lng + 180) % 360 + 360) % 360 - 180;
        coordinates.current.textContent = `LAT ${Math.abs(center.lat).toFixed(4)}° ${center.lat < 0 ? "S" : "N"}   /   LON ${Math.abs(longitude).toFixed(4)}° ${longitude < 0 ? "W" : "E"}`;
      };
      // While the basemap is shown the grid is invisible from zoom 5, so it is not recomputed there.
      let basemapActive = false;
      const updateGrid = () => {
        if (!instance || (basemapActive && instance.getZoom() >= BASEMAP_FADE[1])) return;
        (instance.getSource("coordinate-grid") as GeoJSONSource | undefined)?.setData(coordinateGrid(instance));
      };
      instance.on("move", updateCoordinates);
      instance.on("moveend", updateGrid);
      instance.on("load", () => {
        if (!instance) return;
        if (!isPicker) {
          instance.addSource("coordinate-grid", { type: "geojson", data: coordinateGrid(instance) });
          instance.addLayer({ id: "coordinate-grid", type: "line", source: "coordinate-grid", paint: { "line-color": "#377ce5", "line-width": 0.8, "line-opacity": 0.22 } });
          // Detailed basemap (roads, water, place names) under the grid and the event layers.
          // If the tile server fails, it is removed and the world.json globe comes back,
          // then retried (up to 3 times in a row; a loaded tile resets the count) when the browser is back online or on a map move
          // once a backoff of 30s, 60s, 120s has passed.
          let attached = false, gaveUp = false, tilesLoaded = false, tileErrors = 0, retries = 0, retryAt = 0;
          let basemapAttribution: InstanceType<typeof lib.AttributionControl> | undefined;
          const restoreGlobe = () => {
            if (!instance) return;
            for (const layer of basemapLayers(localeRef.current)) if (instance.getLayer(layer.id)) instance.removeLayer(layer.id);
            if (instance.getSource(BASEMAP_SOURCE)) instance.removeSource(BASEMAP_SOURCE);
            instance.setPaintProperty("space", "background-color", "#ffffff");
            instance.setPaintProperty("land-fill", "fill-opacity", 1);
            instance.setPaintProperty("land-outline", "line-opacity", 0.85);
            instance.setPaintProperty("coordinate-grid", "line-opacity", 0.22);
            if (instance.getLayer("country-fill")) instance.setPaintProperty("country-fill", "fill-opacity", 0.9);
            if (basemapAttribution) instance.removeControl(basemapAttribution);
            setPhoneCredits(false); setCreditsOpen(false);
            basemapAttribution = undefined;
            basemapActive = false;
            updateGrid();
          };
          const attachBasemap = () => {
            if (!instance || attached || gaveUp) return;
            attached = true;
            basemapActive = true;
            instance.addSource(BASEMAP_SOURCE, basemapSource);
            for (const layer of basemapLayers(localeRef.current)) instance.addLayer(layer, "coordinate-grid");
            instance.setPaintProperty("space", "background-color", BASEMAP_BACKGROUND);
            instance.setPaintProperty("land-fill", "fill-opacity", fadeOut(1));
            instance.setPaintProperty("land-outline", "line-opacity", fadeOut(0.85));
            instance.setPaintProperty("coordinate-grid", "line-opacity", fadeOut(0.22));
            const compact = window.matchMedia("(max-width: 700px)").matches;
            // The home globe's country fill would cover the detail; keep it faint (it is still the click target).
            if (instance.getLayer("country-fill")) instance.setPaintProperty("country-fill", "fill-opacity", fadeOut(0.9, 0.08));
            if (compact) setPhoneCredits(true);
            else {
              basemapAttribution = new lib.AttributionControl({ compact: false });
              instance.addControl(basemapAttribution, "bottom-right");
            }
          };
          instance.on("data", (event) => {
            if (event.dataType === "source" && (event as { sourceId?: string }).sourceId === BASEMAP_SOURCE && (event as { tile?: unknown }).tile) { tilesLoaded = true; tileErrors = 0; retries = 0; }
          });
          instance.on("error", (event) => {
            if (disposed) return;
            // An "error" listener stops MapLibre's own console logging, so pass other errors on.
            if ((event as { sourceId?: string }).sourceId !== BASEMAP_SOURCE) { console.error(event.error); return; }
            if (gaveUp) return;
            tileErrors++;
            // Unreachable from the start (blocked, down, TileJSON failed) or failing repeatedly in a row.
            if (!tilesLoaded || tileErrors >= 3) {
              gaveUp = true; attached = false; restoreGlobe();
              retryAt = Date.now() + 30_000 * 2 ** retries;
            }
          });
          const retryBasemap = (force: boolean) => {
            if (!instance || disposed || !gaveUp || retries >= 3 || !navigator.onLine || (!force && Date.now() < retryAt)) return;
            if (overview && instance.getZoom() < BASEMAP_ATTACH_ZOOM) return;
            retries++; gaveUp = false; tilesLoaded = false; tileErrors = 0;
            attachBasemap();
          };
          const retryOnMove = () => retryBasemap(false);
          const retryOnline = () => retryBasemap(true);
          instance.on("moveend", retryOnMove);
          window.addEventListener("online", retryOnline);
          cleanupBasemap = () => window.removeEventListener("online", retryOnline);
          if (overview) {
            // The home globe makes no tile requests until the user zooms towards a country.
            const attachWhenClose = () => {
              if (!instance || instance.getZoom() < BASEMAP_ATTACH_ZOOM) return;
              instance.off("zoom", attachWhenClose);
              attachBasemap();
            };
            instance.on("zoom", attachWhenClose);
            attachWhenClose();
          } else attachBasemap();
        }
        updateCoordinates();
        if (!isPicker) ready.current?.((targetCountry) => {
          if (!instance || focusLock) return;
          focusLock = true;
          markCountry?.(targetCountry);
          instance.stop();
          // The country handoff owns this flight; gestures must not interrupt it.
          instance.dragPan.disable();
          instance.scrollZoom.disable();
          instance.doubleClickZoom.disable();
          instance.touchZoomRotate.disable();
          instance.keyboard.disable();
          instance.once("moveend", () => focused.current?.());
          instance.flyTo({ center: countries[targetCountry].center, zoom: countries[targetCountry].zoom, duration: 1500 });
        });
      });

      if (isPicker) {
        const setPosition = (latitude: number, longitude: number) => pick.current?.({ latitude: Number(latitude.toFixed(5)), longitude: Number(longitude.toFixed(5)) });
        const pin = new lib.Marker({ color: "#2865d8", draggable: true });
        marker.current = pin;
        if (latestPoint.current) pin.setLngLat([latestPoint.current.longitude, latestPoint.current.latitude]).addTo(instance);
        pin.on("dragend", () => { const position = pin.getLngLat(); setPosition(position.lat, position.lng); });
        instance.on("click", (event) => { pin.setLngLat(event.lngLat).addTo(instance!); setPosition(event.lngLat.lat, event.lngLat.lng); });
      } else {
        instance.on("load", () => {
          if (!instance) return;
          if (fitToPoints) {
            const coordinates = collection(latestPoints.current).features.map((feature) => feature.geometry.coordinates as [number, number]);
            if (coordinates.length === 1) instance.easeTo({ center: coordinates[0], zoom: 10, duration: 500 });
            else if (coordinates.length > 1) {
              const bounds = new lib.LngLatBounds();
              for (const coordinate of coordinates) bounds.extend(coordinate);
              instance.fitBounds(bounds, { padding: 50, maxZoom: 11, duration: 500 });
            }
          }
          let markerCountry: ((coordinates: [number, number]) => boolean) | undefined;
          const countryFeatures = boundaries.filter((feature) => feature !== null);
          if (overview && countryFeatures.length) {
            instance.addSource("countries", { type: "geojson", data: { type: "FeatureCollection", features: countryFeatures } });
            const active: ExpressionSpecification = ["boolean", ["feature-state", "hover"], false];
            instance.addLayer({ id: "country-fill", type: "fill", source: "countries", paint: { "fill-color": ["case", active, "#9dbdf0", "#c9dbf8"], "fill-opacity": 0.9 } });
            instance.addLayer({ id: "country-outline", type: "line", source: "countries", paint: { "line-color": "#2865c5", "line-width": ["case", active, 1.6, 1], "line-opacity": ["case", active, 0.9, 0.55] } });
            const tip = new lib.Popup({ closeButton: false, closeOnClick: false, focusAfterOpen: false, offset: 14, className: "country-hover-popup" });
            let hovered: CountryCode | null = null;
            const setHover = (code: CountryCode | null) => {
              if (!instance || hovered === code) return;
              if (hovered) instance.setFeatureState({ source: "countries", id: hovered }, { hover: false });
              hovered = code;
              if (code) instance.setFeatureState({ source: "countries", id: code }, { hover: true });
            };
            const clearHover = () => {
              if (focusLock || !instance) return;
              if (hovered) instance.getCanvas().style.cursor = "";
              setHover(null);
              tip.remove();
            };
            markCountry = (code) => { setHover(code); tip.remove(); };
            // Event markers sit above countries and keep their own hover and click behavior.
            const onMarker = (point: PointLike) => !!instance?.queryRenderedFeatures(point, { layers: ["event-clusters", "event-points"] }).length;
            const countryAt = (point: { x: number; y: number }, radius: number) => {
              // A country's flag badge first (it can sit over the sea next to a small country).
              const layers = instance?.getLayer("country-flags") ? ["country-flags", "country-fill"] : ["country-fill"];
              const code = instance?.queryRenderedFeatures([[point.x - radius, point.y - radius], [point.x + radius, point.y + radius]], { layers })[0]?.properties?.code;
              return isCountryCode(code) ? code : null;
            };
            instance.on("mousemove", (event) => {
              if (!instance || focusLock) return;
              if (onMarker(event.point)) { setHover(null); tip.remove(); return; }
              const code = countryAt(event.point, 2);
              if (!code) return clearHover();
              setHover(code);
              instance.getCanvas().style.cursor = "pointer";
              tip.setLngLat(event.lngLat).setText(translate.current(countries[code].name)).addTo(instance);
            });
            instance.on("mouseout", clearHover);
            instance.on("dragstart", clearHover);
            instance.on("click", (event) => {
              if (!countryClick.current || focusLock || onMarker(event.point)) return;
              const original = event.originalEvent;
              if (original.button !== 0 || original.metaKey || original.ctrlKey || original.shiftKey || original.altKey) return;
              // Countries are small on the globe, so touch gets a wider hit area than a mouse pointer.
              const touch = (original as PointerEvent).pointerType === "touch" || window.matchMedia("(pointer: coarse)").matches;
              const code = countryAt(event.point, touch ? 12 : 3);
              if (code) countryClick.current(code);
            });
            // At globe zoom the event dots cover most of Korea and all of Taiwan, so a dot inside
            // a supported country is the country's click target here.
            markerCountry = (coordinates) => {
              if (!instance || !countryClick.current || focusLock) return false;
              const [longitude, latitude] = coordinates;
              const code = countryAt(instance.project(coordinates), 12)
                ?? (Object.keys(countries) as CountryCode[]).find((candidate) => pointInCountry(candidate, { latitude, longitude }));
              if (!code) return false;
              countryClick.current(code);
              return true;
            };
          }
          instance.addSource("events", { type: "geojson", data: collection(latestPoints.current), cluster: true, clusterMaxZoom: 15, clusterRadius: 40, clusterProperties });
          instance.addLayer({ id: "event-clusters", type: "circle", source: "events", filter: ["has", "point_count"], paint: { "circle-color": clusterColor, "circle-radius": ["step", ["get", "point_count"], 9, 10, 13, 50, 17], "circle-stroke-width": 2, "circle-stroke-color": clusterStroke, "circle-opacity": 1 } });
          instance.addLayer({ id: "event-major-glow", type: "circle", source: "events", filter: ["all", ["!", ["has", "point_count"]], isMajor], paint: { "circle-color": "#ffc533", "circle-radius": 13, "circle-opacity": 0.35, "circle-blur": 0.4 } });
          instance.addLayer({ id: "event-points", type: "circle", source: "events", filter: ["!", ["has", "point_count"]], paint: { "circle-color": pointColor, "circle-radius": pointRadius, "circle-stroke-width": pointStrokeWidth, "circle-stroke-color": pointStroke, "circle-opacity": 1 } });
          if (overview) {
            // Seen whole, each country is one round flag with its event count (a link to the
            // country, through countryAt); the event dots take over on the way in.
            const events = new Map<CountryCode, number>();
            for (const event of latestPoints.current) { const code = event.countryCode || "kr"; events.set(code, (events.get(code) || 0) + 1); }
            const dots = ["event-clusters", "event-major-glow", "event-points"];
            for (const layer of dots) instance.setLayerZoomRange(layer, FLAG_MAX_ZOOM, 24);
            void Promise.all([...events].map(async ([code, count]) => {
              const badge = await flagBadge(code, count, document.documentElement.lang || "ko").catch(() => null);
              if (badge && instance && !disposed) instance.addImage(`flag-${code}`, badge, { pixelRatio: 2 });
              return badge ? code : null;
            })).then((drawn) => {
              if (!instance || disposed) return;
              const codes = drawn.filter((code): code is CountryCode => !!code);
              // No badge for a country (no canvas, say): its dots stay, at every zoom.
              if (codes.length < events.size) { for (const layer of dots) instance.setLayerZoomRange(layer, 0, 24); }
              if (!codes.length) return;
              instance.addSource("country-flags", { type: "geojson", data: { type: "FeatureCollection", features: codes.map((code) => ({ type: "Feature", properties: { code }, geometry: { type: "Point", coordinates: countries[code].center } })) } });
              instance.addLayer({ id: "country-flags", type: "symbol", source: "country-flags", maxzoom: FLAG_MAX_ZOOM, layout: { "icon-image": ["concat", "flag-", ["get", "code"]], "icon-allow-overlap": true, "icon-ignore-placement": true } });
            });
          }
          // The visitor's position ("near me"), under the event markers so they stay clickable.
          instance.addSource("user-location", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          instance.addLayer({ id: "user-accuracy", type: "fill", source: "user-location", filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": "#2865c5", "fill-opacity": 0.12 } }, "event-clusters");
          instance.addLayer({ id: "user-accuracy-line", type: "line", source: "user-location", filter: ["==", ["geometry-type"], "Polygon"], paint: { "line-color": "#2865c5", "line-opacity": 0.35, "line-width": 1 } }, "event-clusters");
          instance.addLayer({ id: "user-halo", type: "circle", source: "user-location", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-color": "#1f5fd1", "circle-opacity": 0.18, "circle-radius": 13 } }, "event-clusters");
          instance.addLayer({ id: "user-dot", type: "circle", source: "user-location", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-color": "#1f5fd1", "circle-radius": 7, "circle-stroke-width": 2.5, "circle-stroke-color": "#ffffff" } }, "event-clusters");
          setPosterMap(instance);
          let hoverPopup: InstanceType<typeof lib.Popup> | undefined;
          let hoverGeneration = 0;
          let selectionGeneration = 0;
          let hoverTimer: ReturnType<typeof setTimeout> | undefined;
          const keepHover = () => clearTimeout(hoverTimer);
          const clearHover = () => { keepHover(); hoverGeneration++; hoverPopup?.remove(); hoverPopup = undefined; };
          const leaveHover = () => {
            keepHover();
            hoverTimer = setTimeout(() => {
              const popup = hoverPopup?.getElement();
              if (popup?.matches(":hover") || popup?.contains(document.activeElement)) return;
              clearHover();
            }, 350);
          };
          cleanupHover = clearHover;
          leaveGroup.current = leaveHover;
          openGroup.current = (group: MapPosterGroup) => {
            clearHover();
            const generation = ++selectionGeneration;
            const source = instance?.getSource("events") as GeoJSONSource | undefined;
            if (!source) return;
            void Promise.all(group.clusterIds.map((id) => source.getClusterLeaves(id, 5000, 0))).then((batches) => {
              if (disposed || generation !== selectionGeneration) return;
              const ids = [...new Set([...group.eventIds, ...batches.flat().map((leaf) => String(leaf.properties?.id || "")).filter(Boolean)])];
              const pick = selection.current ?? groupSelection.current;
              if (ids.length) { if (pick) pick(ids); else setClusterIds(ids); }
            }).catch(() => { /* Source may change during a filter/navigation. */ });
          };
          instance.on("click", "event-clusters", (event) => {
            const cluster = event.features?.[0];
            if (cluster?.geometry.type === "Point" && markerCountry?.(cluster.geometry.coordinates as [number, number])) return;
            if (cluster) openGroup.current?.({ clusterIds: [Number(cluster.properties.cluster_id)], eventIds: [], count: Number(cluster.properties.point_count), titles: [] });
          });
          hoverGroup.current = async (group, position) => {
            clearHover();
            if (selection.current) return;
            const generation = hoverGeneration;
            const source = instance?.getSource("events") as GeoJSONSource | undefined;
            if (!source) return;
            const batches = await Promise.all(group.clusterIds.map((id) => source.getClusterLeaves(id, 8, 0).catch(() => [])));
            if (disposed || generation !== hoverGeneration) return;
            const byId = new Map(latestPoints.current.map((point) => [point.id, point]));
            const ids = [...new Set([...group.eventIds, ...batches.flat().map((leaf) => String(leaf.properties?.id || ""))])].filter((id) => byId.has(id)).slice(0, 8);
            if (!ids.length) return;
            const content = document.createElement("div");
            content.className = "cluster-hover";
            const heading = document.createElement("strong");
            heading.textContent = t("{count}개 행사", { count: group.count });
            content.appendChild(heading);
            const list = document.createElement("ul");
            for (const id of ids) {
              const item = document.createElement("li");
              const link = document.createElement("a");
              link.href = eventPath({ id, countryCode: byId.get(id)?.countryCode }, locale);
              link.textContent = byId.get(id)!.title;
              link.addEventListener("click", (click) => {
                if (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
                click.preventDefault();
                keepHover();
                if (link.getAttribute("aria-busy") === "true") return;
                link.setAttribute("aria-busy", "true");
                void fetch(`/api/map-posters?ids=${encodeURIComponent(id)}`, { signal: controller.signal }).then(async (response) => {
                  if (!response.ok) throw new Error();
                  const events: FestivalEvent[] = await response.json();
                  if (!events[0]) throw new Error();
                  if (!disposed) { eventOpener.current = link; setOpenedEvent(events[0]); }
                }).catch(() => {
                  if (!disposed) link.textContent = t("불러오지 못했어요. 다시 눌러주세요.");
                }).finally(() => link.removeAttribute("aria-busy"));
              });
              item.appendChild(link);
              list.appendChild(item);
            }
            content.appendChild(list);
            if (group.count > ids.length) {
              const all = document.createElement("button");
              all.type = "button";
              all.className = "cluster-hover__all";
              all.textContent = t("전체 {count}개 보기 →", { count: group.count });
              all.onclick = () => openGroup.current?.(group);
              content.appendChild(all);
            }
            hoverPopup = new lib.Popup({ closeButton: false, closeOnClick: false, focusAfterOpen: false, offset: 24, maxWidth: "300px", className: "cluster-hover-popup" })
              .setLngLat(position).setDOMContent(content).addTo(instance!);
            const element = hoverPopup.getElement();
            element.addEventListener("mouseenter", keepHover);
            element.addEventListener("mouseleave", leaveHover);
            element.addEventListener("focusin", keepHover);
            element.addEventListener("focusout", leaveHover);
            element.addEventListener("keydown", (event) => { if (event.key === "Escape") clearHover(); });
          };
          for (const layer of ["event-clusters", "event-points"]) {
            instance.on("mouseenter", layer, (event) => {
              const feature = event.features?.[0];
              if (!feature || feature.geometry.type !== "Point") return;
              const clustered = layer === "event-clusters";
              hoverGroup.current?.({ clusterIds: clustered ? [Number(feature.properties.cluster_id)] : [], eventIds: clustered ? [] : [String(feature.properties.id)], count: clustered ? Number(feature.properties.point_count) : 1, titles: [] }, feature.geometry.coordinates as [number, number]);
            });
            instance.on("mouseleave", layer, leaveHover);
          }
          instance.on("movestart", clearHover);
          instance.on("click", "event-points", (event) => {
            if (!instance) return;
            const hit = event.features?.[0];
            if (hit?.geometry.type === "Point" && markerCountry?.(hit.geometry.coordinates as [number, number])) return;
            const nearby = instance.queryRenderedFeatures([[event.point.x - 8, event.point.y - 8], [event.point.x + 8, event.point.y + 8]], { layers: ["event-points"] });
            if (selection.current) {
              const ids = [...new Set(nearby.map(feature => String(feature.properties?.id || "")).filter(Boolean))];
              if (ids.length) selection.current(ids);
              return;
            }
            const content = document.createElement("div");
            content.className = "event-map__popup";
            const seen = new Set<string>();
            if (instance.getZoom() < 6 && nearby[0]?.properties?.id) {
              onEventHighlightRef.current?.(String(nearby[0].properties.id));
            }
            for (const feature of nearby) {
              const properties = feature.properties;
              if (!properties?.id || seen.has(String(properties.id))) continue;
              seen.add(String(properties.id));
              const link = document.createElement("a");
              link.href = eventPath({ id: String(properties.id), countryCode: isCountryCode(properties.countryCode) ? properties.countryCode : "kr" }, locale);
              link.textContent = String(properties.title);
              link.addEventListener("click", (click) => {
                if (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
                click.preventDefault();
                if (link.getAttribute("aria-busy") === "true") return;
                link.setAttribute("aria-busy", "true");
                void fetch(`/api/map-posters?ids=${encodeURIComponent(String(properties.id))}`, { signal: controller.signal })
                  .then(async (response) => {
                    if (!response.ok) throw new Error();
                    const events: FestivalEvent[] = await response.json();
                    if (!events[0]) throw new Error();
                    if (!disposed) { eventOpener.current = link; setOpenedEvent(events[0]); }
                  }).catch(() => {
                    if (!disposed) link.textContent = t("불러오지 못했어요. 다시 눌러주세요.");
                  }).finally(() => link.removeAttribute("aria-busy"));
              });
              content.appendChild(link);
            }
            if (seen.size) new lib.Popup({ offset: 12, maxWidth: "260px" }).setLngLat(event.lngLat).setDOMContent(content).addTo(instance);
          });
          for (const layer of ["event-clusters", "event-points"]) {
            instance.on("mouseenter", layer, () => { if (instance) instance.getCanvas().style.cursor = "pointer"; });
            instance.on("mouseleave", layer, () => { if (instance) instance.getCanvas().style.cursor = ""; });
          }
        });
      }
    }
    void start().catch((error) => { if (!disposed && error.name !== "AbortError") setFailed(true); });
    return () => { disposed = true; setPhoneCredits(false); setCreditsOpen(false); cleanupHover?.(); cleanupBasemap?.(); hoverGroup.current = null; leaveGroup.current = null; controller.abort(); observer?.disconnect(); marker.current?.remove(); marker.current = null; setPosterMap(null); openGroup.current = null; instance?.remove(); map.current = null; };
  }, [isPicker, fitToPoints, overview, country, retry]);

  // posterMap is set once the map has loaded, so a target given before that
  // (for example right after switching from the list view) still applies.
  useEffect(() => {
    if (!focusTarget || !posterMap) return;
    posterMap.stop();
    posterMap.flyTo({ center: [focusTarget.longitude, focusTarget.latitude], zoom: focusTarget.zoom ?? Math.max(posterMap.getZoom(), 10), duration: 700 });
  }, [focusTarget?.nonce, posterMap]);

  useEffect(() => {
    const source = posterMap?.getSource("user-location") as GeoJSONSource | undefined;
    if (!source) return;
    const circle = userLocation && accuracyCircle(userLocation);
    source.setData({ type: "FeatureCollection", features: userLocation ? [
      ...(circle ? [circle] : []),
      { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [userLocation.longitude, userLocation.latitude] } },
    ] : [] });
  }, [userLocation, posterMap]);

  useEffect(() => {
    const button = container.current?.querySelector<HTMLButtonElement>("[data-weather]");
    if (!button) return;
    button.setAttribute("aria-pressed", String(weatherOn));
    button.classList.toggle("is-active", weatherOn);
  }, [weatherOn, posterMap]);

  useEffect(() => {
    const button = container.current?.querySelector<HTMLButtonElement>("[data-churches]");
    if (!button) return;
    button.setAttribute("aria-pressed", String(churchesOn));
    button.classList.toggle("is-active", churchesOn);
  }, [churchesOn, posterMap]);

  useEffect(() => {
    const button = container.current?.querySelector<HTMLButtonElement>("[data-locate-me]");
    if (!button) return;
    button.setAttribute("aria-busy", String(locating));
    button.classList.toggle("is-locating", locating);
    button.classList.toggle("is-active", !!userLocation);
  }, [locating, userLocation, posterMap]);

  useEffect(() => {
    if (map.current?.getLayer("event-points")) map.current.setPaintProperty("event-points", "circle-color", ["case", ["==", ["get", "id"], selectedEventId || ""], SELECTED_MARKER, pointColor] as unknown as ExpressionSpecification);
  }, [selectedEventId, posterMap]);

  useEffect(() => {
    const root = container.current;
    for (const [selector, label] of [[".maplibregl-ctrl-zoom-in", t("확대")], [".maplibregl-ctrl-zoom-out", t("축소")], ["[data-globe-reset]", t("지구 전체 보기")], ["[data-locate-me]", t("내 주변 보기")], ["[data-weather]", t("날씨 보기")], ["[data-churches]", t("교회 보기")]]) {
      const button = root?.querySelector<HTMLElement>(selector);
      if (button) { button.title = label; button.setAttribute("aria-label", label); }
    }
    map.current?.getCanvas().setAttribute("aria-label", t("행사 지도"));
  }, [locale, posterMap, t]);

  // Place names follow the UI language without moving the map.
  useEffect(() => {
    for (const id of BASEMAP_LABEL_LAYERS) if (map.current?.getLayer(id)) map.current.setLayoutProperty(id, "text-field", labelField(locale));
  }, [locale, posterMap]);

  useEffect(() => {
    const source = map.current?.getSource("events") as GeoJSONSource | undefined;
    source?.setData(collection(points || []));
  }, [points]);

  useEffect(() => {
    if (!isPicker || !point || !map.current || !marker.current) return;
    const position = marker.current.getLngLat();
    if (Math.abs(position.lat - point.latitude) > 0.00001 || Math.abs(position.lng - point.longitude) > 0.00001 || !marker.current.getElement().isConnected) {
      marker.current.setLngLat([point.longitude, point.latitude]).addTo(map.current);
      map.current.easeTo({ center: [point.longitude, point.latitude], duration: 300 });
    }
  }, [isPicker, point?.latitude, point?.longitude]);

  if (failed) return <div className="event-map-fallback"><p role="status">{t("상세 지도를 불러오지 못했어요.")}<button type="button" onClick={() => setRetry((value) => value + 1)}>{t("다시 시도")}</button></p>{country === "kr" && <KoreaMap point={point} onPick={onPick} showHelp={false} />}</div>;
  return (
    <div className={`event-map-shell${overview ? " event-map-shell--overview" : ""}`}>
      <div ref={container} className={`event-map${isPicker ? " event-map--picker" : ""}`} role="region" aria-label={isPicker ? t("행사 위치 선택 지도") : t("행사 지도")} />
      {!isPicker && posterMap && <EventMapPosters map={posterMap} points={points || []} selectedEventId={selectedEventId} onSelectEvent={onSelectEvents ? event => selection.current?.([event.id]) : undefined} onOpenGroup={(group) => openGroup.current?.(group)} onHoverGroup={(group, position) => hoverGroup.current?.(group, position)} onLeaveGroup={() => leaveGroup.current?.()} onEventHighlight={onEventHighlightRef.current} highlightedId={highlightedId} />}
      {!isPicker && !overview && posterMap && weatherDay && <MapWeather map={posterMap} country={country} day={weatherDay} enabled={weatherOn} />}
      {!isPicker && !overview && posterMap && churchLayerKind(country) && <MapChurches map={posterMap} country={country} enabled={churchesOn} />}
      {!isPicker && <output ref={coordinates} className="event-map__coordinates" aria-hidden="true" />}
      {phoneCredits && <div className="map-credits">
        <button type="button" className="map-credits__toggle" aria-expanded={creditsOpen} aria-label={t("지도 출처")} title={t("지도 출처")} onClick={() => setCreditsOpen((value) => !value)}>i</button>
        {creditsOpen && <p className="map-credits__list">{BASEMAP_CREDITS.map(({ label, href }) => <a key={href} href={href} target="_blank" rel="noopener noreferrer">{label}</a>)}</p>}
      </div>}
      {!isPicker && <span className="event-map__reticle" aria-hidden="true" />}
      {clusterIds && <EventClusterDialog ids={clusterIds} onDismiss={() => setClusterIds(null)} />}
      {openedEvent && <EventPosterDialog event={openedEvent} opener={eventOpener} onDismiss={() => setOpenedEvent(null)} />}
    </div>
  );
}
