import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { countryQuiz, quizDay, quizText } from "@/lib/play-quiz";
import { QuizGame } from "@/lib/play-quiz-ui";

export const dynamic = "force-dynamic";
const path = "/play/country-quiz";
const title = quizText("세계 도시 나라 맞히기 퀴즈", "World cities and countries quiz", "世界城市與國家問答");
const description = quizText("세계 도시 힌트 5개로 오늘의 지리 퀴즈에 도전하고 나라별 축제 지도를 탐색하세요.", "Guess five cities in today's geography quiz and explore each country's festival map.", "挑戰今日五題世界城市地理問答，探索各國節慶地圖。");
export async function generateMetadata() {
  const locale = await getLocale();
  return pageMetadata({ path, title: title[locale], description: description[locale], locale });
}
export default async function Page() {
  const locale = await getLocale();
  const day = quizDay();
  return <main id="main" className="play-shell" lang={locale}>
    <header><p className="play-kicker">LUKE MAP · DAILY QUIZ</p><h1>{title[locale]}</h1><p>{description[locale]}</p></header>
    <QuizGame questions={countryQuiz(day)} day={day} locale={locale} kind="country" />
  </main>;
}
