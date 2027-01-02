import Link from "next/link";
import { getLocale } from "@/lib/i18n/server";
import { todayInCountry } from "@/lib/events";
import { absoluteUrl,breadcrumbJsonLd,localizedPath,pageMetadata } from "@/lib/seo";
import { StructuredData } from "@/components/structured-data";
import { tripPool } from "@/lib/trip-finder-data";
import { tripRange } from "@/lib/trip-finder";
import { TRAVEL_GUIDE_PATHS,travelGuides,travelGuideInput,travelGuidePicks,type TravelGuidePath } from "@/lib/travel-guides";
import { tripShareImage } from "@/lib/trip-share";
import "./guide.css";

const copy={
  ko:{events:"이 기간에 찾아볼 행사",tips:"가기 전에 확인할 것",empty:"현재 등록된 조건 일치 행사가 없어요. 전체 지도에서 다른 날짜를 찾아보세요.",error:"지금 행사 목록을 불러오지 못했어요. 잠시 후 다시 확인해 주세요.",price:"등록 요금",unknown:"공식 안내 확인",source:"주최 측·정보 출처",calendar:"등록된 행사 기간입니다. 실제 운영일, 입장 및 예약은 공식 안내에서 확인하세요.",clue:"가족·어린이 관련 제목·분류가 있는 행사입니다. 연령별 이용 가능 여부는 별도 확인이 필요합니다.",quiz:"룩콕 · 내 여행지 찾기",quizText:"다섯 질문에 답하고 여행 날짜를 골라 추천받아 보세요.",browse:"전체 행사 지도",other:"다른 여행 아이디어",home:"룩콕"},
  en:{events:"Events to explore during this period",tips:"Before you go",empty:"No matching listings currently available. Explore other dates on the map.",error:"The event list is temporarily unavailable. Please check again later.",price:"Listed price",unknown:"Check organizer",source:"Organizer / listing source",calendar:"Listed event dates. Check actual opening days, admission and reservations with the organizer.",clue:"These listings match family or children-related title/tag clues. Verify age suitability separately.",quiz:"LookKok · Find your trip",quizText:"Answer five questions and choose travel dates to find real events and directions.",browse:"Explore the event map",other:"More trip ideas",home:"LookKok"},
  "zh-TW":{events:"這段期間可探索的活動",tips:"出發前確認",empty:"目前沒有符合的刊載活動，請使用地圖探索其他日期。",error:"暫時無法載入活動清單，請稍後再試。",price:"刊載票價",unknown:"請確認官方資訊",source:"主辦單位／資訊來源",calendar:"此為刊載活動期間。實際開放日、入場與預約請向主辦方確認。",clue:"活動標題或標籤含親子相關線索，適合年齡須另外確認。",quiz:"LookKok・找我的旅行地點",quizText:"回答五個問題並選出旅遊日期，探索實際活動與路線。",browse:"探索活動地圖",other:"更多旅行點子",home:"LookKok"},
};
export async function guideMetadata(path:TravelGuidePath){
  const locale=await getLocale(),guide=travelGuides[path];
  return pageMetadata({title:guide.title[locale],description:guide.description[locale],path,locale,image:tripShareImage(path==="/play/family-weekend"?"outdoors":"anything",locale),imageSize:{width:1200,height:630}});
}
export async function TravelGuide({path}:{path:TravelGuidePath}){
  const locale=await getLocale(),g=travelGuides[path],c=copy[locale],today=todayInCountry("kr");
  const input=travelGuideInput(path,today,locale),range=tripRange(input,today)!;
  let picks:ReturnType<typeof travelGuidePicks>=[],failed=false;
  try{const pool=await tripPool("kr","",range.from,range.to);picks=travelGuidePicks(path,pool.items,today,locale);}catch{failed=true;}
  const family=path==="/play/family-weekend";
  return <main className="play-shell travel-guide" id="main" lang={locale}>
    <StructuredData value={breadcrumbJsonLd([{name:"LukeMap",path:"/"},{name:c.home,path:"/play"},{name:g.short[locale],path}],locale)}/>
    {!!picks.length&&<StructuredData value={{"@context":"https://schema.org","@type":"ItemList",name:g.title[locale],numberOfItems:picks.length,itemListElement:picks.map((p,i)=>({"@type":"ListItem",position:i+1,name:p.title,url:absoluteUrl(p.href)}))}}/>}
    <Link className="guide-back" href={localizedPath("/play",locale)}>‹ {c.home}</Link>
    <header><h1>{g.heading[locale]}</h1><p>{g.description[locale]}</p></header>
    <section aria-labelledby="guide-events"><h2 id="guide-events">{c.events}</h2><p className="guide-range"><time dateTime={range.from}>{range.from}</time> – <time dateTime={range.to}>{range.to}</time></p>
      {family&&<p>{c.clue}</p>}
      {picks.length?<ul className="guide-events">{picks.map(p=><li key={p.id}><article><h3><Link href={p.href}>{p.title} →</Link></h3><p>{[p.region,p.venue!==p.region?p.venue:null].filter(Boolean).join(" · ")}</p><p>{p.dateLabel}</p><p>{c.price}: {p.price||c.unknown}</p><a href={p.sourceHref} target="_blank" rel="noopener noreferrer">{c.source} ↗</a></article></li>)}</ul>:<p role="status">{failed?c.error:c.empty}</p>}
      <p className="guide-note">{c.calendar}</p>
      <Link className="guide-back" href={localizedPath("/korea",locale,family?{when:"weekend",theme:"kids"}:{when:"month"})}>{c.browse} →</Link>
    </section>
    <section className="guide-invite"><div><h2>{c.quiz}</h2><p>{c.quizText}</p></div><Link className="play-button" href={localizedPath("/play/trip-finder",locale)}>{c.quiz} →</Link></section>
    <section><h2>{c.tips}</h2><ol className="guide-tips">{g.tips.map(t=><li key={t[locale]}>{t[locale]}</li>)}</ol></section>
    <nav aria-label={c.other}><h2>{c.other}</h2>{TRAVEL_GUIDE_PATHS.filter(p=>p!==path).map(p=><Link key={p} className="guide-back" href={localizedPath(p,locale)}>{travelGuides[p].short[locale]} →</Link>)}</nav>
  </main>;
}
