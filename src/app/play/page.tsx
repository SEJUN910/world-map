import type { Metadata } from "next";
import { getLocale } from "@/lib/i18n/server";
import type { Locale } from "@/lib/i18n";
import { absoluteUrl, breadcrumbJsonLd, localizedPath, pageMetadata } from "@/lib/seo";
import { StructuredData } from "@/components/structured-data";
import Link from "next/link";
import { QuestIcon, QuestTrail } from "./trip-finder/quest-art";

type Words = Record<Locale,string>;
type Tool = { path: string; title: Words; description: Words };
const tools: Tool[] = [
  {path:"/play/trip-finder",title:{ko:"내 취향에 맞는 여행지 찾기",en:"Find your kind of trip","zh-TW":"找出適合你的旅行"},description:{ko:"5개 상황에서 마음 가는 답을 골라 실제 행사와 길찾기를 발견해요.",en:"Answer five quick questions to discover real events and directions.","zh-TW":"回答五個情境問題，探索實際活動與前往方式。"}},
  {path:"/play/weekend-pick",title:{ko:"이번 주말 어디 갈까?",en:"Where to go this weekend?","zh-TW":"這個週末去哪裡？"},description:{ko:"주말 행사 중 한 곳을 무작위로 골라요.",en:"Draw an event scheduled for this weekend.","zh-TW":"從週末活動中隨機抽取一處。"}},
  {path:"/play/birthday-festivals",title:{ko:"내 생일에 열리는 축제",en:"Festivals on your birthday","zh-TW":"生日當天的節慶"},description:{ko:"생일을 기준으로 세계의 행사 일정을 찾아요.",en:"Explore event dates around the world by birthday.","zh-TW":"依生日探索世界各地的活動日程。"}},
  {path:"/dart",title:{ko:"지도 다트",en:"Map dart","zh-TW":"地圖飛鏢"},description:{ko:"무작위 지역과 주변 축제를 발견해요.",en:"Discover a random region and festivals nearby.","zh-TW":"探索隨機地區與附近的節慶。"}},
  {path:"/play/country-quiz",title:{ko:"도시 이름으로 나라 맞히기",en:"Guess the country by city","zh-TW":"看城市猜國家"},description:{ko:"다섯 도시의 이름으로 지리를 맞혀 보세요.",en:"Test your geography knowledge with five cities.","zh-TW":"透過五個城市挑戰地理知識。"}},
  {path:"/play/bible-quiz",title:{ko:"성경 속 장소·인물 퀴즈",en:"Bible places & journeys quiz","zh-TW":"聖經地名與人物問答"},description:{ko:"퀴즈를 풀고 지도에서 여정을 살펴봐요.",en:"Try the quiz, then explore the related journeys.","zh-TW":"回答問題，再探索地圖上的相關旅程。"}},
  {path:"/play/today-in-history",title:{ko:"오늘의 역사",en:"Today in history","zh-TW":"歷史上的今天"},description:{ko:"날짜와 장소로 역사의 이야기를 찾아요.",en:"Explore documented history by date and place.","zh-TW":"依日期與地點探索有來源的歷史。"}},
];
const copy = {
  ko:{title:"루크맵 놀이터 — 여행지 추천·세계 축제·성경 지도 퀴즈",desc:"취향에 맞는 여행지를 추천받고, 생일 축제와 주말 행사, 세계 지리·성경 지도 퀴즈와 역사 달력을 살펴보세요.",h1:"나의 여행 취향은?",intro:"5문항으로 나에게 맞는 여행 발견!",start:"시작하기",meta:"5문항 · 로그인 없이",travel:"가볼 곳 더 찾기",history:"지도와 이야기",discover:"직접 지도에서 탐색",festival:"세계 축제·공연",church:"성경 지도·교회사",nav:"지도에서 바로 찾기",mapCredit:"Natural Earth · 지역 선택용 지도"},
  en:{title:"LukeMap Play — trip finder, festivals and Bible map quizzes",desc:"Find trips for your preferences, birthday festivals, weekend outings, geography and Bible quizzes, and history by date.",h1:"What’s your travel style?",intro:"Five quick choices. Real places to visit.",start:"Start",meta:"5 questions · no sign-in",travel:"More ways to find places",history:"Maps and stories",discover:"Explore the maps",festival:"Festivals & concerts",church:"Bible maps & church history",nav:"Explore the map",mapCredit:"Natural Earth · overview for selecting a destination"},
  "zh-TW":{title:"LukeMap 遊樂場 — 旅行推薦、世界節慶與聖經地圖問答",desc:"依偏好尋找旅行地點、生日節慶、週末活動、地理與聖經問答，以及歷史上的今天。",h1:"你的旅行偏好是什麼？",intro:"五個選擇，探索實際景點。",start:"開始",meta:"5 個問題 · 無需登入",travel:"探索更多去處",history:"地圖與故事",discover:"直接探索地圖",festival:"世界節慶與演出",church:"聖經地圖與教會歷史",nav:"從地圖直接探索",mapCredit:"Natural Earth · 地區選擇示意圖"},
} as const;
const quickPlaces = [
  {path:"/korea",code:"kr",name:{ko:"한국",en:"South Korea","zh-TW":"韓國"}},
  {path:"/japan",code:"jp",name:{ko:"일본",en:"Japan","zh-TW":"日本"}},
  {path:"/taiwan",code:"tw",name:{ko:"대만",en:"Taiwan","zh-TW":"台灣"}},
];
export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({title:copy[locale].title,description:copy[locale].desc,path:"/play",locale});
}
export default async function PlayHome() {
  const locale = await getLocale(); const p = copy[locale];
  return <main className="play-shell play-hub" id="main" lang={locale}>
    <StructuredData value={breadcrumbJsonLd([{name:"LukeMap",path:"/"},{name:p.title,path:"/play"}],locale)} />
    <StructuredData value={{"@context":"https://schema.org","@type":"ItemList",name:p.title,numberOfItems:tools.length,itemListElement:tools.map((card,i)=>({"@type":"ListItem",position:i+1,name:card.title[locale],url:absoluteUrl(localizedPath(card.path,locale))}))}} />
    <section className="play-intro">
      <div className="play-intro__main play-quest-ticket">
        <div className="play-quest-ticket__top"><QuestTrail step={0}/><span className="play-quest-ticket__seal"><QuestIcon choice="anything"/></span></div>
        <h1>{p.h1}</h1><p>{p.intro}</p>
        <Link href={localizedPath("/play/trip-finder",locale)} className="play-button play-intro__start">{p.start}</Link>
        <span className="play-intro__meta">{p.meta}</span>
      </div>
      <nav className="play-places" aria-label={p.nav}>
        <h2>{p.nav}</h2>
        <div className="play-atlas-map">
          <img className="play-atlas-map__image" src="/assets/play/east-asia.svg" alt="" width="720" height="490"/>
          {quickPlaces.map(place=><Link key={place.path} data-country={place.code} href={localizedPath(place.path,locale)}><span>{place.name[locale]}</span><span aria-hidden="true">›</span></Link>)}
        </div>
        <p className="play-map-credit">{p.mapCredit}</p>
      </nav>
    </section>
    <div className="play-directory">
      {([{title:p.travel,items:tools.slice(1,4)},{title:p.history,items:tools.slice(4)}]).map(group=><section key={group.title} className="play-directory__group"><h2>{group.title}</h2>
        <ul>{group.items.map(tool=><li key={tool.path}><Link href={localizedPath(tool.path,locale)}><div><h3>{tool.title[locale]}</h3><p>{tool.description[locale]}</p></div><span aria-hidden="true">›</span></Link></li>)}</ul>
      </section>)}
    </div>
    <section className="play-hub__more"><h2>{p.discover}</h2><div><Link className="play-link" href={localizedPath("/festivals",locale)}>{p.festival}</Link><Link className="play-link" href={localizedPath("/church/journeys",locale)}>{p.church}</Link></div></section>
  </main>;
}
