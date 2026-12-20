import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "@/lib/i18n/server";
import { COMMUNITY_BRAND, COPY } from "@/lib/shop";
import { localizedPath, pageMetadata } from "@/lib/seo";
import { NoteCard } from "../note-card";

// 루크 커뮤니티 blog: posts come in phase 2 (admin editor, posts table); until then a short note.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ title: `${COPY.blog[locale]} | ${COMMUNITY_BRAND[locale]}`, description: COPY.intro[locale], path: "/community/blog", locale, brand: COMMUNITY_BRAND[locale], noindex: true });
}

export default async function CommunityBlog() {
  const locale = await getLocale();
  return <main id="main" className="cm-main">
    <section className="cm-shop-head">
      <h1>{COPY.blog[locale]}</h1>
      <p>{COPY.noteBody[locale]}</p>
    </section>
    <div className="cm-section">
      <NoteCard locale={locale} />
      <Link className="cm-btn cm-btn--coral" href={localizedPath("/community/shop", locale)}>{COPY.toShop[locale]}</Link>
    </div>
  </main>;
}
