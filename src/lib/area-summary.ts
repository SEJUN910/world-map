// "This area at a glance" (.omc/plans/area-summary.md): when a region or a map area is
// chosen, the events there grouped by season/theme, tag and category, with counts and a
// short preview of the first groups. Built on the server from the map points (every
// matching event), so a group's count is what tapping it lists.
import type { EventCategory } from "./event-categories";
import { isEventTag, type EventTag } from "./event-tags";
import { EVENT_THEMES, YEAR_ROUND_THEMES, type EventTheme } from "./event-themes";

type GroupFilter = { kind: "theme"; theme: EventTheme } | { kind: "tag"; category: EventCategory; tag: EventTag } | { kind: "category"; category: EventCategory };
export type AreaGroup = GroupFilter & { count: number; preview: string[] };
export type AreaPoint = { id: string; title: string; category: EventCategory; tags?: string[] | null; startDate: string | null; endDate: string | null };

export const MAX_AREA_CHIPS = 8;
export const PREVIEW_GROUPS = 3;
export const PREVIEW_EVENTS = 3;

/** Same rule as the theme filter (themeClause): any of its tags, or any of its words in the title. */
export function matchesTheme(theme: EventTheme, point: Pick<AreaPoint, "title" | "tags">) {
  const { tags, words } = EVENT_THEMES[theme];
  const title = point.title.toLowerCase();
  return tags.some((tag) => point.tags?.includes(tag)) || words.some((word) => title.includes(word.toLowerCase()));
}

/**
 * Groups with at least 2 events and fewer than all of them, at most MAX_AREA_CHIPS:
 * in-season themes first, then the rest by size. A tag counts in the category that holds
 * most of its events (the tag filter needs a category). A group listing exactly the same
 * events as an earlier one is dropped. The first PREVIEW_GROUPS groups carry up to
 * PREVIEW_EVENTS ids: events on now first, then the soonest to start; ended ones are skipped.
 */
export function buildAreaSummary(points: AreaPoint[], seasons: EventTheme[], today: string): AreaGroup[] {
  const total = points.length;
  const candidates: { group: GroupFilter; members: AreaPoint[]; season: boolean }[] = [];
  for (const theme of [...seasons, ...YEAR_ROUND_THEMES]) candidates.push({ group: { kind: "theme", theme }, members: points.filter((point) => matchesTheme(theme, point)), season: seasons.includes(theme) });
  const byTag = new Map<EventTag, Map<EventCategory, AreaPoint[]>>();
  for (const point of points) for (const tag of new Set(point.tags || [])) {
    if (!isEventTag(tag)) continue;
    if (!byTag.has(tag)) byTag.set(tag, new Map());
    const categories = byTag.get(tag)!;
    categories.set(point.category, [...(categories.get(point.category) || []), point]);
  }
  for (const [tag, categories] of byTag) {
    const [category, members] = [...categories].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1))[0];
    candidates.push({ group: { kind: "tag", category, tag }, members, season: false });
  }
  const categories = new Map<EventCategory, AreaPoint[]>();
  for (const point of points) categories.set(point.category, [...(categories.get(point.category) || []), point]);
  for (const [category, members] of categories) candidates.push({ group: { kind: "category", category }, members, season: false });

  const key = (group: GroupFilter) => group.kind === "theme" ? `theme:${group.theme}` : group.kind === "tag" ? `tag:${group.tag}` : `category:${group.category}`;
  const ranked = candidates
    .filter(({ members }) => members.length >= 2 && members.length < total)
    .sort((a, b) => Number(b.season) - Number(a.season) || b.members.length - a.members.length || (key(a.group) < key(b.group) ? -1 : 1));
  const seen = new Set<string>();
  const groups: AreaGroup[] = [];
  for (const { group, members } of ranked) {
    const signature = members.map((point) => point.id).sort().join(",");
    if (seen.has(signature)) continue;
    seen.add(signature);
    const preview = groups.length < PREVIEW_GROUPS ? previewIds(members, today) : [];
    groups.push({ ...group, count: members.length, preview });
    if (groups.length === MAX_AREA_CHIPS) break;
  }
  return groups;
}

// On now (ending soonest first), then upcoming (starting soonest first).
function previewIds(members: AreaPoint[], today: string) {
  const day = (point: AreaPoint) => point.startDate! > today ? point.startDate! : point.endDate || point.startDate!;
  return members
    .filter((point) => point.startDate && (point.endDate || point.startDate) >= today)
    .sort((a, b) => Number(a.startDate! > today) - Number(b.startDate! > today) || (day(a) < day(b) ? -1 : day(a) > day(b) ? 1 : 0) || (a.title < b.title ? -1 : 1))
    .slice(0, PREVIEW_EVENTS)
    .map((point) => point.id);
}
