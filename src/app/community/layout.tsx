import "./community.css";
import { getLocale } from "@/lib/i18n/server";
import { CommunityHeader } from "./header";

// 루크 커뮤니티 (docs/WORK_LOG.md 2026-12-20): its own header and a plain design system of its own.
export default async function CommunityLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return <div className="cm">
    <CommunityHeader locale={locale} />
    {children}
  </div>;
}
