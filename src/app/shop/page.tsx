import { permanentRedirect } from "next/navigation";
// 루크 쇼핑 became the shop of 루크 커뮤니티 (docs/WORK_LOG.md 2026-12-20).
export default function ShopMoved() { permanentRedirect("/community/shop"); }
