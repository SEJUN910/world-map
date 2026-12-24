import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { StructuredData } from "@/components/structured-data";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";
import { shopItems, shopRows } from "@/lib/shop-data";
import { guideItemPath, guidePath, productGuide, reviewedGuidePicks } from "@/lib/shop-guides";
import { DISCLOSURE } from "@/lib/shop";
import { StoryRow } from "../../../product-card";

type Props = { params: Promise<{ id: string }> };
const detail = cache(async (id: string) => {
  const editorial = productGuide(id);
  if (!editorial) return null;
  // A transient database failure must not become a product 404.
  const [items, rows] = await Promise.all([shopItems(), shopRows()]);
  const [pick] = reviewedGuidePicks([id], items, rows);
  return pick && pick.item.note ? { ...editorial, ...pick } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const entry = await detail((await params).id);
  if (!entry) notFound();
  const meta = pageMetadata({ title: entry.item.name + " 고르는 기준 | 룩픽", description: entry.item.note, path: guideItemPath(entry.item.id), locale: "ko", brand: "룩픽" });
  return { ...meta, alternates: { canonical: meta.alternates?.canonical } };
}

export default async function ItemPage({ params }: Props) {
  const entry = await detail((await params).id);
  if (!entry) notFound();
  const { item, product, guide, section } = entry;
  return <main id="main" className="cm-main cm-guide" lang="ko">
    <StructuredData value={breadcrumbJsonLd([{ name: "룩픽 추천템", path: "/community/shop" }, { name: guide.label, path: guidePath(guide.slug) }, { name: item.name, path: guideItemPath(item.id) }], "ko")} />
    <nav aria-label="현재 위치"><Link href={guidePath(guide.slug) + "?lang=ko"}>{guide.label}</Link> / 제품 고르기</nav>
    <header><h1>{item.name} 고르는 기준</h1><p>{item.note}</p></header>
    <section><h2>구매 전 체크할 점</h2><p>{section.body}</p><p className="cm-guide__check">{section.check}</p></section>
    <section><h2>검수한 상품</h2><p className="cm-fine">{DISCLOSURE.ko}</p><StoryRow item={item} product={product} index={0} locale="ko" /></section>
  </main>;
}
