// Order of the "포스터 넘겨보기" deck (.omc/plans/poster-swipe.md): a daily shuffle that is
// stable for the same day and conditions, HOT events among the first cards, no more than
// two of the same category (and, on a country deck, the same 시·도) in a row when the
// candidates allow it, and posters already seen on this device at the end.
export type DeckItem = { id: string; category: string; region: string };

/** 32-bit FNV-1a of a string: the shuffle's seed. */
function hash(text: string) {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { value ^= text.charCodeAt(i); value = Math.imul(value, 0x01000193); }
  return value >>> 0;
}
/** mulberry32: small, fast, good enough for a shuffle. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle<T>(items: readonly T[], seed: string): T[] {
  const next = random(hash(seed));
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const RUN = 2;
type Key = "category" | "region";
/**
 * Keeps the given order as far as it can while no value repeats a third time in a row. Each
 * place takes the earliest item that keeps the rest placeable (the commonest value must still
 * fit between the others); 시·도 spreading gives way to category spreading when both cannot hold.
 */
export function spread(items: readonly DeckItem[], byRegion: boolean, before: readonly DeckItem[] = []): DeckItem[] {
  const keys: Key[] = byRegion ? ["category", "region"] : ["category"];
  const rest = [...items];
  // `before` is already placed (the first cards); the rest continues after it.
  const out: DeckItem[] = [...before];
  const counts = keys.map((key) => {
    const map = new Map<string, number>();
    for (const item of rest) map.set(item[key], (map.get(item[key]) ?? 0) + 1);
    return map;
  });
  const trail = (key: Key, value: string) => {
    let n = 0;
    for (let i = out.length - 1; i >= 0 && n < RUN && out[i][key] === value; i--) n++;
    return n;
  };
  const runOk = (item: DeckItem, key: Key) => trail(key, item[key]) < RUN;
  // After placing item, can every value still be placed without a third in a row?
  const fits = (item: DeckItem, k: number) => {
    const key = keys[k], placed = item[key], total = rest.length - 1, run = trail(key, placed) + 1;
    for (const [value, count] of counts[k]) {
      const left = value === placed ? count - 1 : count;
      if (left > (value === placed ? RUN - run : RUN) + RUN * (total - left)) return false;
    }
    return true;
  };
  const commonest = () => [...counts[0]].reduce((best, entry) => entry[1] > best[1] ? entry : best, ["", 0])[0];
  while (rest.length) {
    let index = rest.findIndex((item) => keys.every((key, k) => runOk(item, key) && fits(item, k)));
    if (index < 0) index = rest.findIndex((item) => keys.every((key) => runOk(item, key)) && fits(item, 0));
    if (index < 0) index = rest.findIndex((item) => runOk(item, "category") && fits(item, 0));
    if (index < 0) { const top = commonest(); index = rest.findIndex((item) => runOk(item, "category") && item.category === top); }
    if (index < 0) index = rest.findIndex((item) => runOk(item, "category"));
    if (index < 0) index = 0;
    const [item] = rest.splice(index, 1);
    keys.forEach((key, k) => counts[k].set(item[key], (counts[k].get(item[key]) ?? 1) - 1));
    out.push(item);
  }
  return out;
}

const HOT_SLOTS = [0, 1, 3, 5, 7];
export function orderDeck(items: readonly DeckItem[], { seed, hot = [], seen = new Set<string>(), byRegion = false }: {
  seed: string; hot?: readonly string[]; seen?: ReadonlySet<string>; byRegion?: boolean;
}): string[] {
  const unique = [...new Map(items.map((item) => [item.id, item])).values()];
  const mixed = shuffle(unique, seed);
  const fresh = mixed.filter((item) => !seen.has(item.id));
  const old = mixed.filter((item) => seen.has(item.id));
  // HOT (in the score's order) into the first ten places, then the rest around them.
  const hotItems = hot.map((id) => fresh.find((item) => item.id === id)).filter((item): item is DeckItem => !!item).slice(0, HOT_SLOTS.length);
  // HOT moved to early places in the shuffled list; one spread over everything then keeps the
  // order as far as runs allow, so HOT stays near the top and the whole deck stays placeable.
  const list = fresh.filter((item) => !hotItems.includes(item));
  HOT_SLOTS.slice(0, hotItems.length).forEach((place, i) => list.splice(Math.min(place, list.length), 0, hotItems[i]));
  return spread(old, byRegion, spread(list, byRegion)).map((item) => item.id);
}
