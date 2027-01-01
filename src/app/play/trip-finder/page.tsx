import { getLocale } from "@/lib/i18n/server";
import { pageMetadata, localizedPath } from "@/lib/seo";
import { todayInCountry } from "@/lib/events";
import Link from "next/link";
import { TripFinder } from "./trip-finder-client";
import { c } from "./copy";
export const dynamic="force-dynamic";
const path="/play/trip-finder";
export async function generateMetadata(){
  const locale=await getLocale();
  return pageMetadata({path,locale,title:c.title[locale] + ({ko:" · 여행 취향 테스트와 축제 추천",en:" · Travel preference test & festival planner","zh-TW":" · 旅行偏好測驗與節慶推薦"}[locale]),description:c.intro[locale]});
}
export default async function Page(){
  const locale=await getLocale();
  return <main id="main" className="play-shell trip-shell" lang={locale}>
    <header className="trip-header"><div><p className="play-kicker">{c.kicker[locale]}</p><h1>{c.title[locale]}</h1><p>{c.intro[locale]}</p></div><svg viewBox="0 0 180 130" aria-hidden="true" fill="none"><rect x="10" y="8" width="160" height="114" rx="24" fill="#dff0e7"/><path d="M32 25 75 38 110 20 148 37v66l-38-15-35 18-43-15z" fill="#f8f6d9" stroke="#a2c6b5" strokeWidth="2"/><path d="M75 38v68m35-86v68M42 77c32-28 54 2 86-30" stroke="#6c9d8a" strokeWidth="3" strokeDasharray="5 5"/><path d="M104 29a19 19 0 0 1 38 0c0 15-19 34-19 34s-19-19-19-34Z" fill="#db754d"/><circle cx="123" cy="29" r="7" fill="white"/><circle cx="44" cy="78" r="7" fill="#183253"/></svg></header>
    <TripFinder locale={locale} today={todayInCountry("kr")}/>
    <p className="trip-small">{c.disclaimer[locale]}</p>
    <Link className="play-link" href={localizedPath("/play",locale)}>{({ko:"다른 놀이 둘러보기",en:"Explore more tools","zh-TW":"探索更多工具"})[locale]} →</Link>
  </main>;
}
