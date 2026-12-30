// These intervals describe the dates printed in the editorial guides. A
// tentative date or an unfamiliar format must never match a specific day.
export type DateRange = [string, string];

function day(value: string) {
  const iso = value.replaceAll(".", "-");
  const time = Date.parse(iso);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === iso ? iso : null;
}

export function guideDates(when: unknown): DateRange[] {
  if (typeof when !== "string" || !when) return [];
  const ranges: DateRange[] = [];
  for (const part of when.split(" · ")) {
    if (ranges.length && /^\d\d:\d\d(?: \/ \d\d:\d\d)*$/.test(part)) continue;
    const match = /^(\d{4}\.\d\d\.\d\d)(?:–((?:(?:\d{4}\.)?\d\d\.)?\d\d))?$/.exec(part);
    if (!match) return [];
    const [, first, last] = match;
    const start = day(first);
    const end = last ? day(first.slice(0, -last.length) + last) : start;
    if (!start || !end || start > end) return [];
    ranges.push([start, end]);
  }
  return ranges;
}

export type GuideItem = {
  name: string; href: string; label: string; group: string; terms?: string;
  dates?: DateRange[]; pending?: boolean; state?: string; inProgress?: boolean;
};
export type GuideCard = {
  title: string; href: string; terms?: string; items: GuideItem[];
};
export type GuideFilter = {
  group: string; query: string; date: string; status: string;
};

function normalize(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[\s’'·-]/gu, "");
}

export function filterGuides(cards: GuideCard[], filter: GuideFilter) {
  const words = filter.query.split(/\s+/u).map(normalize).filter(Boolean);
  return cards.flatMap(card => {
    const heading = normalize(card.title + " " + (card.terms ?? ""));
    // A place in an overview title (e.g. Hebron or Busan) can describe
    // just one stop. Prefer those stops before applying other filters.
    const details = words.length ? card.items.map(item => normalize([item.name, item.label, item.terms].join(" "))) : [];
    const specific = words.filter(word => !heading.includes(word) || details.some(text => text.includes(word)));
    const items = card.items.filter((item, i) => {
      if (filter.group && item.group !== filter.group) return false;
      const inactive = ["ended", "cancelled", "postponed", "unavailable"].includes(item.state ?? "");
      if (filter.status === "inactive" && !inactive) return false;
      if (filter.status === "live" && !item.inProgress) return false;
      if (inactive && (filter.date || (filter.status && filter.status !== "inactive"))) return false;
      if (filter.date && !item.dates?.some(([start, end]) => start <= filter.date && filter.date <= end)) return false;
      if (filter.status === "dated" && !item.dates?.length) return false;
      if (filter.status === "tentative" && (item.pending || item.dates?.length)) return false;
      if (filter.status === "pending" && !item.pending) return false;
      return specific.every(word => details[i].includes(word));
    });
    return items.length ? [{ ...card, items }] : [];
  });
}
