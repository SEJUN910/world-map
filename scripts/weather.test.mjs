import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import ts from "typescript";
const compile = source => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`;
const { parseOpenMeteo, pickReasons, weekendEnd, OPEN_METEO_DAILY, weatherIcon, mapWeatherLabel, mapWeatherDay } = await import(compile(await readFile(new URL("../src/lib/weather.ts", import.meta.url), "utf8")));

const location = (codes, tmax = [10, 11], pop = [0, 80]) => ({ latitude: 37.5, longitude: 127, daily: { time: ["2026-11-29", "2026-11-30"], weather_code: codes, temperature_2m_max: tmax, temperature_2m_min: [1, 2], precipitation_probability_max: pop } });

test("Open-Meteo responses become one row per cell and day, matched by position", () => {
  assert.match(OPEN_METEO_DAILY, /weather_code/);
  const rows = parseOpenMeteo([{ lat: 37.5, lon: 127 }, { lat: 35, lon: 129 }], [location([1, 61]), location([0, 0], [18, 19])]);
  assert.equal(rows.length, 4);
  assert.deepEqual(rows[1], { lat: 37.5, lon: 127, day: "2026-11-30", code: 61, tmax: 11, tmin: 2, pop: 80 });
  assert.deepEqual(rows.slice(2).map((row) => [row.lat, row.tmax]), [[35, 18], [35, 19]]);
  // A single location is an object, not an array.
  assert.equal(parseOpenMeteo([{ lat: 1, lon: 2 }], location([3, 3])).length, 2);
});

test("bad or missing values are skipped or nulled, never stored as garbage", () => {
  const rows = parseOpenMeteo([{ lat: 1, lon: 2 }, { lat: 3, lon: 4 }], [
    { daily: { time: ["2026-11-29", "bad", "2026-12-01"], weather_code: [null, 2, 120], temperature_2m_max: ["x"], precipitation_probability_max: [130] } },
    { error: true },
  ]);
  assert.deepEqual(rows, []);
  const [row] = parseOpenMeteo([{ lat: 1, lon: 2 }], { daily: { time: ["2026-11-29"], weather_code: [2.4], temperature_2m_max: ["x"], precipitation_probability_max: [130] } });
  assert.deepEqual(row, { lat: 1, lon: 2, day: "2026-11-29", code: 2, tmax: null, tmin: null, pop: 100 });
  assert.deepEqual(parseOpenMeteo([{ lat: 1, lon: 2 }], null), []);
});

test("pick badges say when it is open and why the weather fits", () => {
  const base = { id: "x", tempMax: 7.6 };
  assert.deepEqual(pickReasons({ ...base, when: "today_last", weather: null, setting: "outdoor" }), [{ key: "오늘까지" }]);
  assert.deepEqual(pickReasons({ ...base, when: "today", weather: "wet", setting: "indoor" }), [{ key: "오늘 열려요" }, { key: "{weather} · 실내라 괜찮아요", values: { weather: "🌧️ 8°" } }]);
  assert.deepEqual(pickReasons({ ...base, when: "weekend", weather: "clear", setting: "outdoor" })[1], { key: "{weather} · 야외 나들이", values: { weather: "☀️ 8°" } });
  assert.deepEqual(pickReasons({ ...base, tempMax: null, when: "weekend", weather: "cloudy", setting: "unknown" })[1], { key: "{weather}", values: { weather: "☁️" } });
});

test("the strip's window ends on the coming Sunday (today when it is Sunday)", () => {
  assert.equal(weekendEnd("2026-11-29"), "2026-11-29"); // Sunday
  assert.equal(weekendEnd("2026-11-30"), "2026-12-06"); // Monday
  assert.equal(weekendEnd("2026-12-05"), "2026-12-06"); // Saturday
});

test("map weather: icons by WMO code, labels with high/low and likely rain, the day shown", () => {
  assert.deepEqual([0, 1, 2, 3, 45, 48, 51, 55, 61, 65, 80, 82, 71, 75, 85, 95, 99, 7].map(weatherIcon), ["☀️", "🌤️", "🌤️", "☁️", "🌫️", "🌫️", "🌦️", "🌦️", "🌧️", "🌧️", "🌧️", "🌧️", "🌨️", "🌨️", "🌨️", "⛈️", "⛈️", "☁️"]);
  const cell = { lat: 37.5, lon: 127, code: 0, tmax: 6.4, tmin: -2.5, pop: 10 };
  assert.equal(mapWeatherLabel(cell), "☀️ 6° / -2°");
  assert.equal(mapWeatherLabel({ ...cell, code: 61, pop: 70 }), "🌧️ 6° / -2° 💧70%");
  assert.equal(mapWeatherLabel({ ...cell, tmin: -0.4, pop: 50 }), "☀️ 6° / 0° 💧50%");
  assert.equal(mapWeatherLabel({ ...cell, tmax: null, tmin: null, pop: null }), "☀️");
  assert.equal(mapWeatherDay("2026-12-01", null), "2026-12-01");
  assert.equal(mapWeatherDay("2026-12-01", "2026-12-05"), "2026-12-05");
  // On Sunday the weekend range starts yesterday: show today.
  assert.equal(mapWeatherDay("2026-12-06", "2026-12-05"), "2026-12-06");
});
