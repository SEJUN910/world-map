import type { ShopItem } from "./shop";

/** Draft themes reuse the exact tags already stored on each candidate. */
export function readShopTheme(value: unknown): string | null {
  return typeof value === "string" && value.length <= 20 && /^[^\s,\u0000-\u001f\u007f]+$/.test(value) ? value : null;
}

type ThemeItem = { status: ShopItem["status"]; tags: readonly string[] };
export function hiddenShopThemeItems<T extends ThemeItem>(items: readonly T[], theme: string | null) {
  return items.filter((item) => item.status === "hidden" && (!theme || item.tags.includes(theme)));
}

export function hiddenShopThemes(items: readonly ThemeItem[], selected?: string | null) {
  const totals = new Map<string, number>();
  for (const item of hiddenShopThemeItems(items, null)) {
    for (const tag of new Set(item.tags)) if (readShopTheme(tag)) totals.set(tag, (totals.get(tag) ?? 0) + 1);
  }
  if (selected && !totals.has(selected)) totals.set(selected, 0);
  return [...totals].sort(([a, an], [b, bn]) => bn - an || a.localeCompare(b, "ko"));
}
