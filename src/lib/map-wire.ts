import type { EventMapPoint } from "../components/event-map";

// The RSC encoder otherwise walks thousands of individual objects twice.
// Use an explicit public field list, including for a single selected event.
type Marker = [
  id: string, slug: string, title: string, latitude: number, longitude: number,
  country: EventMapPoint["countryCode"] | null, category: EventMapPoint["category"] | null, major?: string,
];

export function encodeMarkers(points: readonly EventMapPoint[]) {
  return JSON.stringify(points.map((point): Marker => {
    const row: Marker = [point.id, point.slug, point.title, point.latitude, point.longitude,
      point.countryCode ?? null, point.category ?? null];
    if (point.majorFestival) row.push(point.majorFestival);
    return row;
  }));
}

export function decodeMarkers(encoded: string): EventMapPoint[] {
  return (JSON.parse(encoded) as Marker[]).map(([id, slug, title, latitude, longitude, country, category, major]) => ({
    id, slug, title, latitude, longitude,
    ...(country && { countryCode: country }),
    ...(category && { category }),
    ...(major && { majorFestival: major }),
  }));
}
