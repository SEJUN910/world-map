import Link from "next/link";
import { shopItems, shopRows } from "@/lib/shop-data";
import { guidePath, reviewedGuidePicks, surfaceGuide } from "@/lib/shop-guides";
import { DISCLOSURE } from "@/lib/shop";

/** One quiet editorial link, with at most one opted-in, editorially checked product. */
export async function ShopGuideLink({ context }: { context: "korea" | "history" }) {
  const guide = surfaceGuide(context);
  if (!guide) return null;
  const [items, rows] = await Promise.all([shopItems().catch(() => []), shopRows().catch(() => ({}))]);
  const [pick] = reviewedGuidePicks(guide.sections.flatMap((section) => [...section.itemIds]), items, rows);
  return <aside className="lookpick-guide-link" aria-label="룩픽 관련 기획">
    <span>룩픽 가이드</span>
    <Link href={guidePath(guide.slug) + "?lang=ko"} prefetch={false}>{guide.label} <span aria-hidden="true">→</span></Link>
    {pick && <details>
      <summary>관련 추천템 1개 보기</summary>
      <small>{DISCLOSURE.ko}</small>
      <a href={pick.product.url} rel="sponsored nofollow noopener" target="_blank">{pick.product.name} · 쿠팡에서 보기</a>
    </details>}
  </aside>;
}
