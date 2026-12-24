import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeMarkers, decodeMarkers } from "../src/lib/map-wire.ts";

test("map wire preserves 5,000 ordered points and excludes unrelated columns", () => {
  const points = Array.from({ length: 5000 }, (_, i) => ({
    id: String(i), title: '서울 🌍 </script> "é" ' + i, slug: "local-" + i,
    latitude: i / 100, longitude: -i / 100 || 0, countryCode: "fr", category: "other",
    ...(i % 20 === 0 ? { majorFestival: "spring" } : {}),
  }));
  const encoded = encodeMarkers(points.map(point => ({ ...point, tags: ["internal"], notes: "private", country_code: "fr" })));
  assert.deepEqual(decodeMarkers(encoded), points);
  assert.ok(Buffer.byteLength(encoded) < Buffer.byteLength(JSON.stringify(points)) * 0.8);
  assert.deepEqual(decodeMarkers(encodeMarkers([])), []);
});
