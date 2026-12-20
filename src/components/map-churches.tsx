"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { GeoJSONSource, Map as MapLibreMap, MapLayerMouseEvent } from "maplibre-gl";
import type { CountryCode } from "@/lib/countries";
import { CHURCH_PATHS, DENOMINATION_LABELS, churchLayerKind, type ChurchCountry, type NearbyChurch } from "@/lib/churches";
import { formatDistance } from "@/lib/nearby";
import { localizedPath } from "@/lib/seo";
import type { Locale } from "@/lib/i18n";
import { useTranslations } from "./language-provider";

const SOURCE = "map-churches";
const LAYER = "map-churches";
// The festival layers stay on top (and clickable): churches go right under the first of them.
const EVENT_LAYERS = ["event-clusters", "event-major-glow", "event-points"];

/** A church spot for a link to the church map (?at= selects the church there). */
export function churchMapHref(country: ChurchCountry, church: { latitude: number; longitude: number }, locale: Locale) {
  return localizedPath(CHURCH_PATHS[country], locale, { at: `${church.latitude.toFixed(5)},${church.longitude.toFixed(5)}` });
}

/**
 * The church layer of a festival map: every church of the country as a small purple dot under
 * the festival markers. Off = nothing loaded. In a church map country a tapped dot opens a small
 * card (name, denomination, address, link to the church map); dot-only countries have no names.
 */
export function MapChurches({ map, country, enabled }: { map: MapLibreMap; country: CountryCode; enabled: boolean }) {
  const { t, locale } = useTranslations();
  const kind = churchLayerKind(country);
  const [state, setState] = useState<"idle" | "loading" | "ready" | "failed">("idle");
  const [count, setCount] = useState(0);
  const [picked, setPicked] = useState<NearbyChurch | null>(null);
  const [lookup, setLookup] = useState<"idle" | "loading" | "failed">("idle");

  useEffect(() => {
    setPicked(null);
    if (!enabled || !kind) { setState("idle"); return; }
    const controller = new AbortController();
    setState("loading");
    fetch(`/api/churches?country=${country}&shape=points`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("churches");
        const points = await response.json() as [number, number][];
        if (controller.signal.aborted) return;
        const data = { type: "FeatureCollection" as const, features: points.map((coordinates) => ({ type: "Feature" as const, properties: {}, geometry: { type: "Point" as const, coordinates } })) };
        const source = map.getSource(SOURCE) as GeoJSONSource | undefined;
        if (source) source.setData(data);
        else map.addSource(SOURCE, { type: "geojson", data });
        const before = EVENT_LAYERS.find((id) => map.getLayer(id));
        if (!map.getLayer(LAYER)) map.addLayer({
          id: LAYER, type: "circle", source: SOURCE,
          paint: {
            "circle-color": "#7c4dcc",
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 1.2, 8, 2.2, 12, 4, 15, 6],
            "circle-opacity": ["interpolate", ["linear"], ["zoom"], 4, 0.45, 10, 0.85],
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 9, 0, 12, 1.2],
          },
        }, before);
        setCount(points.length);
        setState("ready");
      })
      .catch((error) => { if (error?.name !== "AbortError") setState("failed"); });
    return () => {
      controller.abort();
      if (map.getLayer(LAYER)) map.removeLayer(LAYER);
      if (map.getSource(SOURCE)) map.removeSource(SOURCE);
    };
  }, [map, country, kind, enabled]);

  // A tap on a church dot (not on a festival above it): the church there, by name.
  useEffect(() => {
    if (!enabled || kind !== "full" || state !== "ready") return;
    let controller: AbortController | null = null;
    const onClick = (event: MapLayerMouseEvent) => {
      const layers = EVENT_LAYERS.filter((id) => map.getLayer(id));
      if (layers.length && map.queryRenderedFeatures(event.point, { layers }).length) return;
      const feature = event.features?.[0];
      if (!feature || feature.geometry.type !== "Point") return;
      const [longitude, latitude] = feature.geometry.coordinates;
      controller?.abort();
      controller = new AbortController();
      setLookup("loading"); setPicked(null);
      fetch(`/api/churches?country=${country}&near=${latitude.toFixed(5)},${longitude.toFixed(5)}`, { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error("church");
          const [nearest] = await response.json() as NearbyChurch[];
          if (!nearest) throw new Error("church");
          setPicked(nearest); setLookup("idle");
        })
        .catch((error) => { if (error?.name !== "AbortError") setLookup("failed"); });
    };
    const enter = () => { map.getCanvas().style.cursor = "pointer"; };
    const leave = () => { map.getCanvas().style.cursor = ""; };
    map.on("click", LAYER, onClick);
    map.on("mouseenter", LAYER, enter);
    map.on("mouseleave", LAYER, leave);
    return () => { controller?.abort(); map.off("click", LAYER, onClick); map.off("mouseenter", LAYER, enter); map.off("mouseleave", LAYER, leave); setLookup("idle"); };
  }, [map, country, kind, enabled, state]);

  if (!enabled || !kind) return null;
  const close = () => { setPicked(null); setLookup("idle"); };
  return <>
    <p className="map-churches-caption" role="status">
      <span className="map-churches-caption__dot" aria-hidden="true" />
      {state === "failed" ? t("교회를 불러오지 못했어요.")
        : state !== "ready" ? t("교회 불러오는 중…")
        : kind === "dots" ? t("교회 {count}곳 · 위치만 있어요", { count: count.toLocaleString(locale) })
        : t("교회 {count}곳 · 점을 누르면 이름이 보여요", { count: count.toLocaleString(locale) })}
    </p>
    {(picked || lookup !== "idle") && kind === "full" && <div className="map-church-card" role="dialog" aria-label={picked?.name || t("교회")}>
      {lookup === "loading" ? <p role="status">{t("불러오는 중…")}</p>
        : lookup === "failed" || !picked ? <p role="alert">{t("교회 정보를 불러오지 못했어요.")}</p>
        : <>
          <strong>{picked.name}</strong>
          <small>{[picked.denomination ? t(DENOMINATION_LABELS[picked.denomination]) : "", picked.address || ""].filter(Boolean).join(" · ")}</small>
          <Link href={churchMapHref(country as ChurchCountry, picked, locale)}>{t("교회 지도에서 보기")} →</Link>
        </>}
      <button type="button" className="map-church-card__close" onClick={close} aria-label={t("닫기")}>×</button>
    </div>}
  </>;
}

