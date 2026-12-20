import { permanentRedirect } from "next/navigation";
// The church season picks live in 루크 커뮤니티's shop (docs/WORK_LOG.md 2026-12-20).
export default function ChurchPicksMoved() { permanentRedirect("/community/shop?tab=season"); }
