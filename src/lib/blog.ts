// 룩픽 블로그 (docs/WORK_LOG.md 2026-12-20): posts are written in Luke's Notion database and copied
// into blog_posts by src/lib/blog-sync.ts. This file holds the plain parts: the site's own block
// shape, turning Notion's blocks and page properties into it, card lines such as [[추천템:대림절 초]],
// and the blog's words. No server or Notion calls here (scripts/blog.test.mjs runs it as is).
import type { Locale } from "./i18n";

type Text = Record<Locale, string>;

/** A run of text with its marks: bold, italic, strike, underline, code, and a link. */
export type Run = { t: string; b?: 1; i?: 1; s?: 1; u?: 1; c?: 1; href?: string };
export type ListItem = { rt: Run[]; children?: Block[] };
export type CardKind = "pick" | "festival" | "history";
export type Block =
  | { k: "p"; rt: Run[] }
  | { k: "h2" | "h3" | "h4"; rt: Run[] }
  | { k: "ul" | "ol"; items: ListItem[] }
  | { k: "quote"; rt: Run[] }
  | { k: "callout"; rt: Run[]; icon?: string }
  | { k: "toggle"; rt: Run[]; children: Block[] }
  | { k: "hr" }
  | { k: "img"; key: string; caption: Run[] }
  | { k: "link"; url: string; caption: Run[] }
  | { k: "card"; kind: CardKind; ref: string };

/** What a post row holds (blog_posts), the body aside. */
export type PostSummary = { notionId: string; slug: string; title: string; summary: string; topic: string | null; publishedOn: string | null; hasCover: boolean; editedAt: string };
export type Post = PostSummary & { sources: string; blocks: Block[] };

/** The Notion property names of the "룩픽 블로그" database. */
export const PROPS = { title: "제목", status: "상태", topic: "주제", summary: "요약", cover: "커버", sources: "출처", date: "발행일", slug: "슬러그" } as const;
/** The 상태 value that puts a post on the site. */
export const PUBLISHED = "발행";

// ---- Card lines: a paragraph that is only [[추천템:…]], [[축제:…]] or [[교회사:…]] becomes a card.
const CARD_WORDS: Record<string, CardKind> = { "추천템": "pick", "룩픽": "pick", "pick": "pick", "축제": "festival", "festival": "festival", "교회사": "history", "교회역사": "history", "교회 역사": "history", "history": "history" };
const CARD_LINE = /^\s*\[\[\s*([^:：\]]+?)\s*[:：]\s*([^\]]+?)\s*\]\]\s*$/;
export function cardFromText(text: string): { kind: CardKind; ref: string } | null {
  const match = CARD_LINE.exec(text);
  if (!match) return null;
  const kind = CARD_WORDS[match[1].toLowerCase()];
  const ref = match[2].trim().slice(0, 120);
  return kind && ref ? { kind, ref } : null;
}

// ---- Notion → blocks
type NotionRich = { plain_text?: string; href?: string | null; annotations?: { bold?: boolean; italic?: boolean; strikethrough?: boolean; underline?: boolean; code?: boolean } };
/** A Notion block as the API returns it, with its children (fetched separately) under `children`. */
export type NotionBlock = { id: string; type: string; has_children?: boolean; children?: NotionBlock[] } & Record<string, unknown>;

export const plainId = (id: string) => id.replace(/-/g, "").toLowerCase();
const safeHref = (href: string | null | undefined) => {
  if (!href) return undefined;
  if (href.startsWith("/") && !href.startsWith("//")) return href.slice(0, 500);
  try { const url = new URL(href); return url.protocol === "https:" || url.protocol === "http:" ? url.toString().slice(0, 500) : undefined; } catch { return undefined; }
};

export function runs(rich: unknown): Run[] {
  if (!Array.isArray(rich)) return [];
  const out: Run[] = [];
  for (const part of rich as NotionRich[]) {
    const t = typeof part?.plain_text === "string" ? part.plain_text : "";
    if (!t) continue;
    const a = part.annotations ?? {};
    const run: Run = { t };
    if (a.bold) run.b = 1;
    if (a.italic) run.i = 1;
    if (a.strikethrough) run.s = 1;
    if (a.underline) run.u = 1;
    if (a.code) run.c = 1;
    const href = safeHref(part.href);
    if (href) run.href = href;
    out.push(run);
  }
  return out;
}
export const runsText = (list: Run[]) => list.map((run) => run.t).join("");

const field = (block: NotionBlock) => (block[block.type] ?? {}) as Record<string, unknown>;

/** Notion's blocks (with nested children) as the site's blocks, plus the photo keys they use.
 *  Headings move down one level (the post title is the page's h1); list items are grouped;
 *  unknown block types are left out. */