/** Up to three churches within 10 km of a festival, in its window (church map countries only). */
export function NearbyChurches({ country, latitude, longitude }: { country: CountryCode | undefined; latitude: number; longitude: number }) {
  const { t, locale } = useTranslations();
  const full = !!country && churchLayerKind(country) === "full";
  const [churches, setChurches] = useState<NearbyChurch[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!full || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
    const controller = new AbortController();
    setChurches(null); setFailed(false);
    fetch(`/api/churches?country=${country}&near=${latitude.toFixed(5)},${longitude.toFixed(5)}`, { signal: controller.signal })
      .then(async (response) => { if (!response.ok) throw new Error("church"); setChurches(await response.json() as NearbyChurch[]); })
      .catch((error) => { if (error?.name !== "AbortError") setFailed(true); });
    return () => controller.abort();
  }, [full, country, latitude, longitude]);
  if (!full || failed || !churches) return null;
  return <section className="nearby-churches" aria-labelledby={`nearby-churches-${latitude}-${longitude}`}>
    <h3 id={`nearby-churches-${latitude}-${longitude}`}>{t("근처 교회")}</h3>
    {churches.length ? <ul>
      {churches.map((church) => <li key={church.id}>
        <Link href={churchMapHref(country as ChurchCountry, church, locale)}>
          <strong>{church.name}</strong>
          <small>{[church.denomination ? t(DENOMINATION_LABELS[church.denomination]) : "", formatDistance(church.km * 1000)].filter(Boolean).join(" · ")}</small>
        </Link>
      </li>)}
    </ul> : <p>{t("10km 안에 등록된 교회가 없어요.")}</p>}
  </section>;
}
