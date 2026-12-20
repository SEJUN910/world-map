import { permanentRedirect } from "next/navigation";
import { getLocale } from "@/lib/i18n/server";
import { localizedPath } from "@/lib/seo";

// The church season picks moved to 루크 쇼핑 (docs/WORK_LOG.md 2026-12-20).
export const dynamic = "force-dynamic";
export default async function ChurchPicksMoved() {
  permanentRedirect(localizedPath("/shop/church-seasons", await getLocale()));
}
