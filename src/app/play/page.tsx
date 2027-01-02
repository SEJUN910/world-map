import type { Metadata } from "next";
import { getLocale } from "@/lib/i18n/server";
import type { Locale } from "@/lib/i18n";
import { absoluteUrl,breadcrumbJsonLd,localizedPath,pageMetadata } from "@/lib/seo";
import { StructuredData } from "@/components/structured-data";
import Link from "next/link";
import { travelGuides,TRAVEL_GUIDE_PATHS } from "@/lib/travel-guides";

type Words=Record<Locale,string>;
const tr=(ko:string,en:string,zh:string):Words=>({ko,en,"zh-TW":zh});
const c={
  title:tr("룩콕 · 나에게 맞는 여행지와 주말 나들이","LookKok · Travel preferences and weekend ideas","LookKok・尋找適合你的旅行與週末好去處"),
  name:tr("룩콕","LookKok","LookKok"),
  desc:tr("여행 취향 테스트로 나에게 맞는 축제·전시·공연을 찾고 국내 여행지와 주말 나들이를 둘러보세요.","Find real festivals, exhibitions and performances that suit your travel preferences, and browse weekend outings in Korea.","透過旅行偏好測驗探索適合你的節慶、展覽與表演，並尋找韓國週末好去處。"),
  headline:tr("어디로 떠나볼까요?","Where shall we go?","今天去哪裡？"),
  test:tr("나에게 딱 맞는 여행지는?","Where is your perfect trip?","哪裡最適合你旅行？"),
  testDesc:tr("다섯 질문으로 나에게 맞는 여행지를 찾아요.","Five questions to find places that suit you.","五個問題，尋找適合你的旅行地點。"),
  start:tr("룩콕 시작하기","Start LookKok","開始 LookKok"),
  ideas:tr("가볼 만한 곳","Places to visit","值得一遊的地方"),
  domestic:tr("다가오는 30일의 축제·전시·공연","Festivals, art and performances over the next 30 days","未來30天的節慶、展覽與表演"),
  family:tr("가족·어린이 행사와 준비할 것","Family events and a practical checklist","家庭活動及出發前檢查清單"),
  explore:tr("가볍게 찾아보기","A little inspiration","輕鬆找靈感"),
  random:tr("주말 여행지 한 장 뽑기","Draw a weekend destination","抽一個週末好去處"),
  randomDesc:tr("이번 주말 실제 행사 중 한 곳을 뽑아요.","Draw one real event this weekend.","從本週末的實際活動抽出一處。"),
  birthday:tr("내 생일에 열리는 축제","Festivals on your birthday","生日當天的節慶"),
  birthdayDesc:tr("생일 날짜의 축제를 찾아요.","Find festivals around your birthday.","探索生日當天的節慶。"),
  map:tr("전체 축제·행사 지도","All festival and event maps","完整節慶與活動地圖"),
};
const travelLinks=[
  {path:"/play/trip-finder",title:c.test,description:c.testDesc},
  {path:TRAVEL_GUIDE_PATHS[0],title:travelGuides[TRAVEL_GUIDE_PATHS[0]].short,description:c.domestic},
  {path:TRAVEL_GUIDE_PATHS[1],title:travelGuides[TRAVEL_GUIDE_PATHS[1]].short,description:c.family},
  {path:"/play/weekend-pick",title:c.random,description:c.randomDesc},
  {path:"/play/birthday-festivals",title:c.birthday,description:c.birthdayDesc},
];
export async function generateMetadata():Promise<Metadata>{
  const locale=await getLocale();
  return pageMetadata({title:c.title[locale],description:c.desc[locale],path:"/play",locale});
}
export default async function TravelDiscovery(){
  const locale=await getLocale();
  const groups=[{title:c.ideas,items:travelLinks.slice(1,3)},{title:c.explore,items:travelLinks.slice(3)}];
  return <main className="play-shell play-hub travel-discovery" id="main" lang={locale}>
    <StructuredData value={breadcrumbJsonLd([{name:"LukeMap",path:"/"},{name:c.name[locale],path:"/play"}],locale)}/>
    <StructuredData value={{"@context":"https://schema.org","@type":"ItemList",name:c.name[locale],numberOfItems:travelLinks.length,itemListElement:travelLinks.map((item,i)=>({"@type":"ListItem",position:i+1,name:item.title[locale],url:absoluteUrl(localizedPath(item.path,locale))}))}}/>
    <header className="discovery-heading"><h1>{c.name[locale]}</h1><p>{c.headline[locale]}</p></header>
    <section className="discovery-feature" aria-labelledby="discovery-feature-title">
      <div><h2 id="discovery-feature-title">{c.test[locale]}</h2><p>{c.testDesc[locale]}</p></div>
      <Link className="play-button" href={localizedPath("/play/trip-finder",locale)}>{c.start[locale]} <span aria-hidden="true">→</span></Link>
    </section>
    {groups.map(group=><section key={group.title[locale]} className="discovery-section"><h2>{group.title[locale]}</h2><ul>{group.items.map(item=><li key={item.path}><Link href={localizedPath(item.path,locale)}><div><h3>{item.title[locale]}</h3><p>{item.description[locale]}</p></div><span aria-hidden="true">→</span></Link></li>)}</ul></section>)}
    <Link className="discovery-map-link" href={localizedPath("/festivals",locale)}>{c.map[locale]} →</Link>
  </main>;
}
