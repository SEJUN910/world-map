"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as GlMap, Marker } from "maplibre-gl";
import type { Locale } from "@/lib/i18n";
import { BASEMAP_GLYPHS, BASEMAP_SOURCE, basemapLayers, basemapSource, LOCAL_IDEOGRAPH_FONTS } from "@/lib/map-style";

type Point = { lng: number | null; lat: number | null; name: string; text: string; ref: string };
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
    const markers = new Map<number, Marker>();
    void import("maplibre-gl").then(lib => {
      if (!container.current || disposed) return;
      lib.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());
      // Keep narrative indices stable for pins, the selector and deep links.
      const coords = points.map(({ lng, lat }): [number, number] | null =>
        lng === null || lat === null ? null : [lng, lat]);
      const bounds = new lib.LngLatBounds();
      const plotted = coords.filter(point => point !== null);
      plotted.forEach(point => bounds.extend(point));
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
      if (connect && plotted.length === points.length) view.once("load", () => {
        if (disposed) return;
        view.addSource("route", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: plotted } } });
        view.addLayer({ id: "journey", source: "route", type: "line",
          paint: { "line-color": "#a74822", "line-width": 2.5, "line-dasharray": [2, 2] } });
      });
      coords.forEach((pos, i) => {
        if (!pos) return;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "journey-pin";
        button.textContent = String(i + 1);
        button.title = points[i].name;
        button.setAttribute("aria-label", (i + 1) + ". " + points[i].name);
        button.onclick = () => chooseRef.current(i);
        markers.set(i, new lib.Marker({ element: button }).setLngLat(pos).addTo(view));
      });
      // Keep densely grouped stop numbers readable at overview zoom. A leader
      // points back to the real coordinate, which never changes for navigation.
      function layoutPins() {
        const { clientWidth: width, clientHeight: height } = view.getContainer();
        const placed: { x: number; y: number }[] = [];
        const active = currentIndex.current;
        const ordered = [...markers].sort(([a], [b]) => Number(b === active) - Number(a === active));
        for (const [, marker] of ordered) {
          const pos = view.project(marker.getLngLat());
          const fits = (x: number, y: number) => x >= 20 && y >= 20 && x <= width - 20 && y <= height - 20 &&
            !(x > width - 60 && y < 90) && placed.every(p => Math.hypot(p.x - x, p.y - y) >= 37);
          let dx = 0, dy = 0;
          if (pos.x >= 0 && pos.x <= width && pos.y >= 0 && pos.y <= height && !fits(pos.x, pos.y)) {
            outer: for (const radius of [40, 62, 84]) {
              for (let n = 0; n < 12; n++) {
                const x = Math.round(radius * Math.cos(n * Math.PI / 6));
                const y = Math.round(radius * Math.sin(n * Math.PI / 6));
                if (!fits(pos.x + x, pos.y + y)) continue;
                dx = x;
                dy = y;
                break outer;
              }
            }
          }
          placed.push({ x: pos.x + dx, y: pos.y + dy });
          marker.setOffset([dx, dy]);
          const style = marker.getElement().style;
          style.setProperty("--leader", Math.max(0, Math.hypot(dx, dy) - 16) + "px");
          style.setProperty("--direction", Math.atan2(-dy, -dx) + "rad");
        }
      }
      layoutPins();
      view.on("moveend", layoutPins);
      focus.current = i => {
        markers.forEach((marker, n) => marker.getElement().setAttribute("aria-pressed", String(i === n)));
        const center = coords[i];
        if (!center) view.fitBounds(bounds, { padding: 44, duration: 400 });
        else view.easeTo({ center, zoom: Math.max(8, view.getZoom()), duration: 450 });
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
  const partial = points.some(p => p.lng === null);
  const site = tr("후보 지역", "Proposed area", "候選地區");
  const unplaced = tr("위치 미표시", "No marker", "未標位置");
  return <div className="journey-map">
    {points.map((_, i) => <span key={i} id={"map-" + (i + 1)} className="journey-target" />)}
    {partial && <div className="journey-scenes">
      <p>{tr("번호는 성경에 나오는 순서입니다. 색이 채워진 번호만 지도에 후보 지역을 표시합니다.",
        "Numbers follow the biblical account. Only filled numbers mark proposed areas on the map.",
        "編號依經文順序排列，只有實心編號在地圖上標出候選地區。")}</p>
      <div>{points.map((p, i) => <button type="button" key={i} data-unplaced={p.lng === null || undefined}
        aria-pressed={selected === i} onClick={() => choose(i)} title={p.name}
        aria-label={String(i + 1) + ". " + p.name + " · " + (p.lng === null ? unplaced : site)}>{i + 1}</button>)}</div>
    </div>}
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
    <div aria-live="polite">{point && <p><b>{point.ref}</b>{partial && <> · {point.lng === null ? unplaced : site}<br /></>}{!partial && " · "}{point.text}</p>}</div>
  </div>;
}
