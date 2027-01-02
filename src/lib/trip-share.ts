import type { Locale } from "./i18n";
import type { TripInterest } from "./trip-finder";
import { isEventId } from "./events";

type Words=Record<Locale,string>;
const tr=(ko:string,en:string,zh:string):Words=>({ko,en,"zh-TW":zh});
const singleMood:Record<TripInterest,Words>={
  outdoors:tr("바람 따라 산책하는 날","A day in the fresh air","跟著微風散步"),food:tr("맛있는 골목을 찾는 날","A taste of the local streets","尋找好吃的小巷"),culture:tr("이야기 있는 길을 걷는 날","A day of stories and old streets","走進有故事的地方"),art:tr("전시 보며 쉬어가는 날","A day with art","用展覽療癒的一天"),music:tr("공연을 따라 떠나는 날","A day of live music","跟著表演出遊"),night:tr("불빛이 예쁜 곳을 찾는 날","A day that ends in city lights","尋找美麗夜景"),anything:tr("발길 닿는 대로 떠나는 날","An unplanned adventure","隨著心情出發"),
};
const pairMood:Record<"outdoors"|"food"|"culture",Record<"art"|"music"|"night",Words>>={
  outdoors:{art:tr("자연과 예술로 채우는 하루","A day of nature and art","自然與藝術的一天"),music:tr("바람과 음악을 따라","Following the breeze and music","跟著微風與音樂"),night:tr("초록빛에서 별빛까지","From greenery to starlight","從綠意到星光")},
  food:{art:tr("맛과 예술을 발견하는 날","A day of flavor and art","品味美食與藝術"),music:tr("맛있는 한 끼와 좋은 음악","Good food and live music","美食與好音樂"),night:tr("밤거리의 맛과 불빛","Night streets, flavors and lights","夜街的美食與燈光")},
  culture:{art:tr("역사와 예술 사이로","Between history and art","走進歷史與藝術"),music:tr("옛 이야기와 무대가 있는 날","Old stories and live performances","歷史故事與精彩表演"),night:tr("오래된 골목, 반짝이는 밤","Old streets, bright nights","古老街巷，閃耀夜晚")},
};
// A share link carries one public mood label and optionally the ID of a
// chosen public event. It never carries answers, search dates or region,
// companions, transportation, budget, or a user identifier.
export const TRIP_MOOD_IDS=["outdoors","food","culture","art","music","night","anything","outdoors-art","outdoors-music","outdoors-night","food-art","food-music","food-night","culture-art","culture-music","culture-night"] as const;
export type TripMoodId=(typeof TRIP_MOOD_IDS)[number];
export function isTripMoodId(value:unknown):value is TripMoodId{return typeof value==="string"&&(TRIP_MOOD_IDS as readonly string[]).includes(value);}
export function tripMoodId(interests:readonly TripInterest[]):TripMoodId{
  const early=interests.find(x=>x==="outdoors"||x==="food"||x==="culture");
  const late=interests.find(x=>x==="art"||x==="music"||x==="night");
  return early&&late?`${early}-${late}`:early??late??"anything";
}
export function tripMoodTitle(id:TripMoodId,locale:Locale):string{
  if(id.includes("-")){
    const [first,second]=id.split("-") as [keyof typeof pairMood,keyof typeof pairMood.outdoors];
    return pairMood[first][second][locale];
  }
  return singleMood[id as TripInterest][locale];
}
export function tripMood(interests:readonly TripInterest[],locale:Locale){return tripMoodTitle(tripMoodId(interests),locale);}
export function tripSharePath(id:TripMoodId,locale:Locale,event?:string){
  const params=new URLSearchParams({lang:locale});
  if(isEventId(event))params.set("event",event);
  return `/play/trip-finder/share/${id}?${params}`;
}
export function tripShareImage(id:TripMoodId,locale:Locale){return `/assets/play/trip-share/v2/${locale}/${id}.jpg`;}
export const tripShareCopy={
  title:tr("룩콕 · 나의 여행 취향","LookKok · My travel mood","LookKok・我的旅行偏好"),
  invite:tr("5문항에 답하고 여행 날짜를 골라 실제 행사를 찾아보세요.","Find your travel mood in five questions, then select dates for real events.","回答五個問題，再選擇旅行日期找出實際活動。"),
  try:tr("룩콕 해보기","Try LookKok","試試 LookKok"),
  compare:tr("친구와 내 여행 취향 비교","Compare our travel moods","比較我們的旅行偏好"),
  friend:tr("친구의 여행 취향","Friend’s travel mood","朋友的旅行偏好"),
  same:tr("우리 취향이 같네요!","We got the same mood!","我們的旅行偏好相同！"),
  different:tr("서로 다른 취향, 같이 갈 곳을 찾아보세요.","Different moods. Find a place to explore together.","不同偏好，一起尋找適合的去處。"),
  challenge:tr("너는 어떤 여행 취향이야? 5문항으로 비교해 보자.","What’s your travel mood? Let’s compare in five questions.","你的旅行偏好是什麼？用五個問題比較看看。"),
  share:tr("친구에게 공유","Share my result","分享給朋友"),
  copy:tr("링크 복사","Copy link","複製連結"),
  copied:tr("공유 링크를 복사했어요.","Share link copied.","已複製分享連結。"),
  manual:tr("이 링크를 복사해 보내세요.","Copy this link to share.","請複製此連結分享。"),
  card:tr("공유 카드 보기","View share card","查看分享卡片"),
  save:tr("취향 카드 저장","Save mood card","儲存偏好卡片"),
  saveDestination:tr("여행지 카드 저장","Save destination card","儲存旅行地點卡片"),
  downloadError:tr("여행지 카드 저장에 실패했어요. 취향 카드를 저장하거나 링크를 복사해 주세요.","Could not save the destination card. Save the mood card or copy the link instead.","無法儲存地點卡片，請改存偏好卡片或複製連結。"),
  privacy:tr("여행 취향 이름과 선택한 공개 행사만 공유돼요.","Only your mood and chosen public event are shared.","僅分享偏好名稱及所選公開活動。"),
  destination:tr("나에게 어울리는 여행지","A place for my travel mood","適合我的旅行地點"),
  sharedDestination:tr("함께 공유된 추천 여행지","Shared recommendation","分享的推薦地點"),
  moodOnly:tr("취향만 공유","Share mood only","僅分享偏好"),
  unavailable:tr("공유된 행사는 현재 확인할 수 없어요. 새 여행지를 찾아보세요.","This shared event is no longer available. Try finding a new place.","目前無法確認分享的活動，請探索新的地點。"),
  destinationLink:tr("여행지 자세히 보기","Explore this event","查看活動詳情"),
  browse:tr("다른 행사 둘러보기","Explore nearby events","探索其他活動"),
  destinationNotice:tr("등록된 행사입니다. 실제 운영일·예약은 공식 안내를 확인하세요.","Listed event. Check the organizer for opening days and reservations.","刊載活動，請向主辦單位確認開放日與預約。"),
  disclaimer:tr("이 결과는 선택한 관심사를 표현한 것이며 실제 행사는 날짜·지역에 따라 달라집니다.","This reflects selected interests. Actual events depend on dates and location.","此結果反映選擇的興趣，實際活動依日期及地區而異。"),
};
