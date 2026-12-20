// Luke's Notion, read with the integration token in NOTION_TOKEN (Vercel env only). The blog
// database is NOTION_BLOG_DATABASE_ID; the token must be invited to it in Notion ("연결 추가").
import "server-only";
import type { NotionBlock, NotionPage } from "./blog";

const API = "https://api.notion.com/v1";
const VERSION = "2022-06-28";

export class NotionError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export function notionConfig() {
  const token = process.env.NOTION_TOKEN?.trim();
  const database = process.env.NOTION_BLOG_DATABASE_ID?.trim().replace(/-/g, "").match(/[0-9a-f]{32}/i)?.[0] ?? null;
  return token && database ? { token, database } : null;
}

async function call<T>(token: string, path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(`${API}${path}`, {
      method: init.method ?? "GET",
      headers: { Authorization: `Bearer ${token}`, "Notion-Version": VERSION, "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (response.status === 429 && attempt < 2) { await new Promise((resolve) => setTimeout(resolve, 1_000 * (attempt + 1))); continue; }
    if (!response.ok) {
      const detail = await response.json().catch(() => null) as { code?: string; message?: string } | null;
      throw new NotionError(`${detail?.code ?? response.status}: ${(detail?.message ?? "").slice(0, 160)}`, response.status);
    }
    return await response.json() as T;
  }
}

/** Every page of the database (the sync keeps the published ones). */
export async function queryDatabase(token: string, database: string): Promise<NotionPage[]> {
  const pages: NotionPage[] = [];
  let cursor: string | undefined;
  do {
    const answer = await call<{ results: NotionPage[]; has_more: boolean; next_cursor: string | null }>(token, `/databases/${database}/query`, { method: "POST", body: { page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) } });
    pages.push(...answer.results);
    cursor = answer.has_more && answer.next_cursor ? answer.next_cursor : undefined;
  } while (cursor && pages.length < 1000);
  return pages;
}

/** A page's blocks with their children, two levels deep (lists in lists, toggles). */
export async function pageBlocks(token: string, id: string, depth = 0): Promise<NotionBlock[]> {
  const blocks: NotionBlock[] = [];
  let cursor: string | undefined;
  do {
    const answer = await call<{ results: NotionBlock[]; has_more: boolean; next_cursor: string | null }>(token, `/blocks/${id}/children?page_size=100${cursor ? `&start_cursor=${encodeURIComponent(cursor)}` : ""}`);
    blocks.push(...answer.results);
    cursor = answer.has_more && answer.next_cursor ? answer.next_cursor : undefined;
  } while (cursor && blocks.length < 2000);
  if (depth < 2) for (const block of blocks) if (block.has_children && block.type !== "child_page" && block.type !== "child_database") block.children = await pageBlocks(token, block.id, depth + 1);
  return blocks;
}

export const getBlock = (token: string, id: string) => call<NotionBlock>(token, `/blocks/${id}`);
export const getPage = (token: string, id: string) => call<NotionPage>(token, `/pages/${id}`);
