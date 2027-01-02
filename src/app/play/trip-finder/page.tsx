import { getLocale } from "@/lib/i18n/server";
import { pageMetadata, localizedPath } from "@/lib/seo";
import { todayInCountry } from "@/lib/events";
import Link from "next/link";
import { TripFinder } from "./trip-finder-client";
import { c } from "./copy";
import { tripShareImage, isTripMoodId } from "@/lib/trip-share";
import { tripMapContext } from "@/lib/trip-finder";
import { createTripQuizDeck } from "@/lib/trip-quiz-bank";
export const dynamic="force-dynamic";
const path="/play/trip-finder";
type Props={searchParams:Promise<{with?:string|string[];country?:string|string[];zone?:string|string[]}>};
export async function generateMetadata({searchParams}:Props){
  const locale=await getLocale();
  const params=await searchParams;
  return pageMetadata({path,locale,title:c.title[locale] + ({ko:" · 여행 취향 테스트와 축제 추천",en:" · Travel preference test & festival planner","zh-TW":" · 旅行偏好測驗與節慶推薦"}[locale]),description:c.intro[locale],image:tripShareImage("anything",locale),imageSize:{width:1200,height:630},noindex:isTripMoodId(params.with)||params.country!==undefined||params.zone!==undefined});
}
export default async function Page({searchParams}:Props){
  const params=await searchParams,friend=params.with;
  const context=tripMapContext(params.country,params.zone);
  const locale=await getLocale();
  return <main id="main" className="play-shell trip-shell" lang={locale}>
    <TripFinder locale={locale} today={todayInCountry(context.country)} initialContext={context} initialDeck={createTripQuizDeck()} friendMood={isTripMoodId(friend)?friend:undefined}/>
    <Link className="trip-return-link" href={localizedPath("/play",locale)}>{({ko:"룩콕 둘러보기",en:"Explore LookKok","zh-TW":"探索 LookKok"})[locale]}</Link>
  </main>;
}
