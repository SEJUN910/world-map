"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/seo";
export function PlaySectionLink({locale}:{locale:Locale}){
  const pathname=usePathname();
  const section=pathname==="/play/bible-quiz"?{path:"/church/journeys",title:{ko:"성경 지도",en:"Bible maps","zh-TW":"聖經地圖"}}:pathname==="/play/today-in-history"?{path:"/church/history",title:{ko:"교회사",en:"Church history","zh-TW":"教會歷史"}}:pathname==="/play/country-quiz"?{path:"/festivals",title:{ko:"세계 축제",en:"World festivals","zh-TW":"世界節慶"}}:{path:"/play",title:{ko:"여행 발견",en:"Discover trips","zh-TW":"旅行探索"}};
  return <Link className="play-masthead__section" href={localizedPath(section.path,locale)}>{section.title[locale]}</Link>;
}
