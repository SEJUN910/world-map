"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap, MapGeoJSONFeature, PointLike } from "maplibre-gl";
import type { Feature, FeatureCollection, Geometry, Point, Position } from "geojson";
import { useTranslations } from "@/components/language-provider";
import { geoContains } from "d3-geo";
import { flagSrc } from "@/components/flag";
import { SMALL_COUNTRIES, labelPoint, type GlobeCountry } from "@/lib/church-globe";
import { flagBadge } from "@/lib/flag-badge";
import { globeZoom } from "@/lib/map-style";

// The /church home globe (.omc/plans/church-globe.md): countries with a Protestant history are
// coloured; a click flies there and opens the history. Korea, Taiwan and France also show their
// churches as dots, which lead to the church map. One finger (or the mouse) turns the globe and
// two fingers zoom it; the mouse wheel is left to the page, which scrolls past the globe (the
// zoom buttons zoom it on a computer).
type Shape = { i?: string; t: "Polygon" | "MultiPolygon"; c: Position[][] | Position[][][] };
type View = { center: [number, number]; zoom: number };

const LAND = "#eef2f8", HISTORY = "#8fb3ec", ACTIVE = "#4f86dd", OUTLINE = "#5d8bd0", DOT = "#14213d";
/** From this zoom a church dot is its own click target (the church map); the flags step aside. */
const DOTS_ZOOM = 3;
const hover: ExpressionSpecification = ["boolean", ["feature-state", "hover"], false];

/** Where to fly for a country: the middle of its outline (its largest part when it spreads round the world) at a zoom that fits it. */
function viewOf(shape: Shape): View {
  const polygons = (shape.t === "Polygon" ? [shape.c] : shape.c) as Position[][][];
  const box = (list: Position[][][]) => {
    let west = 180, south = 90, east = -180, north = -90;
    for (const polygon of list) for (const [x, y] of polygon[0]) { west = Math.min(west, x); east = Math.max(east, x); south = Math.min(south, y); north = Math.max(north, y); }
    return [west, south, east, north];
  };
  let [west, south, east, north] = box(polygons);
  if (east - west > 60) {
    const area = (polygon: Position[][]) => { const [w, s, e, n] = box([polygon]); return (e - w) * (n - s); };
    [west, south, east, north] = box([polygons.reduce((a, b) => (area(b) > area(a) ? b : a))]);
  }
  const span = Math.max(east - west, (north - south) * 1.4, 2);
  return { center: [(west + east) / 2, (south + north) / 2], zoom: Math.min(5.5, Math.max(2.4, Math.log2(360 / span) + 0.4)) };
}

