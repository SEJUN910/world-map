// "지도 다트 던지기" (.omc/plans/map-dart.md): where a dart lands and what is around it.
// Pure: the land test (a country outline) is passed in, so this runs in tests without d3.
import { distanceMeters, NEARBY_RADII_KM } from "./nearby";

export type LatLng = { latitude: number; longitude: number };
/** [west, south, east, north] */
export type Box = [number, number, number, number];
export type DartPoint = LatLng & { id: string };

const KM_PER_DEGREE = 111.32;
/** The box around points, widened by padKm on each side (null without points). */
export function boxAround(points: readonly LatLng[], padKm: number): Box | null {
  const valid = points.filter((point) => Number.isFinite(point.latitude) && Number.isFinite(point.longitude));
  if (!valid.length) return null;
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { latitude, longitude } of valid) {
    west = Math.min(west, longitude); east = Math.max(east, longitude);
    south = Math.min(south, latitude); north = Math.max(north, latitude);
  }
  const padLat = padKm / KM_PER_DEGREE;
  const padLng = padKm / (KM_PER_DEGREE * Math.max(0.2, Math.cos(((south + north) / 2) * Math.PI / 180)));
  return [west - padLng, south - padLat, east + padLng, north + padLat];
}

/**
 * A random spot in the box that is on land. Uniform by area (latitude by sine), so every
 * square kilometre is as likely; after `tries` misses, a random point's own spot.
 */
export function randomSpot(box: Box, onLand: (point: LatLng) => boolean, random: () => number = Math.random, fallback: readonly LatLng[] = [], tries = 2000): LatLng {
  const [west, south, east, north] = box;
  const sinS = Math.sin(south * Math.PI / 180), sinN = Math.sin(north * Math.PI / 180);
  for (let i = 0; i < tries; i++) {
    const latitude = Math.asin(sinS + random() * (sinN - sinS)) * 180 / Math.PI;
    const point = { latitude, longitude: west + random() * (east - west) };
    if (onLand(point)) return point;
  }
  if (fallback.length) {
    const pick = fallback[Math.floor(random() * fallback.length)];
    return { latitude: pick.latitude, longitude: pick.longitude };
  }
  return { latitude: (south + north) / 2, longitude: (west + east) / 2 };
}

export type DartResult = {
  /** "hit": something within 10 km; "near": within 30 or 50 km; "empty": nothing within 50 km. */
  tier: "hit" | "near" | "empty";
  radiusKm: number;
  /** Every event within radiusKm (for "empty": the nearest five), nearest first. */
  items: { id: string; meters: number }[];
  nearestMeters: number | null;
};
export function dartResult(points: readonly DartPoint[], spot: LatLng): DartResult {
  const measured = points
    .filter((point) => Number.isFinite(point.latitude) && Number.isFinite(point.longitude))
    .map((point) => ({ id: point.id, meters: distanceMeters(spot, point) }))
    .sort((a, b) => a.meters - b.meters || (a.id < b.id ? -1 : 1));
  const nearestMeters = measured[0]?.meters ?? null;
  for (const radiusKm of NEARBY_RADII_KM) {
    const items = measured.filter((item) => item.meters <= radiusKm * 1000);
    if (items.length) return { tier: radiusKm === NEARBY_RADII_KM[0] ? "hit" : "near", radiusKm, items, nearestMeters };
  }
  return { tier: "empty", radiusKm: NEARBY_RADII_KM[NEARBY_RADII_KM.length - 1], items: measured.slice(0, 5), nearestMeters };
}

/** A circle of radiusKm around center as a closed ring of [lng, lat] (for a map polygon). */
export function circleRing(center: LatLng, radiusKm: number, steps = 64): [number, number][] {
  const ring: [number, number][] = [];
  const dLat = radiusKm / KM_PER_DEGREE;
  const dLng = radiusKm / (KM_PER_DEGREE * Math.max(0.01, Math.cos(center.latitude * Math.PI / 180)));
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    ring.push([center.longitude + dLng * Math.cos(angle), center.latitude + dLat * Math.sin(angle)]);
  }
  return ring;
}

