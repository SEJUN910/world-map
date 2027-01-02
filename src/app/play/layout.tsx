import type { ReactNode } from "react";
import Link from "next/link";
import { getLocale } from "@/lib/i18n/server";
import { localizedPath } from "@/lib/seo";
import { PlayAnalyticsBridge } from "@/components/play-analytics-bridge";
import { SiteTools } from "@/components/site-tools";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./play.css";

const privacyNotice = {
  ko: { summary: "통계 안내 · 답변은 집계하지 않아요", text: "도구 시작, 추천 완료, 공유·길찾기 시도, 관련 페이지 이동 여부만 고정된 종류로 통계에 기록합니다. 날짜, 답변, 점수는 통계에 기록하지 않으며, 축제·여행 추천 조건은 요청 처리에만 사용하며 통계에 기록하지 않습니다. 여행 결과를 직접 공유하면 취향 이름과 추천 공개 행사만 포함된 공개 링크가 만들어집니다.", link: "개인정보처리방침" },
  en: { summary: "Analytics · Answers excluded", text: "Analytics record fixed categories for starting a tool, completing a recommendation, attempting to share or open directions and following related links. Dates, answers and scores are not recorded in analytics. Festival and travel recommendation choices are used only to process the request, not recorded for analytics. If you share a travel result yourself, the public link contains only the mood name and chosen public event.", link: "Privacy policy" },
  "zh-TW": { summary: "統計說明 · 不統計答案", text: "統計僅記錄開始工具、完成推薦、嘗試分享或開啟路線及前往相關頁面的固定類別，不記錄日期、答案或分數。節慶及旅行推薦條件僅用於處理當次查詢，不記入統計。主動分享旅行結果時，公開連結僅包含偏好名稱及所選公開活動。", link: "隱私權政策" },
};

export default async function PlayLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const notice = privacyNotice[locale];
  const label = {ko:"놀이터",en:"Play", "zh-TW":"遊樂場"}[locale];
  const home = {ko:"루크맵 홈",en:"LukeMap home","zh-TW":"LukeMap 首頁"}[locale];
  return <div className="play-zone"><PlayAnalyticsBridge /><header className="play-masthead"><div className="play-masthead__inner"><Link href={localizedPath("/",locale)} className="play-wordmark" aria-label={home}>LukeMap<span>✳</span></Link><Link className="play-masthead__section" href={localizedPath("/play",locale)}>{label}</Link><SiteTools language /></div></header>{children}<div className="play-privacy-notice"><details><summary>{notice.summary}</summary><p>{notice.text}</p></details><Link href={localizedPath("/privacy", locale)}>{notice.link}</Link></div></div>;
}
