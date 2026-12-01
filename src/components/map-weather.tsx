"use client";
import { useEffect, useState } from "react";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import type { CountryCode } from "@/lib/countries";
import { todayInCountry } from "@/lib/events";
import { mapWeatherLabel, type MapWeatherCell } from "@/lib/weather";
import { useTranslations } from "./language-provider";

const SOURCE = "map-weather";
const LAYER = "map-weather";
// Basemap label layers, bottom to top (src/lib/map-style.ts), that stay above the weather.
const CITY_LABEL_LAYERS = ["basemap-place-city", "basemap-place-town", "basemap-place-local"];

// Each label ("☀️ 6° / -2°") is drawn once into an image: emoji need no map glyphs, and a
// symbol layer thins overlapping labels when zoomed out.
function labelImage(text: string) {
  const ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const font = "600 12px system-ui, -apple-system, 'Segoe UI', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";
  const measure = document.createElement("canvas").getContext("2d")!;
  measure.font = font;
  const width = Math.ceil(measure.measureText(text).width) + 16, height = 24;
  const canvas = document.createElement("canvas");
  canvas.width = width * ratio; canvas.height = height * ratio;
  const context = canvas.getContext("2d")!;
  context.scale(ratio, ratio);
  context.fillStyle = "rgba(255,255,255,0.94)";
  context.strokeStyle = "rgba(40,101,197,0.35)";
  context.lineWidth = 1;
  context.beginPath(); context.roundRect(0.5, 0.5, width - 1, height - 1, 11.5); context.fill(); context.stroke();
  context.font = font; context.fillStyle = "#1d2a44"; context.textBaseline = "middle";
  context.fillText(text, 8, height / 2 + 0.5);
  return { image: context.getImageData(0, 0, canvas.width, canvas.height), ratio };
}

/**
 * The weather layer of a country map: the day's forecast cells as labels under the event
 * dots, and a caption with the day and the Open-Meteo credit. Off = nothing loaded.
 */
export function MapWeather({ map, country, day, enabled }: { map: MapLibreMap; country: CountryCode; day: string; enabled: boolean }) {
  const { t, locale } = useTranslations();
  const [state, setState] = useState<"idle" | "loading" | "ready" | "failed">("idle");
  useEffect(() => {
    if (!enabled) { setState("idle"); return; }
    const controller = new AbortController();
    setState("loading");
    fetch(`/api/map-weather?country=${country}&day=${day}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("weather");
        const cells = await response.json() as MapWeatherCell[];
        if (controller.signal.aborted) return;
        const features = cells.map((cell) => {
          const text = mapWeatherLabel(cell);
          const id = `weather:${text}`;
          if (!map.hasImage(id)) { const { image, ratio } = labelImage(text); map.addImage(id, image, { pixelRatio: ratio }); }
          return { type: "Feature" as const, properties: { icon: id }, geometry: { type: "Point" as const, coordinates: [cell.lon, cell.lat] } };
        });
        const data = { type: "FeatureCollection" as const, features };
        const source = map.getSource(SOURCE) as GeoJSONSource | undefined;
        if (source) source.setData(data);
        else map.addSource(SOURCE, { type: "geojson", data });
        // Under the city/town names (higher layers win label collisions, so "서울" stays) but
        // above province, road and water names, which would otherwise hide most labels when
        // zoomed out; and under the grid and event layers (events stay clickable). A basemap
        // attached later goes below the grid, so then its names all sit under the weather.
        const before = CITY_LABEL_LAYERS.find((id) => map.getLayer(id)) ?? (map.getLayer("coordinate-grid") ? "coordinate-grid" : undefined);
        if (!map.getLayer(LAYER)) map.addLayer({ id: LAYER, type: "symbol", source: SOURCE, layout: { "icon-image": ["get", "icon"], "icon-allow-overlap": false, "icon-padding": 4 } }, before);
        setState("ready");
      })
      .catch((error) => { if (error?.name !== "AbortError") setState("failed"); });
    return () => {
      controller.abort();
      if (map.getLayer(LAYER)) map.removeLayer(LAYER);
      if (map.getSource(SOURCE)) map.removeSource(SOURCE);
    };
  }, [map, country, day, enabled]);
  if (!enabled) return null;
  return <p className="map-weather-caption" role="status">
    {state === "failed" ? t("날씨 정보를 불러오지 못했어요")
      : state !== "ready" ? t("날씨 불러오는 중…")
      : <>{t("{day} 날씨", { day: dayLabel(day, country, locale, t) })} · <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a></>}
  </p>;
}

function dayLabel(day: string, country: CountryCode, locale: string, t: (key: string) => string) {
  if (day === todayInCountry(country)) return t("오늘");
  return new Intl.DateTimeFormat(locale, { month: "numeric", day: "numeric", weekday: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
}
