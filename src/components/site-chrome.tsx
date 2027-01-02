"use client";
import { useTranslations } from "@/components/language-provider";

import { usePathname } from "next/navigation";
import { countryByPath } from "@/lib/countries";
import { isChurchPath } from "@/lib/churches";
import { Header } from "@/components/header";
import { AnalyticsTracker } from "./analytics-tracker";
import { SiteTools } from "./site-tools";
import { TrafficCounter } from "./traffic-counter";
import { SiteLinks } from "./site-links";

export function SiteChrome({ children }: { children: React.ReactNode }) {
  const { t } = useTranslations();
  const pathname = usePathname();
  const isAtlas = !!countryByPath(pathname) || pathname.startsWith("/regions/");
  const isGame = pathname === "/dart";
  const isPlay = pathname === "/play" || pathname.startsWith("/play/");
  // LukeMap Church: its own pages (no LukeMap header or footer), with account and language.
  const isChurch = isChurchPath(pathname);
  // 루크 커뮤니티: its own header, and no floating saved/account buttons over it.
  const isCommunity = pathname === "/community" || pathname.startsWith("/community/");
  const isHome = pathname === "/" || isAtlas || isGame || isChurch || isCommunity;
  // The admin page has its own tab bar; the floating saved/account buttons would cover its lists.
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  return (
    <>
      <AnalyticsTracker />
      {pathname === "/" && <TrafficCounter />}
      {!isAtlas && !isGame && !isAdmin && !isCommunity && !isPlay && <SiteTools language={pathname === "/" || isChurch} />}
      {!isHome && !isPlay && <Header />}
      {children}
      {!isHome && !isAdmin && <SiteLinks />}
      {!isHome && (
        <footer className="site-footer">
          <span className="footer-brand">LukeMap ✳</span>
          <span>{t("작은 행사에도, 발견되는 순간을.")}</span>
          <span>{t("우리 동네의 축제와 행사")}</span>
        </footer>
      )}
    </>
  );
}