export function toBlocks(list: NotionBlock[], keys: string[] = []): { blocks: Block[]; keys: string[] } {
  const blocks: Block[] = [];
  for (const block of list) {
    const data = field(block);
    const rt = runs(data.rich_text);
    const kids = () => toBlocks(block.children ?? [], keys).blocks;
    switch (block.type) {
      case "paragraph": {
        const card = cardFromText(runsText(rt));
        if (card) blocks.push({ k: "card", ...card });
        else if (rt.length) blocks.push({ k: "p", rt });
        if (block.children?.length) blocks.push(...kids());
        break;
      }
      case "heading_1": case "heading_2": case "heading_3": {
        if (rt.length) blocks.push({ k: block.type === "heading_1" ? "h2" : block.type === "heading_2" ? "h3" : "h4", rt });
        if (block.children?.length) blocks.push(...kids());
        break;
      }
      case "bulleted_list_item": case "numbered_list_item": {
        const k = block.type === "bulleted_list_item" ? "ul" : "ol";
        const item: ListItem = { rt, ...(block.children?.length ? { children: kids() } : {}) };
        const last = blocks[blocks.length - 1];
        if (last && last.k === k) last.items.push(item); else blocks.push({ k, items: [item] });
        break;
      }
      case "quote": if (rt.length) blocks.push({ k: "quote", rt }); break;
      case "callout": {
        const icon = (data.icon as { type?: string; emoji?: string } | undefined);
        if (rt.length) blocks.push({ k: "callout", rt, ...(icon?.type === "emoji" && icon.emoji ? { icon: icon.emoji } : {}) });
        if (block.children?.length) blocks.push(...kids());
        break;
      }
      case "toggle": if (rt.length) blocks.push({ k: "toggle", rt, children: kids() }); break;
      case "divider": blocks.push({ k: "hr" }); break;
      case "image": {
        const key = `b${plainId(block.id)}`;
        keys.push(key);
        blocks.push({ k: "img", key, caption: runs(data.caption) });
        break;
      }
      case "bookmark": case "embed": case "video": case "link_preview": {
        const external = (data.external as { url?: string } | undefined)?.url;
        const url = safeHref(typeof data.url === "string" ? data.url : external);
        if (url && /^https?:/.test(url)) blocks.push({ k: "link", url, caption: runs(data.caption) });
        break;
      }
      default: break;
    }
  }
  return { blocks, keys };
}

// ---- Page properties
type NotionProp = { type?: string; title?: NotionRich[]; rich_text?: NotionRich[]; select?: { name?: string } | null; status?: { name?: string } | null; date?: { start?: string } | null; files?: unknown[] };
export type NotionPage = { id: string; last_edited_time: string; properties?: Record<string, NotionProp>; cover?: unknown; archived?: boolean; in_trash?: boolean };

const textOf = (prop: NotionProp | undefined) => runsText(runs(prop?.title ?? prop?.rich_text ?? []));
const choiceOf = (prop: NotionProp | undefined) => prop?.select?.name ?? prop?.status?.name ?? "";

/** A file property's first file, or the page's own cover, as a URL (Notion files expire within an hour). */
export function fileUrl(value: unknown): string | null {
  const file = value as { type?: string; file?: { url?: string }; external?: { url?: string } } | null | undefined;
  const url = file?.type === "external" ? file.external?.url : file?.file?.url;
  return typeof url === "string" && url.startsWith("https://") ? url : null;
}
export function coverUrl(page: NotionPage): string | null {
  const files = page.properties?.[PROPS.cover]?.files;
  return (Array.isArray(files) && files.length ? fileUrl(files[0]) : null) ?? fileUrl(page.cover);
}

