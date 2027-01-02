import type { Metadata } from "next";
import { getLocale } from "@/lib/i18n/server";
import type { Locale } from "@/lib/i18n";
import { absoluteUrl, breadcrumbJsonLd, localizedPath, pageMetadata } from "@/lib/seo";
import { StructuredData } from "@/components/structured-data";
import Link from "next/link";

type Words = Record<Locale,string>;
type Card = { path: string; icon: string; theme: string; title: Words; description: Words; tag: Words };
const cards: Card[] = [
  {path:"/play/trip-finder",icon:"target",theme:"mint",title:{ko:"내 취향에 맞는 여행지 찾기",en:"Find your kind of trip","zh-TW":"找出適合你的旅行"},description:{ko:"다섯 가지 질문에 답하면 실제 행사와 이동 방법까지 추천해요.",en:"Five quick questions, real events and practical directions.","zh-TW":"回答五個問題，探索真實活動與前往方式。"},tag:{ko:"여행 취향 추천",en:"Personalized trip","zh-TW":"旅行推薦"}},
  {path:"/play/birthday-festivals",icon:"cake",theme:"sun",title:{ko:"내 생일에 어떤 축제가 열릴까?",en:"Festivals on your birthday", "zh-TW":"生日當天有哪些節慶？"},description:{ko:"날짜 하나로 세계 각지의 실제 행사 일정을 찾아보세요.",en:"Choose a date and discover real festivals around the world.","zh-TW":"選個日期，探索世界各地的實際活動。"},tag:{ko:"날짜 탐색",en:"Date finder","zh-TW":"日期探索"}},
  {path:"/play/weekend-pick",icon:"spark",theme:"mint",title:{ko:"이번 주말 어디 갈까? 랜덤 뽑기",en:"Where to go this weekend?", "zh-TW":"這個週末去哪裡？"},description:{ko:"나라를 고르면 이번 주말에 실제로 열리는 행사 중 하나를 뽑아요.",en:"Pick a country and draw an event happening this weekend.","zh-TW":"選擇國家，隨機抽取週末實際舉辦的活動。"},tag:{ko:"여행 랜덤 뽑기",en:"Random outing","zh-TW":"隨機出遊"}},
  {path:"/play/country-quiz",icon:"globe",theme:"sky",title:{ko:"도시 이름으로 나라 맞히기",en:"Guess the country by its city", "zh-TW":"看城市猜國家"},description:{ko:"다섯 도시가 어느 나라에 있는지 맞히고 축제 지도를 탐험해 보세요.",en:"Test your geography knowledge with five short clues.","zh-TW":"透過五道簡短線索挑戰地理知識。"},tag:{ko:"오늘의 퀴즈",en:"Daily quiz","zh-TW":"每日問答"}},
  {path:"/play/bible-quiz",icon:"book",theme:"pink",title:{ko:"성경 속 장소·인물 퀴즈",en:"Bible places & journeys quiz","zh-TW":"聖經地名與人物旅程問答"},description:{ko:"성경의 인물과 장소를 맞히고 실제 지도에서 여정을 살펴봐요.",en:"Guess Bible places and people, then explore the related maps.","zh-TW":"猜出聖經中的人物與地點，再探索相關地圖。"},tag:{ko:"오늘의 퀴즈",en:"Daily quiz","zh-TW":"每日問答"}},
  {path:"/play/today-in-history",icon:"clock",theme:"lilac",title:{ko:"오늘 역사에서는 무슨 일이?",en:"Today in history","zh-TW":"歷史上的今天"},description:{ko:"날짜를 넘기며 역사 속 사건과 그곳의 이야기를 발견해요.",en:"Explore sourced history stories by date and place.","zh-TW":"依日期探索有來源的歷史故事。"},tag:{ko:"역사 달력",en:"History calendar","zh-TW":"歷史日曆"}},
  {path:"/dart",icon:"target",theme:"stone",title:{ko:"지도에 다트를 던져봐!",en:"Throw a map dart", "zh-TW":"地圖飛鏢大挑戰"},description:{ko:"지도에 다트를 던져 새로운 지역의 행사와 축제를 찾아요.",en:"Throw a dart and explore nearby festivals and events.","zh-TW":"投擲飛鏢，探索附近的節慶與活動。"},tag:{ko:"지도 게임",en:"Map game","zh-TW":"地圖遊戲"}},
];
const copy = {
  ko:{title:"루크맵 놀이터 — 1분 세계 축제·성경 지도 퀴즈",desc:"내 생일 축제 찾기, 주말 여행지 뽑기, 세계 지리·성경 지도 퀴즈와 역사 달력. 짧게 놀고 지도로 더 깊게 탐험하세요.",eyebrow:"LUKE MAP · PLAY",h1:"이번 주말,\n어디로 갈까요?",intro:"취향대로 여행지를 찾고, 작은 놀이로 새로운 세상을 발견하세요.",list:"다른 작은 탐험",start:"내 여행지 추천받기",discover:"더 멀리 탐험할까요?",festival:"세계 축제·공연 가이드",church:"성경 지도·교회사",note:"가입 없이 바로 즐길 수 있어요. 날짜·답변·점수는 분석용으로 수집하지 않습니다. 실제 행사 정보는 주최 측 안내를 다시 확인하세요."},
  en:{title:"LukeMap Play — 1-minute festival and Bible map games",desc:"Find birthday festivals, draw weekend outings, try daily geography and Bible quizzes or explore history. Play for a minute, then discover the map.",eyebrow:"LUKE MAP · PLAY",h1:"Where will you go\nthis weekend?",intro:"Find trips that fit you, then discover more of the world through play.",list:"More little adventures",start:"Find my trip",discover:"Ready to explore further?",festival:"Festival & concert guides",church:"Bible maps & church history",note:"No sign-in required. Dates, answers and scores are not collected for analytics. Check official organizer details before attending an event."},
  "zh-TW":{title:"LukeMap 遊樂場 — 一分鐘世界節慶與聖經地圖問答",desc:"查找生日節慶、抽取週末出遊地點、挑戰地理與聖經問答，探索歷史上的今天。輕鬆玩一分鐘，再深入探索地圖。",eyebrow:"LUKE MAP · PLAY",h1:"這個週末，\n想去哪裡？",intro:"找到符合偏好的旅遊地點，透過遊戲探索世界。",list:"更多小小探險",start:"找我的旅行",discover:"想探索更遠的地方？",festival:"世界節慶與演出指南",church:"聖經地圖與教會歷史",note:"無需登入。分析系統不收集日期、答案或分數。出發前請確認主辦單位的最新資訊。"},
} as const;

