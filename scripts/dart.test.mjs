import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import { geoContains } from "d3-geo";
const compile = (source) => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`;
const file = (name) => readFile(new URL(`../src/lib/${name}.ts`, import.meta.url), "utf8");
const nearbyUrl = compile((await file("nearby")).replace('"./countries"', JSON.stringify(compile(await file("countries")))));
const { boxAround, randomSpot, dartResult, circleRing, parseSpot, formatSpot, launchSetup, aimSpot, reachAt, nearestLand, settleInland, coastKm, pullAim, steadyAfter, spreadKm, scatter, PULL_DEADZONE_PX } = await import(compile((await file("dart")).replace('"./nearby"', JSON.stringify(nearbyUrl))));
const outline = async (name) => JSON.parse(await readFile(new URL(`../public/assets/${name}.json`, import.meta.url), "utf8"));
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

test("200 darts land on Korea, Taiwan and France", async () => {
  for (const [name, box] of [["korea", [124, 33, 132, 39]], ["taiwan", [118, 21.8, 123, 26.5]], ["france", [-5.5, 41.3, 9.8, 51.2]]]) {
    const geometry = await outline(name);
    const onLand = (p) => geoContains(geometry, [p.longitude, p.latitude]);
    const random = seeded(name.length * 7919);
    for (let i = 0; i < 200; i++) {
      const spot = randomSpot(box, onLand, random);
      assert.ok(onLand(spot), `${name} #${i} ${formatSpot(spot)}`);
    }
  }
});

test("a 시·도 box keeps darts near its events", () => {
  const busan = [{ latitude: 35.1, longitude: 129.0 }, { latitude: 35.2, longitude: 129.2 }];
  const box = boxAround(busan, 10);
  const random = seeded(3);
  for (let i = 0; i < 100; i++) {
    const spot = randomSpot(box, () => true, random);
    assert.ok(spot.latitude >= box[1] && spot.latitude <= box[3] && spot.longitude >= box[0] && spot.longitude <= box[2]);
  }
  assert.ok(box[1] < 35.1 - 0.08 && box[3] > 35.2 + 0.08, "padded by about 10 km");
  assert.equal(boxAround([], 10), null);
});

test("never-land falls back to an event's spot", () => {
  const spot = randomSpot([0, 0, 1, 1], () => false, seeded(1), [{ latitude: 5, longitude: 6 }], 10);
  assert.deepEqual(spot, { latitude: 5, longitude: 6 });
});

test("result tiers: hit within 10 km, near within 30/50, empty beyond with nearest five", () => {
  const seoul = { latitude: 37.5663, longitude: 126.9779 };
  const at = (km, id) => ({ id, latitude: seoul.latitude + km / 111.32, longitude: seoul.longitude });
  const points = [at(3, "a"), at(8, "b"), at(25, "c"), at(45, "d"), at(80, "e"), at(90, "f"), at(100, "g"), at(110, "h"), at(120, "i")];
  const hit = dartResult(points, seoul);
  assert.equal(hit.tier, "hit"); assert.equal(hit.radiusKm, 10); assert.deepEqual(hit.items.map((i) => i.id), ["a", "b"]);
  const near = dartResult(points.slice(2), seoul);
  assert.equal(near.tier, "near"); assert.equal(near.radiusKm, 30); assert.deepEqual(near.items.map((i) => i.id), ["c"]);
  const empty = dartResult(points.slice(4), seoul);
  assert.equal(empty.tier, "empty"); assert.deepEqual(empty.items.map((i) => i.id), ["e", "f", "g", "h", "i"]);
  assert.ok(Math.abs(empty.nearestMeters - 80_000) < 500);
  assert.equal(dartResult([], seoul).nearestMeters, null);
});

test("circle ring is closed and about the radius", () => {
  const ring = circleRing({ latitude: 36, longitude: 128 }, 10, 32);
  assert.equal(ring.length, 33);
  assert.deepEqual(ring[0], ring[32]);
  assert.ok(Math.abs((ring[8][1] - 36) * 111.32 - 10) < 0.01);
});

test("shared spots parse only inside the box", () => {
  const box = [124, 33, 132, 39];
  assert.deepEqual(parseSpot("36.4152,129.3651", box), { latitude: 36.4152, longitude: 129.3651 });
  assert.equal(parseSpot(formatSpot({ latitude: 36.41523, longitude: 129.36512 }), box)?.latitude, 36.4152);
  for (const bad of ["", "abc", "36.4", "10,10", "36.4,129.3;x", "1e1,2", 42, null, "36.4152, 129.3651 extra"]) assert.equal(parseSpot(bad, box), null, String(bad));
});