export function ChurchGlobe({ countries }: { countries: GlobeCountry[] }) {
  const { t } = useTranslations();
  const router = useRouter();
  const container = useRef<HTMLDivElement>(null);
  // Set once the globe is up: flies to a country and calls `arrive` when there (false: no flight).
  const fly = useRef<((iso: string, arrive: () => void) => boolean) | null>(null);
  const started = useRef(false);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [going, setGoing] = useState<string | null>(null);
  const [choice, setChoice] = useState("");
  // `countries` comes sorted by name (the server sorts, so server and browser agree).
  const byIso = new Map(countries.map((country) => [country.iso, country]));

  /** The one way out: a click on the globe, a church dot or the select. The first choice wins. */
  function open(iso: string, churches = false) {
    const country = byIso.get(iso);
    if (!country || started.current) return;
    started.current = true;
    setGoing(iso);
    const path = churches && country.churches ? country.churches : country.path;
    router.prefetch(path);
    // A church dot opens its map at once (the globe is already zoomed in there); so does the
    // select before the globe is up or when it failed.
    if (churches || !fly.current?.(iso, () => router.push(path))) router.push(path);
  }
  const latest = useRef({ byIso, t, open });
  useLayoutEffect(() => { latest.current = { byIso, t, open }; });

  useEffect(() => {
    if (!container.current) return;
    let disposed = false;
    let instance: MapLibreMap | null = null;
    const controller = new AbortController();
    const { byIso: known, t: translate } = latest.current;
    const isDone = () => started.current;
    // Church dots carry their country as a number, so a cluster keeps it too (`n`).
    const withMap = [...known.values()].filter((country) => country.churches).map((country) => country.iso);
    (async () => {
      const [lib, world] = await Promise.all([
        import("maplibre-gl"),
        fetch("/assets/world.json", { signal: controller.signal }).then((response) => response.ok ? response.json() as Promise<Shape[]> : Promise.reject(new Error("world"))),
      ]);
      if (disposed || !container.current) return;
      lib.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());
      const views = new Map<string, View>();
      const land: FeatureCollection = { type: "FeatureCollection", features: world.map((shape, id) => {
        if (shape.i && known.has(shape.i)) views.set(shape.i, viewOf(shape));
        return { type: "Feature", id, properties: { iso: shape.i ?? "", history: !!shape.i && !!known.get(shape.i)?.history }, geometry: { type: shape.t, coordinates: shape.c } as Geometry };
      }) };
      // Countries too small for the outline file, shown as a dot when they have a history.
      const small: Feature<Point>[] = [];
      for (const [iso, center] of Object.entries(SMALL_COUNTRIES)) {
        if (!known.has(iso) || views.has(iso)) continue;
        views.set(iso, { center, zoom: 5 });
        small.push({ type: "Feature", id: small.length, properties: { iso }, geometry: { type: "Point", coordinates: center } });
      }
      // A round flag for every country with a page, inside its outline (or on its dot).
      const flags: Feature<Point>[] = [];
      for (const country of known.values()) {
        const shape = world.find((candidate) => candidate.i === country.iso);
        const center = shape
          ? labelPoint((shape.t === "Polygon" ? [shape.c] : shape.c) as [number, number][][][], (polygon, point) => geoContains({ type: "Polygon", coordinates: polygon }, point))
          : views.get(country.iso)?.center;
        if (center) flags.push({ type: "Feature", id: flags.length, properties: { iso: country.iso, rank: country.churches ? 0 : 1 }, geometry: { type: "Point", coordinates: center } });
      }
      instance = new lib.Map({
        container: container.current,
        style: {
          version: 8,
          projection: { type: "globe" },
          sources: {
            land: { type: "geojson", data: land },
            small: { type: "geojson", data: { type: "FeatureCollection", features: small } },
            churches: { type: "geojson", data: { type: "FeatureCollection", features: [] }, cluster: true, clusterRadius: 26, clusterMaxZoom: 7, clusterProperties: { n: ["max", ["get", "n"]] } },
          },
          layers: [
            { id: "space", type: "background", paint: { "background-color": "#f4f8fd" } },
            { id: "land-fill", type: "fill", source: "land", paint: { "fill-color": ["case", ["all", ["get", "history"], hover], ACTIVE, ["get", "history"], HISTORY, LAND] } },
            { id: "land-outline", type: "line", source: "land", paint: { "line-color": OUTLINE, "line-width": 0.7, "line-opacity": 0.6 } },
            { id: "small-countries", type: "circle", source: "small", paint: { "circle-color": ["case", hover, ACTIVE, HISTORY], "circle-radius": 5, "circle-stroke-color": OUTLINE, "circle-stroke-width": 1 } },
            { id: "church-dots", type: "circle", source: "churches", paint: {
              "circle-color": DOT, "circle-opacity": 0.8, "circle-stroke-color": "#ffffff", "circle-stroke-width": ["case", ["has", "point_count"], 1, 0],
              "circle-radius": ["case", ["has", "point_count"], ["step", ["get", "point_count"], 3, 20, 4, 100, 5, 500, 6.5], 2],
            } },
          ],
        },
        center: [115, 25],
        // The box is only the globe (the home page also has a title over it), so it can fill more.
        zoom: globeZoom(container.current, 0.86),
        minZoom: -0.5, maxZoom: 6.5,
        renderWorldCopies: false, attributionControl: false,
        locale: { "NavigationControl.ZoomIn": translate("확대"), "NavigationControl.ZoomOut": translate("축소"), "Map.Title": translate("나라별 교회 역사 지구본") },
      });
      instance.dragRotate.disable();
      instance.scrollZoom.disable();
      instance.touchZoomRotate.disableRotation();
      instance.addControl(new lib.NavigationControl({ showCompass: false }), "top-right");
      const tip = new lib.Popup({ closeButton: false, closeOnClick: false, focusAfterOpen: false, offset: 12, className: "country-hover-popup" });

      // The country (and whether it is a church dot) under a point; touch gets a wider target.
      // Seen whole, Korea and Taiwan are mostly dots: there the country (its history) is the
      // target, and the dots lead to the church map once the globe is zoomed in.
      const pick = (point: { x: number; y: number }, radius: number): { iso: string; churches: boolean; feature: MapGeoJSONFeature } | null => {
        if (!instance) return null;
        const box: [PointLike, PointLike] = [[point.x - radius, point.y - radius], [point.x + radius, point.y + radius]];
        const layers = instance.getZoom() >= DOTS_ZOOM ? [...(instance.getLayer("country-flags-near") ? ["country-flags-near"] : []), "church-dots", "small-countries", "land-fill"]
          : instance.getLayer("country-flags") ? ["country-flags", "small-countries", "land-fill"] : ["small-countries", "land-fill"];
        for (const feature of instance.queryRenderedFeatures(box, { layers })) {
          const iso = feature.layer.id === "church-dots" ? withMap[feature.properties?.n] : feature.properties?.iso;
          if (typeof iso === "string" && known.has(iso)) return { iso, churches: feature.layer.id === "church-dots", feature };
        }
        return null;
      };
      let hovered: MapGeoJSONFeature | null = null;
      const setHover = (feature: MapGeoJSONFeature | null) => {
        if (!instance || hovered?.id === feature?.id && hovered?.source === feature?.source) return;
        if (hovered && hovered.source !== "churches") instance.setFeatureState({ source: hovered.source, id: hovered.id }, { hover: false });
        hovered = feature;
        if (feature && feature.source !== "churches") instance.setFeatureState({ source: feature.source, id: feature.id }, { hover: true });
      };
      const clear = () => { if (isDone() || !instance) return; setHover(null); tip.remove(); instance.getCanvas().style.cursor = ""; };
      instance.on("mousemove", (event) => {
        if (!instance || isDone()) return;
        const found = pick(event.point, 2);
        const country = found && latest.current.byIso.get(found.iso);
        if (!found || !country) return clear();
        setHover(found.feature);
        instance.getCanvas().style.cursor = "pointer";
        // Names follow a language switch (the page stays mounted).
        tip.setLngLat(event.lngLat).setText(found.churches ? `${country.name} · ${latest.current.t("교회 지도")}` : country.name).addTo(instance);
      });
      instance.on("mouseout", clear);
      instance.on("dragstart", clear);
      instance.on("click", (event) => {
        const original = event.originalEvent;
        if (isDone() || original.button !== 0 || original.metaKey || original.ctrlKey || original.shiftKey || original.altKey) return;
        const touch = (original as PointerEvent).pointerType === "touch" || window.matchMedia("(pointer: coarse)").matches;
        const found = pick(event.point, touch ? 10 : 3);
        if (found) latest.current.open(found.iso, found.churches);
      });

      fly.current = (iso, arrive) => {
        const view = views.get(iso);
        if (!instance || !view || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
        tip.remove();
        setHover(null);
        instance.getCanvas().style.cursor = "";
        instance.stop();
        // The flight leads to the page; gestures must not interrupt it.
        for (const handler of [instance.dragPan, instance.scrollZoom, instance.doubleClickZoom, instance.touchZoomRotate, instance.keyboard]) handler.disable();
        instance.once("moveend", arrive);
        instance.flyTo({ ...view, duration: 1400, essential: true });
        return true;
      };

      instance.on("load", () => {
        if (disposed || !instance) return;
        setState("ready");
        // Flags once the globe is up; overlapping ones give way (the church-map countries win).
        void Promise.all(flags.map(async (flag) => {
          const iso = flag.properties!.iso as string;
          const badge = await flagBadge(flagSrc(iso), { size: 18 }).catch(() => null);
          if (!badge || disposed || !instance) return null;
          instance.addImage(`flag-${iso}`, badge, { pixelRatio: 2 });
          return flag;
        })).then((drawn) => {
          const features = drawn.filter((flag): flag is Feature<Point> => !!flag);
          if (disposed || !instance || !features.length) return;
          instance.addSource("flags", { type: "geojson", data: { type: "FeatureCollection", features } });
          const layout = { "icon-image": ["concat", "flag-", ["get", "iso"]] as ExpressionSpecification, "symbol-sort-key": ["get", "rank"] as ExpressionSpecification, "icon-padding": 0 };
          instance.addLayer({ id: "country-flags", type: "symbol", source: "flags", maxzoom: DOTS_ZOOM, layout: { ...layout, "icon-size": ["interpolate", ["linear"], ["zoom"], 0, 0.85, 2.5, 1.1] } });
          // Closer in, Korea, Taiwan and France are their church dots; the other flags stay.
          instance.addLayer({ id: "country-flags-near", type: "symbol", source: "flags", minzoom: DOTS_ZOOM, filter: ["==", ["get", "rank"], 1], layout: { ...layout, "icon-size": 1.1 } });
        });
        // Church dots after the globe is up: [longitude, latitude] only.
        void Promise.all(withMap.map((iso, n) => fetch(`/api/churches?country=${iso}&shape=points`, { signal: controller.signal })
          .then((response) => response.ok ? response.json() as Promise<[number, number][]> : [])
          .then((points) => points.map((coordinates): Feature<Point> => ({ type: "Feature", properties: { n }, geometry: { type: "Point", coordinates } })))
          .catch(() => [] as Feature<Point>[])))
          .then((lists) => { if (!disposed) (instance?.getSource("churches") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: lists.flat() }); });
      });
      instance.on("error", (event) => console.warn("map", event.error?.message));
    })().catch((error) => { if (!disposed) { console.error(error); setState("failed"); } });
    return () => { disposed = true; fly.current = null; controller.abort(); instance?.remove(); };
    // The globe is made once; names, paths and `open` are read through `latest`.
  }, []);

  const goingName = going ? byIso.get(going)?.name : null;
  return <section className="church-globe" aria-label={t("나라별 교회 역사 지구본")}>
    {/* Arrow keys only change the choice; the button opens it (a select must not navigate on change). */}
    <form className="church-globe__pick" onSubmit={(event) => { event.preventDefault(); if (choice) open(choice); }}>
      <select aria-label={t("나라 선택")} value={going ?? choice} onChange={(event) => setChoice(event.target.value)}>
        <option value="" disabled>{t("나라 선택")}</option>
        {countries.map((country) => <option key={country.iso} value={country.iso}>{country.name}</option>)}
      </select>
      <button type="submit" aria-disabled={!choice || !!going}>{t("보기")}</button>
    </form>
    <div className="church-globe__map" ref={container} />
    {state === "loading" && <div className="church-globe__placeholder" aria-hidden="true"><span /><p>{t("지도 불러오는 중…")}</p></div>}
    {state === "failed" && <p className="church-globe__failed">{t("지도를 불러오지 못했어요.")}</p>}
    <p className="church-globe__legend">
      <span><span className="church-globe__key church-globe__key--history" aria-hidden="true" />{t("개신교 역사가 있는 나라 {count}곳", { count: countries.filter((country) => country.history).length })}</span>
      <span><span className="church-globe__key church-globe__key--church" aria-hidden="true" />{t("교회 지도: {countries}", { countries: countries.filter((country) => country.churches).map((country) => country.name).join(" · ") })} (© OpenStreetMap)</span>
    </p>
    <p className="visually-hidden" role="status">{goingName ? t("{country} 페이지로 이동 중…", { country: goingName }) : ""}</p>
  </section>;
}
