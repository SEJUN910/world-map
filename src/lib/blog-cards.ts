// 룩픽 블로그 card lines → what they show: [[추천템:…]] a 룩픽 pick (its id, name or keyword),
// [[축제:…]] a major festival (its id or words of its title), [[교회사:…]] a country's church
// history (ISO code like "kr" or the country's name). Unknown ones come back missing.
import "server-only";
import { cardsOf, type Block, type CardKind } from "./blog";
import { churchHistory, countryName, historyIsos, historyPublished } from "./church-history";
import { findMajorFestival } from "./event-repository";
import type { Locale } from "./i18n";
import { buyLink, chosenProduct, type ShopItem } from "./shop";
import { shopItems, shopRows } from "./shop-data";
import type { CardData } from "@/app/community/blog/blocks";

const squash = (value: string) => value.normalize("NFC").toLowerCase().replace(/\s+/g, "");

export function findPick(items: ShopItem[], ref: string) {
  const want = squash(ref);
  return items.find((item) => item.id === ref.trim().toLowerCase())
    ?? items.find((item) => squash(item.name) === want)
    ?? items.find((item) => squash(item.name).includes(want) || squash(item.keyword) === want)
    ?? null;
}

export function findHistoryIso(ref: string): string | null {
  const value = ref.trim().toLowerCase();
  if (/^[a-z]{2}$/.test(value)) return historyPublished(value) ? value : null;
  const want = squash(ref);
  return historyIsos().find((iso) => (["ko", "en", "zh-TW"] as Locale[]).some((locale) => squash(countryName(iso, locale)) === want)) ?? null;
}

export async function resolveCards(blocks: Block[], locale: Locale): Promise<{ cards: CardData; missing: { kind: CardKind; ref: string }[] }> {
  const lines = cardsOf(blocks);
  const cards: CardData = { pick: new Map(), festival: new Map(), history: new Map() };
  const missing: { kind: CardKind; ref: string }[] = [];
  const needPicks = lines.some((line) => line.kind === "pick");
  const [items, rows] = needPicks ? await Promise.all([shopItems().catch(() => []), shopRows().catch(() => ({}))]) : [[], {}];
  await Promise.all(lines.map(async ({ kind, ref }) => {
    if (kind === "pick") {
      const item = findPick(items, ref);
      const row = item ? (rows as Awaited<ReturnType<typeof shopRows>>)[item.id] : undefined;
      const product = chosenProduct(row);
      // If the selected product disappears, do not substitute a different link.
      if (item && (!row?.pinned_product_id || product) && buyLink(item, product)) cards.pick.set(ref, { item, product });
      else if (!item) missing.push({ kind, ref });
    } else if (kind === "festival") {
      const event = await findMajorFestival(ref).catch(() => null);
      if (event) cards.festival.set(ref, event); else missing.push({ kind, ref });
    } else {
      const iso = findHistoryIso(ref);
      const history = iso ? churchHistory(iso, locale) : null;
      if (history) cards.history.set(ref, history); else missing.push({ kind, ref });
    }
  }));
  return { cards, missing };
}
