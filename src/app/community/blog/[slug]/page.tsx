import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StructuredData } from "@/components/structured-data";
import { BLOG_COPY, coverPath, firstText, postDate, postPath, readMinutes } from "@/lib/blog";
import { resolveCards } from "@/lib/blog-cards";
import { blogPost, blogPosts } from "@/lib/blog-data";
import { decodeRouteSegment } from "@/lib/events";
import { getLocale } from "@/lib/i18n/server";
import { absoluteUrl, localizedPath, pageMetadata } from "@/lib/seo";
import { COMMUNITY_BRAND, DISCLOSURE, fill } from "@/lib/shop";
import { BlogBlocks } from "../blocks";
import { PostRow } from "../post-card";

// One 룩픽 블로그 post: topic, title, summary, date, the cover across the page, the body
// (../blocks.tsx), its sources, the Coupang notice when it shows picks, and three other posts.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };
const slugOf = async (params: Props["params"]) => decodeRouteSegment((await params).slug).normalize("NFC");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [locale, post] = await Promise.all([getLocale(), slugOf(params).then(blogPost)]);
  if (!post) return {};
  const meta = pageMetadata({ title: post.title, description: post.summary || firstText(post.blocks) || BLOG_COPY.intro[locale], path: postPath(post), locale, brand: COMMUNITY_BRAND[locale], ...(post.hasCover ? { image: coverPath(post) } : {}) });
  // Posts are written in Korean only: the Korean address is the one address for every reader (no
  // hreflang pairs that would claim translations), and Open Graph says it is an article.
  const url = absoluteUrl(localizedPath(postPath(post), "ko"));
  return { ...meta, alternates: { canonical: url, languages: { ko: url, "x-default": url } },
    openGraph: { ...meta.openGraph, url, type: "article", locale: "ko_KR", ...(post.publishedOn ? { publishedTime: post.publishedOn } : {}), modifiedTime: post.editedAt, ...(post.topic ? { section: post.topic } : {}), authors: ["Luke"] } };
}

/** 출처: one source a line; a line that is only an address becomes a link. */
function Sources({ text }: { text: string }) {
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  return <ul>{lines.map((line, index) => {
    const url = /^https?:\/\/\S+$/.test(line) ? line : null;
    return <li key={index}>{url ? <a href={url} target="_blank" rel="noopener nofollow">{url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 70)}</a> : line}</li>;
  })}</ul>;
}

export default async function BlogPostPage({ params }: Props) {
  const [locale, post, posts] = await Promise.all([getLocale(), slugOf(params).then(blogPost), blogPosts()]);
  if (!post) notFound();
  const { cards } = await resolveCards(post.blocks, locale);
  const others = posts.filter((other) => other.notionId !== post.notionId).slice(0, 3);
  const url = absoluteUrl(localizedPath(postPath(post), "ko"));
  return <main id="main" className="cm-main">
    <StructuredData value={{ "@context": "https://schema.org", "@type": "BlogPosting", headline: post.title, description: post.summary || firstText(post.blocks), url, mainEntityOfPage: url, inLanguage: "ko",
      ...(post.publishedOn ? { datePublished: post.publishedOn } : {}), dateModified: post.editedAt, author: { "@type": "Person", name: "Luke" },
      publisher: { "@type": "Organization", name: COMMUNITY_BRAND.ko, url: absoluteUrl("/community") }, ...(post.topic ? { articleSection: post.topic } : {}),
      ...(post.hasCover ? { image: absoluteUrl(coverPath(post)) } : {}) }} />
    <article className="bl-post" lang="ko">
      <header className="bl-post__head">
        <p className="cm-kicker"><Link href={localizedPath("/community/blog", locale)}>{BLOG_COPY.title[locale]}</Link>{post.topic ? ` · ${post.topic}` : ""}</p>
        <h1>{post.title}</h1>
        {post.summary && <p className="bl-post__summary">{post.summary}</p>}
        <p className="bl-date">{[postDate(post.publishedOn, locale), fill(BLOG_COPY.minutes[locale], { n: readMinutes(post.blocks) })].filter(Boolean).join(" · ")}</p>
        {BLOG_COPY.koreanOnly[locale] && <p className="bl-date">{BLOG_COPY.koreanOnly[locale]}</p>}
        {/* Coupang Partners asks for the notice at the top of a post with partner links. */}
        {cards.pick.size > 0 && <p className="bl-disclosure">{DISCLOSURE[locale]}</p>}
      </header>
      {post.hasCover && <div className="bl-post__cover">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={coverPath(post)} alt={post.title} decoding="async" fetchPriority="high" />
      </div>}
      <div className="bl-body">
        <BlogBlocks blocks={post.blocks} cards={cards} editedAt={post.editedAt} locale={locale} />
      </div>
      {post.sources && <section className="bl-sources" aria-label={BLOG_COPY.sources[locale]}>
        <h2>{BLOG_COPY.sources[locale]}</h2>
        <Sources text={post.sources} />
      </section>}
    </article>
    {others.length > 0 && <section className="cm-section" aria-labelledby="bl-more">
      <div className="cm-section__head"><h2 id="bl-more">{BLOG_COPY.more[locale]}</h2><Link href={localizedPath("/community/blog", locale)}>{BLOG_COPY.all[locale]}</Link></div>
      <div className="bl-rows">{others.map((other) => <PostRow key={other.notionId} post={other} locale={locale} />)}</div>
    </section>}
  </main>;
}
