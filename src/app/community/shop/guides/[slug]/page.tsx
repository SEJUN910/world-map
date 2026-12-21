import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StructuredData } from "@/components/structured-data";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";
import { shopItems, shopRows } from "@/lib/shop-data";
import { guideItemPath, guidePath, reviewedGuidePicks, shopGuide } from "@/lib/shop-guides";
import { DISCLOSURE } from "@/lib/shop";
import { StoryRow } from "../../../product-card";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = shopGuide((await params).slug);
  if (!guide) notFound();
  const meta = pageMetadata({ title: guide.title, description: guide.summary, path: guidePath(guide.slug), locale: "ko", brand: "룩픽" });
  return { ...meta, alternates: { canonical: meta.alternates?.canonical } };
}

export default async function GuidePage({ params }: Props) {
  const guide = shopGuide((await params).slug);
  if (!guide) notFound();
  const [items, rows] = await Promise.all([shopItems().catch(() => []), shopRows().catch(() => ({}))]);
  const sections = guide.sections.map((section) => ({ ...section, picks: reviewedGuidePicks(section.itemIds, items, rows) }));
  return <main id="main" className="cm-main cm-guide" lang="ko">
    <StructuredData value={breadcrumbJsonLd([{ name: "룩픽 추천템", path: "/community/shop" }, { name: guide.label, path: guidePath(guide.slug) }], "ko")} />
    <nav aria-label="현재 위치"><Link href="/community/shop?lang=ko">룩픽 추천템</Link> / 기획 가이드</nav>
    <header><h1>{guide.title}</h1><p>{guide.summary}</p></header>
    {sections.some((section) => section.picks.length > 0) && <p className="cm-fine">{DISCLOSURE.ko}</p>}
    {sections.map((section, index) => <section key={section.title}>
      <h2>{index + 1}. {section.title}</h2>
      <p>{section.body}</p>
      <p className="cm-guide__check"><strong>챙기기 전에</strong> {section.check}</p>
      {section.picks.map(({ item, product }) => <div key={item.id}>
        <StoryRow item={item} product={product} index={index} locale="ko" />
        {item.note && <Link href={guideItemPath(item.id) + "?lang=ko"}>{item.name} 고르는 기준 보기</Link>}
      </div>)}
    </section>)}
    <nav aria-label="관련 콘텐츠"><Link href={guide.context === "korea" ? "/korea?lang=ko" : "/church/history?lang=ko"}>{guide.context === "korea" ? "한국 축제 지도 보기" : "세계 개신교 연표 보기"}</Link></nav>
  </main>;
}