test("aimed throws: launcher below the box, every part of Korea within reach", async () => {
  const box = [124, 33, 132, 39];
  const { launch, swingDeg, reachKm } = launchSetup(box);
  assert.ok(launch.latitude < 33 && launch.longitude === 128);
  assert.ok(swingDeg >= 30 && swingDeg <= 70);
  const north = aimSpot(launch, 0, 100);
  assert.ok(Math.abs((north.latitude - launch.latitude) * 111.32 - 100) < 0.01 && north.longitude === launch.longitude);
  const east = aimSpot(launch, 90, 100);
  assert.ok(Math.abs(east.latitude - launch.latitude) < 1e-9 && east.longitude > launch.longitude);
  // Seoul, Busan, Jeju and Gangneung can all be reached by some direction and power.
  const geometry = await outline("korea");
  for (const [lat, lng] of [[37.57, 126.98], [35.18, 129.08], [33.5, 126.53], [37.75, 128.88]]) {
    let best = Infinity;
    for (let b = -swingDeg; b <= swingDeg; b += 0.5) for (let p = 0; p <= 1; p += 0.01) {
      const s = aimSpot(launch, b, reachAt(p, reachKm));
      best = Math.min(best, Math.hypot((s.latitude - lat) * 111.32, (s.longitude - lng) * 90));
    }
    assert.ok(best < 15, `${lat},${lng} within reach (${best.toFixed(1)} km)`);
  }
  assert.ok(geoContains(geometry, [127.5, 36.5]));
});

test("pulling back aims the other way; length is power, capped", () => {
  assert.equal(pullAim(3, 4, 150), null, "a tap is not a pull");
  const down = pullAim(0, 100, 150); // pulled down → shoots north
  assert.ok(Math.abs(down.bearing) < 1e-9 && down.power > 0.6 && down.power < 0.7);
  assert.ok(Math.abs(pullAim(-100, 0, 150).bearing - 90) < 1e-9, "pulled left → east");
  assert.ok(Math.abs(pullAim(100, 0, 150).bearing + 90) < 1e-9, "pulled right → west");
  assert.equal(pullAim(0, 900, 150).power, 1);
  assert.ok(pullAim(0, PULL_DEADZONE_PX, 150).power === 0);
  assert.ok(reachAt(0, 100) > 0 && reachAt(1, 100) === 100 && reachAt(5, 100) === 100);
});

test("a still hand settles; the landing circle grows with power and wobble", () => {
  let w = steadyAfter(0, 140, 16);
  assert.equal(w, 1);
  for (let i = 0; i < 120; i++) w = steadyAfter(w, 0, 16);
  assert.ok(w < 0.02, "about two seconds of stillness");
  assert.ok(spreadKm(500, 1, 1) > spreadKm(500, 1, 0) && spreadKm(500, 1, 0) > spreadKm(500, 0, 0));
  assert.ok(spreadKm(500, 1, 1, "hard") > spreadKm(500, 1, 1) && spreadKm(500, 1, 1, "easy") < spreadKm(500, 1, 1));
  const random = seeded(9), center = { latitude: 36, longitude: 128 };
  for (let i = 0; i < 200; i++) {
    const s = scatter(center, 20, random);
    assert.ok(Math.hypot((s.latitude - 36) * 111.32, (s.longitude - 128) * 111.32 * Math.cos(36 * Math.PI / 180)) <= 20.05);
  }
});

test("a sea spot moves to the nearest land", async () => {
  const geometry = await outline("korea");
  const onLand = (p) => geoContains(geometry, [p.longitude, p.latitude]);
  const sea = { latitude: 36.0, longitude: 130.4 };
  const land = nearestLand(sea, onLand, geometry);
  assert.ok(land && onLand(land));
  assert.ok(Math.hypot((land.latitude - sea.latitude) * 111.32, (land.longitude - sea.longitude) * 90) < 120, "the east coast, not far inland");
  const inland = { latitude: 36.5, longitude: 127.9 };
  assert.deepEqual(nearestLand(inland, onLand, geometry), inland);
  assert.equal(nearestLand(sea, () => false, geometry), null);
  assert.equal(nearestLand(sea, onLand, null), null);
});

test("a landed dart is settled a few km inland (the outlines are simplified)", async () => {
  const geometry = await outline("korea");
  const onLand = (p) => geoContains(geometry, [p.longitude, p.latitude]);
  const random = seeded(77);
  let near = 0;
  for (let i = 0; i < 300; i++) {
    const spot = randomSpot([125.9, 33.1, 131.0, 38.65], onLand, random);
    const settled = settleInland(spot, onLand, geometry);
    assert.ok(onLand(settled), formatSpot(settled));
    const before = coastKm(spot, geometry), after = coastKm(settled, geometry);
    assert.ok(after >= Math.min(before, 5) - 1e-6, `${formatSpot(spot)} ${before} → ${after}`);
    if (before < 5) { near++; assert.ok(after > before, `${formatSpot(spot)} moved inland`); }
  }
  assert.ok(near > 0);
  // Inland already: unchanged. Off the land: unchanged (the caller decides what a miss is).
  const seoul = { latitude: 37.55, longitude: 127.0 };
  assert.deepEqual(settleInland(seoul, onLand, geometry), seoul);
  const sea = { latitude: 36.0, longitude: 130.3 };
  assert.deepEqual(settleInland(sea, onLand, geometry), sea);
});
