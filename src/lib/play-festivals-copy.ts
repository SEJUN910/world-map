import type { Locale } from "./i18n";

export const festivalPlayCopy = {
  ko: {
    birthdayTitle: "내 생일에 열리는 세계 축제 찾기", birthdayDescription: "월과 일만 고르면 다음 생일에 일정이 겹치는 세계 축제·행사를 찾아볼 수 있어요.",
    weekendTitle: "이번 주말 랜덤 축제 뽑기", weekendDescription: "나라를 고르고 한 번 뽑으면 다가오는 주말에 실제 열리는 축제를 만나보세요.",
    birthdayNote: "출생 연도는 필요 없어요. 다음 해당 월·일의 행사만 검색하며 입력한 날짜를 계정이나 공유 주소에 저장하지 않아요.",
    weekendNote: "오늘이 토요일이나 일요일이면 남은 이번 주말을, 그 외에는 다가오는 토·일요일을 기준으로 찾아요.",
    birthdayStart: "생일 축제 찾기", weekendStart: "이번 주말 어디 갈까?", month: "월", day: "일", country: "나라", allCountries: "모든 지원 국가",
    loading: "축제를 찾는 중…", badInput: "유효한 월과 일을 선택해 주세요.", error: "행사를 불러오지 못했어요. 잠시 후 다시 시도하거나 축제 지도를 확인해 보세요.",
    empty: "아직 이 날짜에 확인된 행사가 없어요. 일정이 공개되면 결과가 달라질 수 있어요.", results: "찾은 행사", weekendResult: "이번 주말의 선택!",
    sourceOfficial: "공식 안내", source: "출처 확인", map: "지도에서 자세히 보기", again: "다른 행사 뽑기", onlyOne: "검색된 후보가 한 곳뿐이에요.",
    poolNotice: "공개 일정과 확인 가능한 출처가 있는 행사 중 최대 60개 후보를 조회합니다. 실제 운영·예약 여부는 주최 측에 확인하세요.",
    explore: "축제 지도 전체 둘러보기", hub: "다른 놀이터 보기", share: "이 도구 공유하기", shared: "도구 주소를 복사했어요.", shareFailed: "주소 복사를 완료하지 못했어요.",
    birthdayLabel: "생일 축제 찾기", weekendLabel: "주말 축제 뽑기", guide: "축제·공연 여행 가이드"
  },
  en: {
    birthdayTitle: "Find world festivals on your birthday", birthdayDescription: "Pick a month and day to discover scheduled events that overlap your next birthday.",
    weekendTitle: "Random festival picker for this weekend", weekendDescription: "Choose a country and draw a real event from the upcoming weekend.",
    birthdayNote: "No birth year needed. We look up the next occurrence of that month and day; your chosen date is not saved to your account or shared URL.",
    weekendNote: "On Saturday or Sunday, we draw from the remaining weekend; otherwise, we use the upcoming Saturday and Sunday.",
    birthdayStart: "Find birthday festivals", weekendStart: "Pick a weekend festival", month: "Month", day: "Day", country: "Country", allCountries: "All supported countries",
    loading: "Finding events…", badInput: "Choose a valid month and day.", error: "We couldn't load events. Try again later or browse the festival map.",
    empty: "There are no confirmed events in these results yet. New schedules may be announced later.", results: "Matching events", weekendResult: "Your weekend pick!",
    sourceOfficial: "Official information", source: "Check source", map: "Explore on the map", again: "Draw another event", onlyOne: "Only one event was found in the shortlist.",
    poolNotice: "Searches up to 60 candidates with published schedules and source links. Confirm current plans and reservations with organisers.",
    explore: "Explore the festival map", hub: "More playful tools", share: "Share this tool", shared: "Tool link copied.", shareFailed: "Couldn't copy the link.",
    birthdayLabel: "Birthday festival finder", weekendLabel: "Weekend festival picker", guide: "Festival & concert guides"
  },
  "zh-TW": {
    birthdayTitle: "尋找生日當天的世界節慶", birthdayDescription: "選擇月份和日期，探索下一次生日當天有公布日程的節慶與活動。",
    weekendTitle: "本週末隨機節慶抽籤", weekendDescription: "選擇國家，一鍵抽出即將到來的週末實際有日程的活動。",
    birthdayNote: "不需要出生年份。只查詢下一次的相同月日，不會將所選日期儲存至帳戶或分享網址。",
    weekendNote: "若今天是週六或週日，以本週末剩餘時間為準；其他日子則以即將到來的週六、週日為準。",
    birthdayStart: "尋找生日節慶", weekendStart: "抽出週末節慶", month: "月", day: "日", country: "國家", allCountries: "所有支援國家",
    loading: "搜尋活動中…", badInput: "請選擇有效的月份和日期。", error: "無法載入活動。稍後重試或瀏覽節慶地圖。",
    empty: "目前結果中沒有已確認的活動。新日程公布後，結果可能改變。", results: "符合的活動", weekendResult: "你的週末選擇！",
    sourceOfficial: "官方資訊", source: "查看來源", map: "在地圖上探索", again: "再抽一次", onlyOne: "目前只有一個候選活動。",
    poolNotice: "查詢最多 60 個有公布日程與來源連結的候選活動；實際營運及預約資訊請向主辦方確認。",
    explore: "瀏覽節慶地圖", hub: "更多好玩工具", share: "分享這個工具", shared: "已複製工具連結。", shareFailed: "無法複製連結。",
    birthdayLabel: "生日節慶搜尋", weekendLabel: "週末節慶抽籤", guide: "節慶及音樂會指南"
  },
} satisfies Record<Locale,Record<string,string>>;
