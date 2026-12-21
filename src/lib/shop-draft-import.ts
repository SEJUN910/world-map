import { isCategory, parseTags, type Category } from "./shop";
export type DraftInput = { name: string; keyword: string; note: string; category: Category; tags: string[] };
export const MAX_DRAFT_BATCH = 10;
export const draftKey = (value: string) => value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();

/** Accept editorial text only. Never accept a link, status, price, popularity or product ID. */
export function parseDraftBatch(raw: unknown): DraftInput[] | null {
  if (typeof raw !== "string" || raw.length > 14000) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > MAX_DRAFT_BATCH) return null;
  const seenName = new Set<string>(), seenKeyword = new Set<string>();
  const result: DraftInput[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry) ||
        Object.keys(entry).some((key) => !["name", "keyword", "note", "category", "tags"].includes(key))) return null;
    const { category, tags } = entry;
    if (typeof entry.name !== "string" || typeof entry.keyword !== "string" || typeof entry.note !== "string" ||
        !isCategory(category) || !Array.isArray(tags) || tags.length > 8 || tags.some((tag) => typeof tag !== "string" || tag.length > 20)) return null;
    const name = entry.name.trim(), keyword = entry.keyword.trim(), note = entry.note.trim();
    if (!name || name.length > 80 || keyword.length < 2 || keyword.length > 100 || note.length < 8 || note.length > 300 ||
        /https?:\/\//i.test([name, keyword, note, ...tags].join(" "))) return null;
    const n = draftKey(name), k = draftKey(keyword);
    if (seenName.has(n) || seenKeyword.has(k)) continue;
    seenName.add(n); seenKeyword.add(k);
    result.push({ name, keyword, note, category, tags: parseTags(tags.join(",")) });
  }
  return result;
}
