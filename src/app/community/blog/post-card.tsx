import Link from "next/link";
import { coverPath, postDate, postPath, type PostSummary } from "@/lib/blog";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/seo";


function Cover({ post, eager = false }: { post: PostSummary; eager?: boolean }) {
  return <div className="bl-cover">
    {post.hasCover
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={coverPath(post)} alt="" loading={eager ? "eager" : "lazy"} decoding="async" />
      : <span aria-hidden="true">{post.title.slice(0, 1)}</span>}
  </div>;
}

/** The newest post, large: cover, topic, title, summary, date. */
export function LeadPost({ post, locale }: { post: PostSummary; locale: Locale }) {
  return <Link className="bl-lead" href={localizedPath(postPath(post), locale)}>
    <Cover post={post} eager />
    <div className="bl-lead__text">
      {post.topic && <p className="cm-kicker">{post.topic}</p>}
      <h2>{post.title}</h2>
      {post.summary && <p className="bl-lead__summary">{post.summary}</p>}
      <p className="bl-date">{postDate(post.publishedOn, locale)}</p>
    </div>
  </Link>;
}

/** A post in a list: small cover on the left, topic, title, date. */
export function PostRow({ post, locale }: { post: PostSummary; locale: Locale }) {
  return <Link className="bl-row" href={localizedPath(postPath(post), locale)}>
    <Cover post={post} />
    <div>
      {post.topic && <p className="cm-kicker">{post.topic}</p>}
      <h3>{post.title}</h3>
      <p className="bl-date">{postDate(post.publishedOn, locale)}</p>
    </div>
  </Link>;
}

