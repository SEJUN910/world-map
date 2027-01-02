import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { bibleQuiz, quizDay, quizText } from "@/lib/play-quiz";
import { QuizGame } from "@/lib/play-quiz-ui";
import journeys from "../../../../content/church-history/journeys.json";

export const dynamic = "force-dynamic";
const path = "/play/bible-quiz";
const title = quizText("성경 지도 지명 맞히기 퀴즈", "Bible geography and journey quiz", "聖經地理與旅程問答");
const description = quizText("성경 장면 5개로 지명을 맞히고 구절과 성경 여정 지도로 연결되는 오늘의 퀴즈를 즐겨 보세요.", "Guess the places of five Bible scenes, with passage references and journey maps after each answer.", "挑戰五題聖經地名，答題後閱讀經文參考資料與旅程地圖。");
export async function generateMetadata() {
  const locale = await getLocale();
  return pageMetadata({ path, title: title[locale], description: description[locale], locale });
}
export default async function Page() {
  const locale = await getLocale();
  const day = quizDay();
  return <main id="main" className="play-shell" lang={locale}>
    <header><p className="play-kicker">LUKE MAP · DAILY QUIZ</p><h1>{title[locale]}</h1><p>{description[locale]}</p></header>
    <QuizGame questions={bibleQuiz(day, journeys)} day={day} locale={locale} kind="bible" />
  </main>;
}
