"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandSwitch } from "@/components/brand-switch";
import type { Locale } from "@/lib/i18n";
import { COPY } from "@/lib/shop";
import { localizedPath } from "@/lib/seo";

const SECTIONS = [
  { path: "/community", label: COPY.home },
  { path: "/community/blog", label: COPY.blog },
  { path: "/community/shop", label: COPY.shop },
] as const;

export function CommunityHeader({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const active = [...SECTIONS].reverse().find((section) => pathname === section.path || pathname.startsWith(`${section.path}/`))?.path;
  return <header className="cm-top">
    <div className="cm-top__row">
      <BrandSwitch current="community" />
      <nav className="cm-top__nav" aria-label="커뮤니티">
        {SECTIONS.map((section) => <Link key={section.path} href={localizedPath(section.path, locale)} aria-current={active === section.path ? "page" : undefined}>{section.label[locale]}</Link>)}
      </nav>
    </div>
  </header>;
}