/** A readable address from the 슬러그 field or the title: letters (Korean too), digits and hyphens. */
export function slugify(value: string) {
  return value.normalize("NFC").toLowerCase().replace(/['"’“”]/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
}

export function isPublished(page: NotionPage) {
  return !page.archived && !page.in_trash && choiceOf(page.properties?.[PROPS.status]) === PUBLISHED;
}

/** The post's fields from a Notion page (the body comes separately). */
export function pageFields(page: NotionPage) {
  const props = page.properties ?? {};
  const title = (textOf(props[PROPS.title]) || Object.values(props).map((prop) => prop?.type === "title" ? textOf(prop) : "").find(Boolean) || "").trim().slice(0, 200);
  const notionId = plainId(page.id);
  const date = props[PROPS.date]?.date?.start?.slice(0, 10) ?? null;
  return {
    notionId,
    title,
    slug: slugify(textOf(props[PROPS.slug])) || slugify(title) || notionId.slice(0, 12),
    summary: textOf(props[PROPS.summary]).trim().slice(0, 500),
    topic: choiceOf(props[PROPS.topic]).trim().slice(0, 40) || null,
    sources: textOf(props[PROPS.sources]).trim().slice(0, 4000),
    publishedOn: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    hasCover: !!coverUrl(page),
    editedAt: page.last_edited_time,
  };
}

/** Gives later posts with a taken address "-2", "-3"… (oldest posts keep theirs). */
export function uniqueSlugs<T extends { slug: string; notionId: string }>(posts: T[]): T[] {
  const taken = new Set<string>();
  return posts.map((post) => {
    let slug = post.slug, n = 2;
    while (taken.has(slug)) slug = `${post.slug}-${n++}`;
    taken.add(slug);
    return slug === post.slug ? post : { ...post, slug };
  });
}

/** The card lines of a post, in order. */
export function cardsOf(blocks: Block[]): { kind: CardKind; ref: string }[] {
  const out: { kind: CardKind; ref: string }[] = [];
  const walk = (list: Block[]) => {
    for (const block of list) {
      if (block.k === "card") out.push({ kind: block.kind, ref: block.ref });
      else if (block.k === "toggle") walk(block.children);
      else if (block.k === "ul" || block.k === "ol") for (const item of block.items) walk(item.children ?? []);
    }
  };
  walk(blocks);
  return out;
}

/** Minutes to read: about 500 Korean characters a minute. */
export function readMinutes(blocks: Block[]) {
  let chars = 0;
  const walk = (list: Block[]) => {
    for (const block of list) {
      if ("rt" in block) chars += runsText(block.rt).length;
      if (block.k === "toggle") walk(block.children);
      if (block.k === "ul" || block.k === "ol") for (const item of block.items) { chars += runsText(item.rt).length; walk(item.children ?? []); }
    }
  };
  walk(blocks);
  return Math.max(1, Math.round(chars / 500));
}

/** The first paragraph's text, for a description when 요약 is empty. */
export function firstText(blocks: Block[]) {
  const block = blocks.find((item) => item.k === "p");
  return block && "rt" in block ? runsText(block.rt).slice(0, 160) : "";
}

export function postDate(value: string | null, locale: Locale) {
  if (!value) return "";
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  return locale === "en" ? new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }) : `${y}. ${m}. ${d}.`;
}

/** /images/blog/<key>?v=<edited>: a cover is "c<page id>", a photo "b<block id>". */
export const IMAGE_KEY = /^[bc][0-9a-f]{32}$/;
export const imagePath = (key: string, editedAt: string) => `/images/blog/${key}?v=${encodeURIComponent(Date.parse(editedAt).toString(36))}`;
export const postPath = (post: Pick<PostSummary, "slug">) => `/community/blog/${encodeURIComponent(post.slug)}`;
export const coverPath = (post: Pick<PostSummary, "notionId" | "editedAt">) => imagePath(`c${post.notionId}`, post.editedAt);

export const BLOG_COPY = {
  title: { ko: "룩픽 노트", en: "LOOKPICK Notes", "zh-TW": "LOOKPICK 筆記" },
  intro: { ko: "축제와 교회, 계절마다 고른 물건 이야기를 씁니다.", en: "Stories of festivals, churches and things picked for each season.", "zh-TW": "寫節慶、教會與每個季節挑選的好物。" },
  minutes: { ko: "{n}분", en: "{n} min read", "zh-TW": "{n} 分鐘" },
  sources: { ko: "출처", en: "Sources", "zh-TW": "資料來源" },
  more: { ko: "다른 글", en: "More notes", "zh-TW": "其他文章" },
  all: { ko: "모든 글", en: "All notes", "zh-TW": "所有文章" },
  latest: { ko: "새 글", en: "New notes", "zh-TW": "最新文章" },
  read: { ko: "읽기", en: "Read", "zh-TW": "閱讀" },
  festival: { ko: "축제", en: "Festival", "zh-TW": "節慶" },
  history: { ko: "교회 이야기", en: "Church history", "zh-TW": "教會歷史" },
  openMap: { ko: "지도에서 보기", en: "See on the map", "zh-TW": "在地圖上看" },
  openHistory: { ko: "교회 역사 읽기", en: "Read the history", "zh-TW": "閱讀歷史" },
  back: { ko: "← 룩픽 노트", en: "← LOOKPICK Notes", "zh-TW": "← LOOKPICK 筆記" },
  koreanOnly: { ko: "", en: "This note is written in Korean.", "zh-TW": "本文以韓文撰寫。" },
} satisfies Record<string, Text>;
