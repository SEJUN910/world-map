import type { ReactNode } from "react";
import Link from "next/link";
import { getLocale } from "@/lib/i18n/server";
import { localizedPath } from "@/lib/seo";
import { PlayAnalyticsBridge } from "@/components/play-analytics-bridge";
import "./play.css";

const privacyNotice = {
  ko: { text: "도구 시작, 공유 시도, 관련 페이지 이동 여부만 고정된 종류로 통계에 기록합니다. 날짜, 답변, 점수는 통계에 기록하지 않으며, 축제 검색 시 선택한 월·일과 국가는 요청 처리에만 사용합니다.", link: "개인정보처리방침" },
  en: { text: "Analytics record fixed categories for starting a tool, attempting to share and following related links. Dates, answers and scores are not recorded in analytics. The selected month, day and country are used only to process a festival lookup.", link: "Privacy policy" },
  "zh-TW": { text: "統計僅記錄開始工具、嘗試分享及前往相關頁面的固定類別，不記錄日期、答案或分數。選擇的月、日及國家僅用於處理節慶查詢。", link: "隱私權政策" },
};

export default async function PlayLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const notice = privacyNotice[locale];
  return <div className="play-zone"><PlayAnalyticsBridge />{children}<p className="play-privacy-notice">{notice.text} <Link href={localizedPath("/privacy", locale)}>{notice.link}</Link></p></div>;
}