/** "36.4152,129.3651" → a spot inside the box, else null (shared links). */
export function parseSpot(value: unknown, box: Box): LatLng | null {
  if (typeof value !== "string" || value.length > 40) return null;
  const match = /^(-?\d{1,2}(?:\.\d{1,6})?),(-?\d{1,3}(?:\.\d{1,6})?)$/.exec(value.trim());
  if (!match) return null;
  const latitude = Number(match[1]), longitude = Number(match[2]);
  const [west, south, east, north] = box;
  return latitude >= south && latitude <= north && longitude >= west && longitude <= east ? { latitude, longitude } : null;
}
export function formatSpot(spot: LatLng) {
  return `${spot.latitude.toFixed(4)},${spot.longitude.toFixed(4)}`;
}

// ---- Aimed throws: a swinging direction and a power gauge (press, hold, release).
/** Where darts are launched from (below the box's bottom centre), how far the direction swings and the reach at full power. */
export function launchSetup(box: Box): { launch: LatLng; swingDeg: number; reachKm: number } {
  const [west, south, east, north] = box;
  const heightKm = (north - south) * KM_PER_DEGREE;
  const halfWidthKm = ((east - west) / 2) * KM_PER_DEGREE * Math.cos(((south + north) / 2) * Math.PI / 180);
  const gapKm = heightKm * 0.14;
  // The swing reaches the middle of the box's sides; full power reaches its top corners.
  const swingDeg = Math.max(30, Math.min(70, Math.atan2(halfWidthKm, heightKm / 2 + gapKm) * 180 / Math.PI));
  return { launch: { latitude: south - gapKm / KM_PER_DEGREE, longitude: (west + east) / 2 }, swingDeg, reachKm: Math.hypot(halfWidthKm, heightKm + gapKm) * 1.03 };
}
/** The spot `km` away from `from`, `bearingDeg` clockwise from north (flat-map approximation, fine at country size). */
export function aimSpot(from: LatLng, bearingDeg: number, km: number): LatLng {
  const angle = bearingDeg * Math.PI / 180;
  const latitude = from.latitude + (km * Math.cos(angle)) / KM_PER_DEGREE;
  const middle = ((from.latitude + latitude) / 2) * Math.PI / 180;
  return { latitude, longitude: from.longitude + (km * Math.sin(angle)) / (KM_PER_DEGREE * Math.max(0.01, Math.cos(middle))) };
}
// ---- Pull and release (a slingshot): drag back on the map, the dart goes the other way.
/** Below this many pixels a drag is a tap, not a pull. */
export const PULL_DEADZONE_PX = 12;
/**
 * A pull of (dx, dy) screen pixels (from where the finger went down to where it is now) as a
 * direction (degrees clockwise from north, the opposite of the pull) and a power of 0–1
 * (the pull's length over maxPullPx, capped). null within the dead zone.
 */
export function pullAim(dx: number, dy: number, maxPullPx: number): { bearing: number; power: number } | null {
  const length = Math.hypot(dx, dy);
  if (!Number.isFinite(length) || length < PULL_DEADZONE_PX) return null;
  // The shot goes along (-dx, -dy); screen y grows downwards, north is up.
  const bearing = Math.atan2(-dx, dy) * 180 / Math.PI;
  return { bearing, power: Math.min(1, (length - PULL_DEADZONE_PX) / Math.max(1, maxPullPx - PULL_DEADZONE_PX)) };
}
/** How unsteady the hand is: 0 (still) – 1. Movement raises it, holding still lets it settle. */
export function steadyAfter(wobble: number, movedPx: number, elapsedMs: number): number {
  const settled = wobble * Math.exp(-Math.max(0, elapsedMs) / 420);
  return Math.min(1, settled + Math.max(0, movedPx) / 70);
}
export const LEVELS = { easy: 0.55, normal: 1, hard: 1.7 } as const;
export type Level = keyof typeof LEVELS;
/** The radius (km) the dart may land in around the aimed spot: wider with power and an unsteady hand. */
export function spreadKm(reachKm: number, power: number, wobble: number, level: Level = "normal"): number {
  const p = Math.max(0, Math.min(1, power)), w = Math.max(0, Math.min(1, wobble));
  return reachKm * (0.015 + 0.07 * p) * (0.35 + 0.65 * w) * LEVELS[level];
}
/** A spot uniformly inside the circle of radiusKm around center. */
export function scatter(center: LatLng, radiusKm: number, random: () => number = Math.random): LatLng {
  return aimSpot(center, random() * 360, radiusKm * Math.sqrt(random()));
}
/** Distance for a power of 0–1: even the weakest shot leaves the launcher. */
export function reachAt(power: number, reachKm: number): number {
  return (0.06 + 0.94 * Math.max(0, Math.min(1, power))) * reachKm;
}
/**
 * The closest spot on land to `spot`: the nearest point of the outline's edge, moved a little
 * inland. `outline` is a GeoJSON Polygon or MultiPolygon; null when no such spot is found.
 */
