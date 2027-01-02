import type { Locale } from "./i18n";
import type { TripInterest } from "./trip-finder";
import { TRIP_QUIZ_CHOICES, type QuizChoice } from "./trip-quiz";

type Words=Record<Locale,string>;
const tr=(ko:string,en:string,zh:string):Words=>({ko,en,"zh-TW":zh});
type Scenario<K extends QuizChoice>={prompt:Words;choices:Record<K,Words>};
type StepKeys<N extends number>=(typeof TRIP_QUIZ_CHOICES)[N][number];
// Each slot measures the same bounded preference, but puts it into different
// everyday situations. The options remain direct choices rather than proxies
// for personality, and their keys (not wording) determine the recommendation.
export const TRIP_QUIZ_BANK = [
  [
    {prompt:tr("하루가 비었다!\n어디부터 갈까?","A day off!\nWhere first?","難得有空！\n先去哪裡？"),choices:{outdoors:tr("숲·공원 산책","Forest & park","森林公園"),food:tr("시장 먹거리","Food market","市集美食"),culture:tr("역사 골목 탐방","Historic streets","歷史老街"),anything:tr("발길 닿는 대로","Surprise me","隨心出發")}},
    {prompt:tr("여행 사진 딱 한 장!\n뭘 찍을까?","One travel photo.\nWhat’s in it?","只拍一張旅行照。\n想拍什麼？"),choices:{outdoors:tr("초록빛 풍경","Green scenery","綠意風景"),food:tr("맛있는 한 끼","A delicious meal","美味的一餐"),culture:tr("오래된 건물","Old architecture","古老建築"),anything:tr("우연한 순간","A surprise moment","偶然的瞬間")}},
    {prompt:tr("낯선 동네에 도착!\n먼저 들를 곳은?","A new town.\nFirst stop?","到了陌生小鎮。\n第一站去哪？"),choices:{outdoors:tr("동네 공원","Local park","鄰里公園"),food:tr("현지 시장","Local market","當地市場"),culture:tr("작은 박물관","History museum","歷史博物館"),anything:tr("눈에 띄는 곳","Whatever catches my eye","吸引目光的地方")}},
    {prompt:tr("휴일 끝에\n기억하고 싶은 건?","What would you remember?","假期結束後，\n最想記住什麼？"),choices:{outdoors:tr("맑은 공기","Fresh air","清新空氣"),food:tr("그날의 맛","Local flavors","當地風味"),culture:tr("새로 알게 된 역사","A piece of history","新知道的歷史"),anything:tr("뜻밖의 발견","An unexpected find","意外的發現")}},
    {prompt:tr("지도를 열었다.\n어디에 핀을 꽂을까?","Open the map.\nWhere’s your pin?","打開地圖。\n想標記哪裡？"),choices:{outdoors:tr("산·바다·정원","Nature & gardens","山海花園"),food:tr("먹거리 거리","Food street","美食街"),culture:tr("고궁·유적","Palaces & heritage","古宮遺跡"),anything:tr("끌리는 곳 어디든","Anywhere interesting","有趣的地方")}},
  ] satisfies Scenario<StepKeys<0>>[],
  [
    {prompt:tr("한 곳 더!\n뭘 해볼까?","One more stop!\nWhat to do?","再玩一站！\n想做什麼？"),choices:{art:tr("전시·미술관","Art exhibition","藝文展覽"),music:tr("공연·음악","Live music","音樂表演"),night:tr("야경·빛축제","Night lights","夜景燈會"),anything:tr("즉흥 여행","Spontaneous","隨興探索")}},
    {prompt:tr("여행의 하이라이트!\n어떤 순간이 좋을까?","Your trip highlight?","旅行的精彩時刻？"),choices:{art:tr("마음에 드는 작품","A work of art","喜歡的作品"),music:tr("현장의 음악","Live music","現場音樂"),night:tr("반짝이는 불빛","City lights","閃耀燈光"),anything:tr("예상 못 한 순간","A surprise moment","意外時刻")}},
    {prompt:tr("포스터가 눈에 띈다.\n어떤 행사에 끌려?","A poster catches your eye.\nWhich event?","看見活動海報。\n哪個最吸引你？"),choices:{art:tr("예술 전시","Art show","藝術展覽"),music:tr("밴드 공연","Band performance","樂團演出"),night:tr("빛 축제","Light festival","燈光節"),anything:tr("그날의 랜덤 행사","A random event","當日隨機活動")}},
    {prompt:tr("해 질 무렵,\n무엇을 할까?","Around sunset.\nWhat would you do?","夕陽西下時，\n想做什麼？"),choices:{art:tr("전시 관람","Visit an exhibition","逛展覽"),music:tr("공연 보기","See a show","看表演"),night:tr("야경 구경","See the night lights","欣賞夜景"),anything:tr("기분 따라","Go with the mood","看心情")}},
    {prompt:tr("기념품 대신\n하나의 추억을 고른다면?","Pick a memory,\nnot a souvenir.","不買紀念品，\n想留下哪個回憶？"),choices:{art:tr("인상 깊은 전시","A memorable exhibit","難忘的展覽"),music:tr("잊지 못할 무대","A great performance","難忘的表演"),night:tr("아름다운 밤 풍경","A beautiful night view","美麗的夜景"),anything:tr("무계획의 즐거움","An unplanned delight","隨興的快樂")}},
  ] satisfies Scenario<StepKeys<1>>[],
  [
    {prompt:tr("누구랑 갈까?","Who’s coming?","和誰一起去？"),choices:{family:tr("아이와 가족","With family","親子家庭"),couple:tr("둘만의 데이트","A date","兩人約會"),friends:tr("친구들과","With friends","和朋友"),solo:tr("나 혼자","Solo","獨自出遊")}},
    {prompt:tr("이번 여행에\n누굴 초대할까?","Who gets the invite?","這次旅行，\n想邀請誰？"),choices:{family:tr("아이와 가족","My family","親子家人"),couple:tr("연인·배우자","My partner","伴侶"),friends:tr("친구","Friends","朋友"),solo:tr("혼자 떠날래","Just me","獨自出發")}},
    {prompt:tr("여행 약속을 잡았다.\n함께 갈 사람은?","You have a trip planned.\nWho’s with you?","旅行約好了。\n同行的是誰？"),choices:{family:tr("가족 나들이","Family outing","親子出遊"),couple:tr("둘이서","With my partner","和伴侶"),friends:tr("친구 모임","With friends","朋友聚會"),solo:tr("혼자서","On my own","獨自一人")}},
    {prompt:tr("오늘의 여행 메이트는?","Your travel companion?","今天的旅伴是誰？"),choices:{family:tr("아이와 함께","With children","和孩子"),couple:tr("연인·배우자","My partner","伴侶"),friends:tr("친구들","My friends","好友"),solo:tr("나 자신","Myself","自己")}},
    {prompt:tr("이번엔 어떤\n분위기의 여행?","What kind of company?","這次想和誰出遊？"),choices:{family:tr("아이와 가족","Family time","親子家庭"),couple:tr("오붓한 데이트","A date together","兩人約會"),friends:tr("친구와 수다","Friends together","好友相聚"),solo:tr("혼자만의 시간","Time to myself","自己的時光")}},
  ] satisfies Scenario<StepKeys<2>>[],
  [
    {prompt:tr("입장료는 어때?","What about admission?","門票費用呢？"),choices:{free:tr("무료만","Free only","只選免費"),"prefer-free":tr("무료 우선","Free preferred","免費優先"),any:tr("상관없음(미확인 포함)","Any (incl. unknown)","不限（含未知）")}},
    {prompt:tr("입장권을 살 때,\n내 선택은?","Choosing admission?","選擇門票時？"),choices:{free:tr("무료 행사만","Free events only","僅免費活動"),"prefer-free":tr("무료부터 찾아보기","Free first","優先找免費"),any:tr("가격 무관(미확인 포함)","Any price (incl. unknown)","價格不限（含未知）")}},
    {prompt:tr("가고 싶은 곳의\n입장료가 유료라면?","A place charges admission.\nYour choice?","喜歡的地方要門票？"),choices:{free:tr("무료인 곳만 갈래","Free only","只去免費的"),"prefer-free":tr("무료가 더 좋지만 괜찮아","Prefer free, paid is fine","免費優先，付費也行"),any:tr("상관없어(미확인 포함)","Any (incl. unknown)","不限（含未知）")}},
    {prompt:tr("이번 여행의\n입장료 기준은?","Your admission preference?","這趟旅行的門票偏好？"),choices:{free:tr("입장 무료만","Free admission only","只選免門票"),"prefer-free":tr("무료 위주","Mostly free","免費優先"),any:tr("제한 없음(미확인 포함)","No limit (incl. unknown)","不限（含未知）")}},
    {prompt:tr("행사 두 개가 마음에 든다.\n입장료는 어떻게 볼까?","Two events look good.\nHow about admission?","兩個活動都喜歡。\n怎麼看門票？"),choices:{free:tr("무료만 선택","Choose free only","只選免費"),"prefer-free":tr("무료를 먼저","Free first","免費優先"),any:tr("가격 무관(미확인 포함)","Any price (incl. unknown)","價格不限（含未知）")}},
  ] satisfies Scenario<StepKeys<3>>[],
  [
    {prompt:tr("출발! 어떻게 갈까?","Ready! How to go?","出發！怎麼去？"),choices:{transit:tr("대중교통","Transit","大眾運輸"),car:tr("자동차","Car","開車"),any:tr("상관없음","Any way","不限方式")}},
    {prompt:tr("길찾기를 연다.\n어떤 교통편으로?","Open directions.\nWhich way?","打開路線。\n用什麼交通工具？"),choices:{transit:tr("지하철·버스·기차","Transit","捷運公車火車"),car:tr("차로 이동","Drive","開車"),any:tr("편한 방법으로","Whatever works","方便就好")}},
    {prompt:tr("이번 여행은\n어떻게 이동할까?","How will you travel?","這次怎麼移動？"),choices:{transit:tr("기차·버스 타고","By train or bus","火車公車"),car:tr("드라이브","By car","開車兜風"),any:tr("아직 안 정했어","Undecided","還沒決定")}},
    {prompt:tr("짐을 챙겼다.\n이제 무엇을 탈까?","Bags packed!\nWhat’s your ride?","行李收好啦。\n搭什麼去？"),choices:{transit:tr("대중교통","Public transport","大眾運輸"),car:tr("자동차","Car","汽車"),any:tr("그때 결정","Decide later","到時再決定")}},
    {prompt:tr("여행의 첫걸음.\n선호하는 이동 방식은?","First leg of the trip.\nPreferred transport?","旅程第一步。\n偏好哪種交通方式？"),choices:{transit:tr("대중교통으로","Public transit","搭大眾運輸"),car:tr("차를 타고","Drive","開車前往"),any:tr("어떤 방법이든","Any transport","不限交通方式")}},
  ] satisfies Scenario<StepKeys<4>>[],
] as const;

