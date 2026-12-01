// Open-Meteo forecast parsing and the reason badges of the "good to go now" strip
// (.omc/plans/now-picks-weather.md). No server-only imports: tests load it directly.

export const OPEN_METEO_DAILY = "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max";

export type WeatherRow = { lat: number; lon: number; day: string; code: number; tmax: number | null; tmin: number | null; pop: number | null };
type Daily = { time?: unknown; weather_code?: unknown; temperature_2m_max?: unknown; temperature_2m_min?: unknown; precipitation_probability_max?: unknown };

const num = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : null;

/**
 * One Open-Meteo response (a single location object, or an array when several
 * coordinates were asked) → rows for store_weather. Locations are matched by
 * position, because Open-Meteo snaps coordinates to its own grid.
 */
export function parseOpenMeteo(cells: { lat: number; lon: number }[], body: unknown): WeatherRow[] {
  const locations = Array.isArray(body) ? body : [body];
  const rows: WeatherRow[] = [];
  cells.forEach((cell, index) => {
    const daily = (locations[index] as { daily?: Daily } | undefined)?.daily;
    if (!daily || !Array.isArray(daily.time)) return;
    daily.time.forEach((day, i) => {
      const code = num((daily.weather_code as unknown[] | undefined)?.[i]);
      if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || code === null || code < 0 || code > 99) return;
      const pop = num((daily.precipitation_probability_max as unknown[] | undefined)?.[i]);
      rows.push({
        lat: cell.lat, lon: cell.lon, day, code: Math.round(code),
        tmax: num((daily.temperature_2m_max as unknown[] | undefined)?.[i]),
        tmin: num((daily.temperature_2m_min as unknown[] | undefined)?.[i]),
        pop: pop === null ? null : Math.min(100, Math.max(0, Math.round(pop))),
      });
    });
  });
  return rows;
}

export type WhenCode = "today_last" | "today" | "weekend";
export type WeatherCode = "clear" | "cloudy" | "wet" | "hot" | "cold";
export type NowPick = { id: string; when: WhenCode; weather: WeatherCode | null; tempMax: number | null; setting: "indoor" | "outdoor" | "unknown" };

const WHEN_LABELS: Record<WhenCode, string> = { today_last: "오늘까지", today: "오늘 열려요", weekend: "이번 주말" };
const WEATHER_ICONS: Record<WeatherCode, string> = { clear: "☀️", cloudy: "☁️", wet: "🌧️", hot: "🥵", cold: "🥶" };

/** Badges for a pick: when it is open, then the weather and why it fits (translation keys + values). */
export function pickReasons(pick: NowPick): { key: string; values?: Record<string, string | number> }[] {
  const reasons: { key: string; values?: Record<string, string | number> }[] = [{ key: WHEN_LABELS[pick.when] }];
  if (pick.weather) {
    const temp = pick.tempMax === null ? "" : ` ${Math.round(pick.tempMax)}°`;
    const icon = `${WEATHER_ICONS[pick.weather]}${temp}`;
    if (pick.setting === "indoor" && (pick.weather === "wet" || pick.weather === "hot" || pick.weather === "cold")) reasons.push({ key: "{weather} · 실내라 괜찮아요", values: { weather: icon } });
    else if (pick.setting === "outdoor" && pick.weather === "clear") reasons.push({ key: "{weather} · 야외 나들이", values: { weather: icon } });
    else reasons.push({ key: "{weather}", values: { weather: icon } });
  }
  return reasons;
}

/** Saturday–Sunday containing or following today (the strip's window ends on that Sunday). */
export function weekendEnd(today: string) {
  const date = new Date(`${today}T00:00:00Z`);
  const weekday = date.getUTCDay();
  date.setUTCDate(date.getUTCDate() + (weekday === 0 ? 0 : 7 - weekday));
  return date.toISOString().slice(0, 10);
}

// ---- Weather layer on the map (.omc/plans/map-weather.md).
export type MapWeatherCell = { lat: number; lon: number; code: number; tmax: number | null; tmin: number | null; pop: number | null };

/** WMO weather code → one icon (Open-Meteo daily weather_code). */
export function weatherIcon(code: number) {
  if (code === 0) return "☀️";
  if (code <= 2) return "🌤️";
  if (code === 3) return "☁️";
  if (code === 45 || code === 48) return "🌫️";
  if (code >= 51 && code <= 57) return "🌦️";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "🌧️";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "🌨️";
  if (code >= 95) return "⛈️";
  return "☁️";
}

/** "☀️ 6° / -2°", plus "💧70%" when rain is likely (50% or more). */
export function mapWeatherLabel(cell: MapWeatherCell) {
  const temps = [cell.tmax, cell.tmin].filter((value): value is number => value !== null).map((value) => `${Math.round(value) === 0 ? 0 : Math.round(value)}°`).join(" / ");
  const rain = cell.pop !== null && cell.pop >= 50 ? ` 💧${cell.pop}%` : "";
  return `${weatherIcon(cell.code)} ${temps}${rain}`.trim();
}

/** The day the layer shows: today, or the weekend's first day still ahead when the weekend filter is on. */
export function mapWeatherDay(today: string, weekendFrom: string | null) {
  return weekendFrom && weekendFrom > today ? weekendFrom : today;
}