function Glyph({name}:{name:string}) {
  const paths:Record<string,React.ReactNode> = {
    cake:<><path d="M9 31h30v10H9zM8 31c0-7 4-9 8-5 4 4 7 4 11 0 4-4 8-2 12 5M24 25V11m0-6c-5 4-5 8 0 9 5-1 5-5 0-9"/><path d="M8 41h32"/></>,
    spark:<><path d="M24 4l4.4 13.6L42 22l-13.6 4.4L24 40l-4.4-13.6L6 22l13.6-4.4zM38 7v8m-4-4h8M9 34v8m-4-4h8"/></>,
    globe:<><circle cx="24" cy="24" r="19"/><ellipse cx="24" cy="24" rx="8" ry="19"/><path d="M5 24h38M8 14h32M8 34h32"/></>,
    book:<><path d="M24 13c-7-6-13-7-20-4v28c8-3 14-2 20 4 6-6 12-7 20-4V9c-7-3-13-2-20 4zm0 0v28M10 17l8 3m-8 4 8 3m12-7 8-3m-8 10 8-3"/></>,
    clock:<><circle cx="24" cy="24" r="18"/><path d="M24 12v13l9 5M5 8l5-4m28 0 5 4M10 42l4-5m24 5-4-5"/></>,
    target:<><circle cx="24" cy="24" r="19"/><circle cx="24" cy="24" r="11"/><circle cx="24" cy="24" r="3"/><path d="m24 24 18-18m-1 0 2-2 1 7-6-1"/></>,
  };
  return <svg viewBox="0 0 48 48" width="52" height="52" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({title:copy[locale].title,description:copy[locale].desc,path:"/play",locale});
}
export default async function PlayHome() {
  const locale = await getLocale(); const p = copy[locale];
  return <main className="play-shell play-hub" id="main" lang={locale}>
    <StructuredData value={breadcrumbJsonLd([{name:"LukeMap",path:"/"},{name:p.title,path:"/play"}],locale)} />
    <StructuredData value={{"@context":"https://schema.org","@type":"ItemList",name:p.title,numberOfItems:cards.length,itemListElement:cards.map((card,i)=>({"@type":"ListItem",position:i+1,name:card.title[locale],url:absoluteUrl(localizedPath(card.path,locale))}))}} />
    <section className="play-hero">
      <div className="play-hero__copy"><span className="play-kicker">{p.eyebrow}</span><h1>{p.h1}</h1><p>{p.intro}</p><a href={localizedPath("/play/trip-finder",locale)} className="play-button play-hero__start">{p.start} <span aria-hidden="true">→</span></a><span className="play-hero__meta">{{ko:"5가지 질문 · 로그인 없이",en:"5 questions · no sign-in","zh-TW":"5 個問題 · 無需登入"}[locale]}</span></div>
      <svg className="play-hero__art" viewBox="0 0 360 260" fill="none" aria-hidden="true">
        <circle cx="183" cy="130" r="101" stroke="#a5ccf4" strokeWidth="1.3" opacity=".56"/><ellipse cx="183" cy="130" rx="49" ry="101" stroke="#a5ccf4" strokeWidth="1.3" opacity=".56"/><ellipse cx="183" cy="130" rx="101" ry="46" stroke="#a5ccf4" strokeWidth="1.3" opacity=".56"/><path d="M82 130h202M111 58l145 145M111 203 256 58" stroke="#79a5d3" opacity=".3"/><ellipse cx="183" cy="130" rx="144" ry="67" transform="rotate(-32 183 130)" stroke="#f7ce88" strokeWidth="2" strokeDasharray="3 8"/>
        <g transform="translate(75 42) rotate(-12)"><rect width="64" height="64" rx="17" fill="#f8c976"/><path d="M16 30h32v20H16zM16 21h32m-24-5v10m16-10v10" stroke="#173659" strokeWidth="2.6" strokeLinecap="round"/><circle cx="25" cy="38" r="2.3" fill="#173659"/><circle cx="39" cy="38" r="2.3" fill="#173659"/></g>
        <g transform="translate(235 28) rotate(12)"><rect width="58" height="58" rx="16" fill="#a7e4d3"/><path d="m29 12 4.8 12.2L46 29l-12.2 4.8L29 46l-4.8-12.2L12 29l12.2-4.8z" stroke="#173659" strokeWidth="2.4" strokeLinejoin="round"/></g>
        <g transform="translate(237 166) rotate(12)"><rect width="72" height="72" rx="20" fill="#f6bfc4"/><path d="M19 22c8-3 13-1 17 3 4-4 9-6 17-3v25c-7-2-12-1-17 4-5-5-10-6-17-4zm17 3v26" stroke="#173659" strokeWidth="2.4" strokeLinejoin="round"/></g>
        <circle cx="59" cy="195" r="7" fill="#e7a55a"/><circle cx="319" cy="128" r="5" fill="#a7e4d3"/><path d="M167 44v18m-9-9h18M122 205v18m-9-9h18" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity=".8"/>
      </svg>
    </section>
    <section id="play-games" aria-labelledby="play-games-title"><h2 id="play-games-title" className="play-list-heading">{p.list}</h2>
      <div className="play-grid">{cards.slice(1).map(card=><Link key={card.path} className="play-tile" data-theme={card.theme} href={localizedPath(card.path,locale)}>
        <div className="play-tile__top"><span className="play-tile__icon"><Glyph name={card.icon}/></span><span className="play-tag">{card.tag[locale]}</span></div>
        <h3>{card.title[locale]}</h3><p>{card.description[locale]}</p><span className="play-tile__go" aria-hidden="true">↗</span>
      </Link>)}</div>
    </section>
    <section className="play-hub__more"><h2>{p.discover}</h2><div><Link className="play-link" href={localizedPath("/festivals",locale)}>{p.festival} →</Link><Link className="play-link" href={localizedPath("/church/journeys",locale)}>{p.church} →</Link></div><p>{p.note}</p></section>
  </main>;
}
