// 룩픽 블로그 sync, shared by the daily cron (/api/cron/blog) and the admin's "노션에서 지금 반영":
// reads the Notion database, keeps the pages whose 상태 is 발행, re-reads the body of the ones
// edited since the last sync (all of them when forced), and stores them with the analytics write
// key; posts no longer published are removed. Photos are not copied (see /images/blog/[key]).
import "server-only";
import { revalidateTag } from "next/cache";
import { isPublished, pageFields, toBlocks, uniqueSlugs } from "./blog";
import { publicClient } from "./event-repository";
import { NotionError, notionConfig, pageBlocks, queryDatabase } from "./notion";
import type { Json } from "./supabase/database.types";

/** Bodies read per run: a page with many blocks takes several Notion calls (3 a second allowed). */
const PER_RUN = 12;

export type BlogSyncResult =
  | { ok: true; published: number; updated: number; removed: number; left: number }
  | { ok: false; reason: "no-notion" | "no-write-key" | "notion-failed" | "notion-denied" | "read-failed" | "store-failed"; detail?: string };

export async function syncBlog({ force = false }: { force?: boolean } = {}): Promise<BlogSyncResult> {
  const config = notionConfig();
  if (!config) return { ok: false, reason: "no-notion" };
  const writeKey = process.env.ANALYTICS_WRITE_KEY;
  if (!writeKey) return { ok: false, reason: "no-write-key" };
  const client = publicClient();
  const { data: stored, error } = await client.from("blog_posts").select("notion_id, slug, edited_at");
  if (error) return { ok: false, reason: "read-failed", detail: error.message };
  const known = new Map((stored ?? []).map((row) => [row.notion_id, row]));

  let pages;
  try { pages = (await queryDatabase(config.token, config.database)).filter(isPublished); }
  catch (failure) {
    const denied = failure instanceof NotionError && (failure.status === 401 || failure.status === 403 || failure.status === 404);
    return { ok: false, reason: denied ? "notion-denied" : "notion-failed", detail: failure instanceof Error ? failure.message : undefined };
  }

  // Unchanged posts keep their address; the rest are read again, oldest first.
  const fields = pages.map((page) => ({ page, ...pageFields(page) })).filter((post) => post.title);
  const same = (post: (typeof fields)[number]) => { const row = known.get(post.notionId); return !force && !!row && Date.parse(row.edited_at) === Date.parse(post.editedAt); };
  const unchanged = fields.filter(same).map((post) => ({ ...post, slug: known.get(post.notionId)!.slug }));
  const changed = fields.filter((post) => !same(post)).sort((a, b) => a.editedAt.localeCompare(b.editedAt));
  const batch = changed.slice(0, PER_RUN);
  const named = uniqueSlugs([...unchanged, ...batch]);
  const slugOf = new Map(named.map((post) => [post.notionId, post.slug]));

  const rows: Record<string, unknown>[] = [];
  try {
    for (const post of batch) {
      const { blocks, keys } = toBlocks(await pageBlocks(config.token, post.page.id));
      rows.push({
        notion_id: post.notionId, slug: slugOf.get(post.notionId), title: post.title, summary: post.summary, topic: post.topic, sources: post.sources,
        published_on: post.publishedOn ?? post.page.last_edited_time.slice(0, 10), has_cover: post.hasCover, blocks, image_keys: [...(post.hasCover ? [`c${post.notionId}`] : []), ...keys],
        edited_at: post.editedAt,
      });
    }
  } catch (failure) {
    return { ok: false, reason: "notion-failed", detail: failure instanceof Error ? failure.message : undefined };
  }
  // Keep every published post, including the changed ones not read this run (their old copy stays).
  const keep = fields.map((post) => post.notionId);
  const removed = (stored ?? []).filter((row) => !keep.includes(row.notion_id)).length;
  if (rows.length || removed) {
    const saved = await client.rpc("store_blog_posts", { p_key: writeKey, p_rows: rows as unknown as Json, p_keep: keep });
    if (saved.error) return { ok: false, reason: "store-failed", detail: saved.error.message };
    revalidateTag("blog", "max");
  }
  return { ok: true, published: keep.length, updated: rows.length, removed, left: changed.length - batch.length };
}