export type TripQuizDeck=readonly number[];
// Draw each slot independently. On replay pick a different scenario in each
// slot; no localStorage, network request, user identity, or analytics payload.
export function createTripQuizDeck(previous?:TripQuizDeck,random:()=>number=Math.random):number[]{
  return TRIP_QUIZ_BANK.map((bank,step)=>{
    const choices=bank.map((_,index)=>index).filter(index=>index!==previous?.[step]);
    return choices[Math.min(choices.length-1,Math.max(0,Math.floor(random()*choices.length)))]??0;
  });
}
export function tripScenario(step:number,deck:TripQuizDeck):{prompt:Words;choices:Partial<Record<QuizChoice,Words>>}{
  const bank=TRIP_QUIZ_BANK[step];
  if(!bank)throw new RangeError("Unknown trip quiz step");
  return bank[deck[step]]??bank[0];
}

const singleMood:Record<TripInterest,Words>={
  outdoors:tr("바람 따라 산책하는 날","A day in the fresh air","跟著微風散步"),food:tr("맛있는 골목을 찾는 날","A taste of the local streets","尋找好吃的小巷"),culture:tr("이야기 있는 길을 걷는 날","A day of stories and old streets","走進有故事的地方"),art:tr("전시 보며 쉬어가는 날","A day with art","用展覽療癒的一天"),music:tr("공연을 따라 떠나는 날","A day of live music","跟著表演出遊"),night:tr("불빛이 예쁜 곳을 찾는 날","A day that ends in city lights","尋找美麗夜景"),anything:tr("발길 닿는 대로 떠나는 날","An unplanned adventure","隨著心情出發"),
};
const pairMood:Record<"outdoors"|"food"|"culture",Record<"art"|"music"|"night",Words>>={
  outdoors:{art:tr("자연과 예술로 채우는 하루","A day of nature and art","自然與藝術的一天"),music:tr("바람과 음악을 따라","Following the breeze and music","跟著微風與音樂"),night:tr("초록빛에서 별빛까지","From greenery to starlight","從綠意到星光")},
  food:{art:tr("맛과 예술을 발견하는 날","A day of flavor and art","品味美食與藝術"),music:tr("맛있는 한 끼와 좋은 음악","Good food and live music","美食與好音樂"),night:tr("밤거리의 맛과 불빛","Night streets, flavors and lights","夜街的美食與燈光")},
  culture:{art:tr("역사와 예술 사이로","Between history and art","走進歷史與藝術"),music:tr("옛 이야기와 무대가 있는 날","Old stories and live performances","歷史故事與精彩表演"),night:tr("오래된 골목, 반짝이는 밤","Old streets, bright nights","古老街巷，閃耀夜晚")},
};
// The title expresses the two actual interests, not a psychological diagnosis
// or a promise that a matching event is currently available.
export function tripMood(interests:readonly TripInterest[],locale:Locale):string{
  const early=interests.find(x=>x==="outdoors"||x==="food"||x==="culture");
  const late=interests.find(x=>x==="art"||x==="music"||x==="night");
  if(early&&late)return pairMood[early][late][locale];
  return singleMood[early??late??"anything"][locale];
}
