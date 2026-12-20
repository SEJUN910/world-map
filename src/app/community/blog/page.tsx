import type { Metadata } from "next";
import { BLOG_COPY, coverPath } from "@/lib/blog";
import { blogPosts } from "@/lib/blog-data";
import { getLocale } from "@/lib/i18n/server";
import { COMMUNITY_BRAND } from "@/lib/shop";
import { pageMetadata } from "@/lib/seo";
import { NoteCard } from "../note-card";
import { LeadPost, PostRow } from "./post-card";

// 룩픽 블로그 (docs/WORK_LOG.md 2026-12-20): posts written in Luke's Notion and brought over by
// src/lib/blog-sync.ts. Newest first: the first one large, the rest as rows. Until the first
// post, Luke's note.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [locale, posts] = await Promise.all([getLocale(), blogPosts()]);
  const lead = posts.find((post) => post.hasCover);
  return pageMetadata({ title: `${BLOG_COPY.title[locale]} | ${COMMUNITY_BRAND[locale]}`, description: BLOG_COPY.intro[locale], path: "/community/blog", locale, brand: COMMUNITY_BRAND[locale], noindex: !posts.length, ...(lead ? { image: coverPath(lead) } : {}) });
}

export default async function CommunityBlog() {
  const [locale, posts] = await Promise.all([getLocale(), blogPosts()]);
  const [lead, ...rest] = posts;
  return <main id="main" className="cm-main">
    <section className="cm-page-head">
      <h1>{BLOG_COPY.title[locale]}</h1>
      <p className="bl-intro">{BLOG_COPY.intro[locale]}</p>
    </section>
    {lead ? <>
      <LeadPost post={lead} locale={locale} />
      {rest.length > 0 && <div className="bl-rows">{rest.map((post) => <PostRow key={post.notionId} post={post} locale={locale} />)}</div>}
    </> : <NoteCard locale={locale} />}
  </main>;
}