type Outline = { type: string; coordinates?: unknown } | null;
/**
 * The closest points of the outline's edges to `spot` (up to `keep`, nearest first), as flat
 * kilometres east (x) and north (y) of the spot. Flat is fine at these distances.
 */
function nearestEdges(spot: LatLng, outline: Outline, keep: number) {
  const polygons = outline?.type === "Polygon" ? [outline.coordinates as number[][][]] : outline?.type === "MultiPolygon" ? outline.coordinates as number[][][][] : [];
  const scale = KM_PER_DEGREE * Math.max(0.01, Math.cos(spot.latitude * Math.PI / 180));
  const best: { x: number; y: number; km: number }[] = [];
  for (const polygon of polygons) for (const ring of polygon) {
    for (let i = 1; i < ring.length; i++) {
      const ax = (ring[i - 1][0] - spot.longitude) * scale, ay = (ring[i - 1][1] - spot.latitude) * KM_PER_DEGREE;
      const bx = (ring[i][0] - spot.longitude) * scale, by = (ring[i][1] - spot.latitude) * KM_PER_DEGREE;
      const dx = bx - ax, dy = by - ay, length = dx * dx + dy * dy;
      const along = length ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length)) : 0;
      const x = ax + dx * along, y = ay + dy * along, km = Math.hypot(x, y);
      if (best.length < keep || km < best[best.length - 1].km) {
        best.push({ x, y, km });
        best.sort((one, other) => one.km - other.km);
        if (best.length > keep) best.pop();
      }
    }
  }
  return { best, scale };
}
/** Kilometres from `spot` to the outline's nearest edge (Infinity without an outline). */
export function coastKm(spot: LatLng, outline: Outline): number {
  return nearestEdges(spot, outline, 1).best[0]?.km ?? Infinity;
}

/**
 * The outlines are simplified (a few hundred points), so a spot on their land can sit in the
 * basemap's sea by a few kilometres. A landed dart is moved straight away from the nearest
 * edge until it is `marginKm` inland (less on islands too small for that); else it stays.
 */
export function settleInland(spot: LatLng, onLand: (point: LatLng) => boolean, outline: Outline, marginKm = 5): LatLng {
  if (!onLand(spot)) return spot;
  const { best, scale } = nearestEdges(spot, outline, 1);
  const edge = best[0];
  if (!edge || edge.km >= marginKm) return spot;
  // Inland: from the edge point through the spot. On the edge itself there is no direction.
  if (edge.km < 1e-6) return spot;
  for (const margin of [marginKm, marginKm * 0.6, marginKm * 0.3]) {
    if (margin <= edge.km) break;
    const move = (edge.km - margin) / edge.km; // negative: away from the edge
    const point = { latitude: spot.latitude + (edge.y * move) / KM_PER_DEGREE, longitude: spot.longitude + (edge.x * move) / scale };
    if (onLand(point) && coastKm(point, outline) >= margin * 0.8) return point;
  }
  return spot;
}

export function nearestLand(spot: LatLng, onLand: (point: LatLng) => boolean, outline: Outline): LatLng | null {
  if (onLand(spot)) return spot;
  const { best, scale } = nearestEdges(spot, outline, 6);
  for (const edge of best) {
    for (const inland of [0.4, 1.5, 4, 0]) {
      const reach = edge.km ? (edge.km + inland) / edge.km : 1;
      const point = { latitude: spot.latitude + (edge.y * reach) / KM_PER_DEGREE, longitude: spot.longitude + (edge.x * reach) / scale };
      if (onLand(point)) return point;
    }
  }
  return null;
}
