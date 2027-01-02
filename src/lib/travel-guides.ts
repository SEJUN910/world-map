import type { Locale } from "./i18n";
import { companionMatch, rankTrips, tripRange, type TripCandidate, type TripInput } from "./trip-finder";

export const TRAVEL_GUIDE_PATHS=["/play/travel-ideas","/play/family-weekend"] as const;
export type TravelGuidePath=(typeof TRAVEL_GUIDE_PATHS)[number];
type Words=Record<Locale,string>;
const tr=(ko:string,en:string,zh:string):Words=>({ko,en,"zh-TW":zh});
export const travelGuides={
  "/play/travel-ideas":{
    title:tr("국내 여행지 추천: 한 달간의 축제·전시·공연","Where to go in South Korea: festivals, art and performances","韓國旅行推薦：未來一個月的節慶、展覽與表演"),
    short:tr("국내 여행지 추천","South Korea trip ideas","韓國旅行推薦"),
    description:tr("다가오는 30일의 실제 행사 일정과 장소, 등록 요금을 비교하고 내 여행 취향에 맞는 곳을 찾아보세요.","Compare real events, venues and listed prices over the next 30 days, then find places that suit your travel mood.","比較未來30天的實際活動日期、地點與刊載票價，找出符合偏好的旅行地點。"),
    heading:tr("앞으로 30일, 어디 갈까?","Where to go in the next 30 days","未來30天去哪裡？"),
    tips:[
      tr("산책이나 야외 체험을 원하면 날씨·운영 여부와 이동 시간을 먼저 보세요.","For an outdoor day, check the weather, opening days and travel time first.","戶外行程先確認天氣、營運日期和交通時間。"),
      tr("박물관·전시는 휴관일, 공연은 회차별 입장 시간을 확인하세요. 행사 기간 전체가 운영일이라는 뜻은 아니에요.","Check museum closure days and performance session times; a date range is not an opening calendar.","博物館與展覽需確認休館日，表演需確認各場次時間；活動期間不代表每天開放。"),
      tr("한 지역의 행사 두 곳을 고른 뒤 지도에서 이동 동선을 비교하면 무리한 일정을 피하기 좋아요.","Choose two events in one area and compare routes on the map before planning both.","可先選同一地區兩個活動，使用地圖比較交通路線，再安排行程。"),
    ],
  },
  "/play/family-weekend":{
    title:tr("이번 주말 아이와 갈 만한 곳: 어린이 행사·가족 나들이","Family weekend outings in South Korea: children's events","韓國本週末親子好去處：兒童與家庭活動"),
    short:tr("이번 주말 아이와 갈 만한 곳","Family weekend outings","本週末親子好去處"),
    description:tr("이번 주말과 일정이 겹치는 가족·어린이 관련 행사와 장소를 찾아보세요. 연령 제한, 예약 및 실제 운영일을 확인하는 체크리스트도 제공합니다.","Find family and children’s event listings overlapping this weekend, with a checklist for age limits, reservations and operating days.","探索與本週末日期重疊的家庭及兒童活動，並查看年齡限制、預約和開放日檢查清單。"),
    heading:tr("이번 주말, 아이와 어디 갈까?","Where to go with kids this weekend","本週末帶孩子去哪裡？"),
    tips:[
      tr("어린이 행사는 권장 연령과 보호자 동반 조건이 다를 수 있어요. 제목만 보고 영유아 체험이 가능하다고 판단하지 마세요.","Children’s listings differ in age and guardian requirements; a title alone does not establish suitability for toddlers.","兒童活動的建議年齡與陪同規定不同，不能僅憑標題判斷是否適合幼兒。"),
      tr("예약 시간과 현장 대기, 유모차 이동 동선 및 수유·휴식 공간을 출발 전에 확인하세요.","Check reservations, queues, stroller access and feeding or rest areas before going.","出發前確認預約、排隊、嬰兒車動線與哺乳休息空間。"),
      tr("비·눈 또는 강풍이 걱정된다면 실내 대안과 귀가 교통편을 함께 찾아두세요.","If rain, snow or wind is likely, plan an indoor alternative and the return journey.","若可能有雨雪或強風，備妥室內替代行程和回程交通。"),
    ],
  },
} as const;
export function travelGuideInput(path:TravelGuidePath,today:string,locale:Locale):TripInput {
  return {country:"kr",zone:"",period:path==="/play/family-weekend"?"weekend":"month",from:today,to:today,interests:["anything"],companion:path==="/play/family-weekend"?"family":"solo",budget:"any",transport:"any",locale};
}
export function travelGuidePicks(path:TravelGuidePath,items:readonly TripCandidate[],today:string,locale:Locale){
  const input=travelGuideInput(path,today,locale),range=tripRange(input,today);
  if(!range)return [];
  // No unrelated fallbacks on family pages. A match is a listing clue, not a guarantee of child suitability.
  const eligible=path==="/play/family-weekend"?items.filter(e=>companionMatch(e,"family")):items;
  return rankTrips(eligible,input,range,8);
}
