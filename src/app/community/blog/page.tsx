import type { Metadata } from "next";
import { getLocale } from "@/lib/i18n/server";
import { COMMUNITY_BRAND, COPY } from "@/lib/shop";
import { pageMetadata } from "@/lib/seo";

// 루크 커뮤니티 blog: posts come in phase 2 (admin editor, posts table); until then a short note.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ title: `${COPY.blog[locale]} | ${COMMUNITY_BRAND[locale]}`, description: COPY.intro[locale], path: "/community/blog", locale, brand: COMMUNITY_BRAND[locale], noindex: true });
}

export default async function CommunityBlog() {
  const locale = await getLocale();
  return <main id="main" className="cm-main">
    <section className="cm-intro"><h1>{COPY.blog[locale]}</h1></section>
    <p className="cm-empty">{COPY.blogSoon[locale]}</p>
  </main>;
}
