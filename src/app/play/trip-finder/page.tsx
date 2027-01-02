import { getLocale } from "@/lib/i18n/server";
import { pageMetadata, localizedPath } from "@/lib/seo";
import { todayInCountry } from "@/lib/events";
import Link from "next/link";
import { TripFinder } from "./trip-finder-client";
import { c } from "./copy";
import { createTripQuizDeck } from "@/lib/trip-quiz-bank";
export const dynamic="force-dynamic";
const path="/play/trip-finder";
export async function generateMetadata(){
  const locale=await getLocale();
  return pageMetadata({path,locale,title:c.title[locale] + ({ko:" · 여행 취향 테스트와 축제 추천",en:" · Travel preference test & festival planner","zh-TW":" · 旅行偏好測驗與節慶推薦"}[locale]),description:c.intro[locale]});
}
export default async function Page(){
  const locale=await getLocale();
  return <main id="main" className="play-shell trip-shell" lang={locale}>
    <TripFinder locale={locale} today={todayInCountry("kr")} initialDeck={createTripQuizDeck()}/>
    <Link className="trip-return-link" href={localizedPath("/play",locale)}>{({ko:"다른 놀이 둘러보기",en:"Explore more tools","zh-TW":"探索更多工具"})[locale]}</Link>
  </main>;
}
