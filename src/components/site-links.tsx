"use client";
import { localizedPath } from "@/lib/seo";
import { useTranslations } from "./language-provider";

export function SiteLinks() {
  const { t, locale } = useTranslations();
  return <nav className="site-links" aria-label={t("루크맵 소개")}>
    <a href={localizedPath("/festivals/korea", locale)}>{t("축제 일정")}</a>
    <a href={localizedPath("/about", locale)}>{t("루크맵 소개")}</a>
    <a href={localizedPath("/privacy", locale)}>{t("개인정보처리방침")}</a>
    <a href={localizedPath("/contact", locale)}>{t("문의하기")}</a>
  </nav>;
}
