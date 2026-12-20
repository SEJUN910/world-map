// The hand-picked list behind /church/picks (data/church-picks/*.json, checked by
// scripts/church-picks.test.mjs). Rows that fail the shape are left out rather than breaking the page.
import picks from "../../data/church-picks/picks.json";
import affiliates from "../../data/church-picks/affiliates.json";
import { MARKETS, SEASONS, isAllowedLink, isSeason, type Affiliates, type PickItem, type Season } from "./church-picks";

const texts = (value: unknown): value is PickItem["name"] => typeof value === "object" && value !== null && ["ko", "en", "zh-TW"].every((key) => typeof (value as Record<string, unknown>)[key] === "string");
function isItem(value: unknown): value is PickItem {
  const item = value as PickItem;
  return typeof item?.id === "string" && isSeason(item.season) && texts(item.name) && texts(item.note)
    && MARKETS.every((market) => typeof item.query?.[market] === "string" && item.query[market].trim() !== "")
    && MARKETS.every((market) => item.links?.[market] === undefined || isAllowedLink(market, item.links[market]!));
}
export const PICK_ITEMS: PickItem[] = (picks.items as unknown[]).filter(isItem);
export const PICK_AFFILIATES: Affiliates = { amazonTag: typeof affiliates.amazonTag === "string" && /^[\w-]{1,40}$/.test(affiliates.amazonTag) ? affiliates.amazonTag : null };
export const PICKS_BY_SEASON = Object.fromEntries(SEASONS.map((season) => [season, PICK_ITEMS.filter((item) => item.season === season)])) as Record<Season, PickItem[]>;
