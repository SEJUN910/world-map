"use client";
import { localizedPath } from "@/lib/seo";
import { useTranslations } from "./language-provider";

export function SiteLinks() {
  const { t, locale } = useTranslations();
  return <nav className="site-links" aria-label={t("루크맵 소개")}>
    <a href={localizedPath("/play/trip-finder", locale)}>{{ ko: "여행 취향 테스트", en: "Find my trip", "zh-TW": "旅行偏好測驗" }[locale]}</a>
    <a href={localizedPath("/play", locale)}>{{ ko: "1분 놀이터", en: "Play & discover", "zh-TW": "一分鐘遊樂場" }[locale]}</a>
    <a href={localizedPath("/festivals", locale)}>{{ ko: "축제 특집", en: "Festival guides", "zh-TW": "節慶專題" }[locale]}</a>
    <a href={localizedPath("/church/journeys", locale)}>{{ ko: "성경 지도", en: "Bible maps", "zh-TW": "聖經地圖" }[locale]}</a>
    <a href={localizedPath("/festivals/korea", locale)}>{t("축제 일정")}</a>
    <a href={localizedPath("/about", locale)}>{t("루크맵 소개")}</a>
    <a href={localizedPath("/privacy", locale)}>{t("개인정보처리방침")}</a>
    <a href={localizedPath("/contact", locale)}>{t("문의하기")}</a>
  </nav>;
}
