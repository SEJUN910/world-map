"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandSwitch } from "@/components/brand-switch";
import type { Locale } from "@/lib/i18n";
import { COMMUNITY_BRAND, COMMUNITY_WORDMARK, COPY } from "@/lib/shop";
import { localizedPath } from "@/lib/seo";

const SECTIONS = [
  { path: "/community", label: COPY.home },
  { path: "/community/shop", label: COPY.shop },
  { path: "/community/blog", label: COPY.blog },
] as const;

export function CommunityHeader({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const active = [...SECTIONS].reverse().find((section) => pathname === section.path || pathname.startsWith(`${section.path}/`))?.path;
  return <header className="cm-top">
    <div className="cm-top__row">
      <Link className="cm-logo" href={localizedPath("/community", locale)} aria-label={COMMUNITY_BRAND[locale]}>{COMMUNITY_WORDMARK}</Link>
      <BrandSwitch current="community" />
    </div>
    <nav className="cm-top__nav" aria-label={COMMUNITY_BRAND[locale]}>
      {SECTIONS.map((section) => <Link key={section.path} href={localizedPath(section.path, locale)} aria-current={active === section.path ? "page" : undefined}>{section.label[locale]}</Link>)}
    </nav>
  </header>;
}
