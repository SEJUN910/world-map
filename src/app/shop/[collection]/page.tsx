import { permanentRedirect } from "next/navigation";
// The church-season collection is the shop's "이번 시즌" tab now (docs/WORK_LOG.md 2026-12-20).
export default function ShopCollectionMoved() { permanentRedirect("/community/shop?tab=season"); }
