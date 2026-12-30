"use client";

import { useState } from "react";
import { filterGuides, type GuideCard } from "@/lib/guide-search";
import type { Locale } from "@/lib/i18n";

const clear = { group: "", query: "", date: "", status: "" };

export function GuideFinder({ cards, groups, locale, church }: {
  cards: GuideCard[]; groups: Record<string, string>; locale: Locale; church: boolean;
}) {
  const [filter, setFilter] = useState(clear);
  const tr = (ko: string, en: string, zh: string) => ({ ko, en, "zh-TW": zh })[locale];
  const results = filterGuides(cards, filter);
  const count = results.reduce((sum, card) => sum + card.items.length, 0);
  const active = Object.values(filter).some(Boolean);
  const search = church ? tr("인물·장소·성경 구절", "Person, place or verse", "人物、地點或經節")
    : tr("행사명·도시·장소", "Event, city or venue", "活動、城市或場地");
  const examples = church ? { ko: ["헤브론", "예루살렘", "바울"], en: ["Hebron", "Jerusalem", "Paul"], "zh-TW": ["希伯崙", "耶路撒冷", "保羅"] }
    : { ko: ["부산", "눈축제", "벚꽃"], en: ["Busan", "Snow", "Cherry"], "zh-TW": ["釜山", "雪祭", "櫻花"] };
  return <>
    <section className="guide-search" role="search" aria-label={search}>
      <div className="guide-search__fields">
        <label>{search}
          <input type="search" value={filter.query} placeholder={examples[locale].join(", ")}
            onChange={e => setFilter({ ...filter, query: e.target.value })} />
        </label>
        {!church && <>
          <label>{tr("방문일", "Visit date", "到訪日期")}
            <input type="date" value={filter.date}
              onChange={e => setFilter({ ...filter, date: e.target.value, status: e.target.value ? "dated" : "" })} />
          </label>
          <label>{tr("일정 발표", "Date status", "日期狀態")}
            <select value={filter.status} onChange={e => setFilter({ ...filter, status: e.target.value,
              date: e.target.value === "dated" ? filter.date : "" })}>
              <option value="">{tr("전체 일정", "All dates", "所有日期")}</option>
              <option value="live">{tr("진행 중", "On now", "進行中")}</option>
              <option value="dated">{tr("날짜 발표", "Dates listed", "日期已公布")}</option>
              <option value="tentative">{tr("시기만 안내", "Tentative", "暫定")}</option>
              <option value="pending">{tr("일정 미확인", "Unconfirmed", "日期待確認")}</option>
              <option value="inactive">{tr("종료·취소·연기·재확인", "Ended or on hold", "結束或異動")}</option>
            </select>
          </label>
        </>}
      </div>
      <div className="guide-search__filters" role="group" aria-label={church ? tr("주제", "Topic", "主題") : tr("지역", "Destination", "地區")}>
        {Object.entries({ "": tr("전체", "All", "全部"), ...groups }).map(([key, label]) =>
          <button key={key} type="button" aria-pressed={key === filter.group}
            onClick={() => setFilter({ ...filter, group: key })}>{label}</button>)}
      </div>
      {!church && <small>{tr("방문일을 고르면 날짜가 발표된 특집 행사만 표시해요. 아래 나라별 달력에서 더 많은 행사를 볼 수 있어요.",
        "Pick a day to see featured events with published dates. Country calendars below include more events.",
        "選擇到訪日後，只顯示已公布日期的專題活動。更多活動請見下方各地日曆。")}</small>}
    </section>
    <div className="guide-search__status">
      <p role="status">{tr("특집 " + results.length + "편 · " + count + (church ? "개 항목" : "개 행사"),
        results.length + (results.length === 1 ? " guide" : " guides") + " · " + count + (church ? " entries" : " events"),
        results.length + " 篇專題 · " + count + (church ? " 個項目" : " 場活動"))}</p>
      <button type="button" disabled={!active} onClick={() => setFilter(clear)}>{tr("초기화", "Reset", "重設")}</button>
    </div>
    {!count && <p className="guide-search__empty">{tr("조건에 맞는 항목이 없어요. 검색어를 줄이거나 필터를 초기화해 보세요.",
      "No matches. Try a shorter search or reset the filters.", "找不到符合的項目，請縮短關鍵字或重設篩選條件。")}</p>}
    <div className="guide-index__results" data-calendar-incomplete={cards.some(c => c.items.some(i => i.state === "unavailable")) || undefined}>{results.map(card => <article key={card.href}>
      <h2><a href={card.href}>{card.title} <span aria-hidden="true">↗</span></a></h2>
      <details key={active ? "filtered" : "all"} open={active}>
        <summary><span>{card.items.length}</span>{active ? tr("검색 결과", "Matches", "搜尋結果")
          : card.items.slice(0, 2).map(item => item.name).join(" · ") + (card.items.length > 2 ? " …" : "")}</summary>
        <ul>{card.items.map(item => <li key={item.href}>
          <a href={item.href}><span>{item.name}</span><small>{item.label}</small></a>
        </li>)}</ul>
      </details>
    </article>)}</div>
  </>;
}
