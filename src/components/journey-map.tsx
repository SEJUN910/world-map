"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as GlMap, Marker } from "maplibre-gl";
import type { Locale } from "@/lib/i18n";
import { BASEMAP_GLYPHS, BASEMAP_SOURCE, basemapLayers, basemapSource, LOCAL_IDEOGRAPH_FONTS } from "@/lib/map-style";

type Point = { lng: number; lat: number; name: string; text: string; ref: string };
export function JourneyMap({ points, locale, connect }: { points: Point[]; locale: Locale; connect: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const focus = useRef<(index: number) => void>(() => {});
  const [selected, select] = useState(-1);
  function choose(index: number) {
    const hash = index < 0 ? "" : "#map-" + (index + 1);
    window.history.replaceState(window.history.state, "", location.pathname + location.search + hash);
    if (selected === index) focus.current(index);
    else select(index);
  }
  const chooseRef = useRef(choose);
  useEffect(() => { chooseRef.current = choose; });
  useEffect(() => {
    function readStop() {
      const index = Number(/^#map-([1-9]\d*)$/.exec(location.hash)?.[1]) - 1;
      if (!(index >= 0 && index < points.length)) return;
      select(index);
      container.current?.parentElement?.scrollIntoView({ block: "start" });
    }
    readStop();
    window.addEventListener("hashchange", readStop);
    return () => window.removeEventListener("hashchange", readStop);
  }, [points]);
  const [failed, setFailed] = useState(false);
  const tr = (ko: string, en: string, zh: string) => ({ ko, en, "zh-TW": zh })[locale];
  useEffect(() => {
    let map: GlMap | undefined;
    let disposed = false;
    const markers: Marker[] = [];
    void import("maplibre-gl").then(lib => {
      if (!container.current || disposed) return;
      lib.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());
      const coords = points.map(({ lng, lat }): [number, number] => [lng, lat]);
      const bounds = new lib.LngLatBounds();
      coords.forEach(point => bounds.extend(point));
      const view = map = new lib.Map({
        container: container.current, scrollZoom: false, bounds, fitBoundsOptions: { padding: 44 },
        localIdeographFontFamily: LOCAL_IDEOGRAPH_FONTS,
        style: {
          version: 8, glyphs: BASEMAP_GLYPHS,
          sources: { [BASEMAP_SOURCE]: basemapSource },
          layers: [
            { id: "paper", type: "background", paint: { "background-color": "#f8f6ee" } },
            { id: "sea", type: "fill", source: BASEMAP_SOURCE, "source-layer": "water", paint: { "fill-color": "#cfe2f7" } },
            { id: "borders", type: "line", source: BASEMAP_SOURCE, "source-layer": "boundary", maxzoom: 5,
              filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]], paint: { "line-color": "#879cac" } },
            ...basemapLayers(locale),
          ],
        },
      });
      view.addControl(new lib.NavigationControl({ showCompass: false }));
      if (connect) view.once("load", () => {
        if (disposed) return;
        view.addSource("route", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coords } } });
        view.addLayer({ id: "journey", source: "route", type: "line",
          paint: { "line-color": "#a74822", "line-width": 2.5, "line-dasharray": [2, 2] } });
      });
      coords.forEach((pos, i) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "journey-pin";
        button.textContent = String(i + 1);
        button.title = points[i].name;
        button.setAttribute("aria-label", (i + 1) + ". " + points[i].name);
        button.onclick = () => chooseRef.current(i);
        markers.push(new lib.Marker({ element: button }).setLngLat(pos).addTo(view));
      });
      focus.current = i => {
        markers.forEach((marker, n) => marker.getElement().setAttribute("aria-pressed", String(i === n)));
        if (i < 0) view.fitBounds(bounds, { padding: 44, duration: 400 });
        else view.easeTo({ center: coords[i], zoom: Math.max(7, view.getZoom()), duration: 450 });
      };
      focus.current(currentIndex.current);
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => {
      disposed = true;
      focus.current = () => {};
      markers.forEach(marker => marker.remove());
      map?.remove();
    };
  }, [points, locale, connect]);
  const currentIndex = useRef(-1);
  useEffect(() => { currentIndex.current = selected; focus.current(selected); }, [selected]);
  const point = points[selected];
  const label = tr("전체 지도", "Overview", "全圖");
  return <div className="journey-map">
    {points.map((_, i) => <span key={i} id={"map-" + (i + 1)} className="journey-target" />)}
    <div ref={container} hidden={failed} className="journey-canvas" />
    {failed && <p>{tr("지도를 열지 못했어요. 아래에서 장소별 기록을 읽을 수 있어요.", "Map unavailable. Read the stops below.", "地圖無法載入，請閱讀下方各站內容。")}</p>}
    <div className="journey-controls">
      <button disabled={selected <= 0} onClick={() => choose(selected - 1)}>← {tr("이전", "Back", "上一站")}</button>
      <select aria-label={tr("장소 선택", "Choose a stop", "選擇地點")} value={selected} onChange={e => choose(Number(e.target.value))}>
        <option value="-1">{label}</option>
        {points.map((p, i) => <option key={i} value={i}>{i + 1}. {p.name}</option>)}
      </select>
      <button onClick={() => choose(selected === points.length - 1 ? -1 : selected + 1)}>
        {selected === points.length - 1 ? label : tr("다음", "Next", "下一站")} →</button>
    </div>
    <div aria-live="polite">{point && <p><b>{point.ref}</b> · {point.text}</p>}</div>
  </div>;
}
