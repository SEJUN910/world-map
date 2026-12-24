// Recheck public data after five minutes even when another platform wrote it.
// Throw inside unstable_cache so a failed refresh never stores a false empty result.
import "server-only";
import { unstable_cache } from "next/cache";
import type { Block, Post, PostSummary } from "./blog";
import { publicClient } from "./event-repository";

const SUMMARY = "notion_id, slug, title, summary, topic, published_on, has_cover, edited_at";
type SummaryRow = { notion_id: string; slug: string; title: string; summary: string; topic: string | null; published_on: string | null; has_cover: boolean; edited_at: string };
const summaryFrom = (row: SummaryRow): PostSummary => ({ notionId: row.notion_id, slug: row.slug, title: row.title, summary: row.summary, topic: row.topic, publishedOn: row.published_on, hasCover: row.has_cover, editedAt: row.edited_at });

/** Every post, newest first. */
export const blogPosts = unstable_cache(async (): Promise<PostSummary[]> => {
  const { data, error } = await publicClient().from("blog_posts").select(SUMMARY).order("published_on", { ascending: false, nullsFirst: false }).order("edited_at", { ascending: false });
  if (error) throw new Error("[blog] list read failed");
  return (data ?? []).map(summaryFrom);
}, ["blog-posts"], { revalidate: 300, tags: ["blog"] });

export const blogPost = unstable_cache(async (slug: string): Promise<Post | null> => {
  const { data, error } = await publicClient().from("blog_posts").select(`${SUMMARY}, sources, blocks`).eq("slug", slug).maybeSingle();
  if (error) throw new Error("[blog] post read failed");
  if (!data) return null;
  return { ...summaryFrom(data), sources: data.sources, blocks: Array.isArray(data.blocks) ? data.blocks as unknown as Block[] : [] };
}, ["blog-post"], { revalidate: 300, tags: ["blog"] });
