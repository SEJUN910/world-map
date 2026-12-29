"use client";

import { useState } from "react";
import type { Locale } from "@/lib/i18n";

type Row = { title: string; region: string; date: string; href: string; suggest: boolean };
type Group = { month: string; rows: Row[] };

export function FestivalCalendar({ groups, locale }: { groups: Group[]; locale: Locale }) {
  const [when, setWhen] = useState("");
  const [region, setRegion] = useState("");
  const tr = (ko: string, en: string, zh: string) => ({ ko, en, "zh-TW": zh })[locale];
  const label = (key: string) => key === "undated" ? tr("일정 미정", "Dates pending", "日期未定") : key.replace("-", ".");
  const seasons = [
    { label: tr("봄", "Spring", "春") + " · 3–5", months: "03 04 05" },
    { label: tr("여름", "Summer", "夏") + " · 6–8", months: "06 07 08" },
    { label: tr("가을", "Autumn", "秋") + " · 9–11", months: "09 10 11" },
    { label: tr("겨울", "Winter", "冬") + " · 12–2", months: "12 01 02" },
  ];
  const regions = [...new Set(groups.flatMap(group => group.rows.map(row => row.region)).filter(Boolean))].sort();
  const matches = groups.filter(({ month }) => !when || month === when || when.split(" ").includes(month.slice(5)))
    .map(({ month, rows }) => ({ month, rows: rows.filter(row => !region || row.region === region) }))
    .filter(group => group.rows.length);
  const choices = matches.flatMap(group => group.rows).filter(row => row.suggest);
  const picks: Row[] = [];
  // Show nearby dates, spreading picks across locations before repeating a region.
  for (const distinct of [true, false]) {
    for (const row of choices) {
      if (picks.length === 3) break;
      if (!picks.includes(row) && (!distinct || !picks.some(pick => pick.region === row.region))) picks.push(row);
    }
  }
  const count = (n: number) => tr(n + "건", n + (n === 1 ? " event" : " events"), n + " 項");
  return <>
    <div className="calendar-filters">
      <label>{tr("시작 월·계절", "Start month or season", "開始月份或季節")}
        <select value={when} onChange={e => setWhen(e.target.value)}>
          <option value="">{tr("모든 일정", "All dates", "全部日期")}</option>
          <optgroup label={tr("계절", "Season", "季節")}>{seasons.map(s => <option value={s.months} key={s.months}>{s.label}</option>)}</optgroup>
          <optgroup label={tr("월별", "Month", "月份")}>{groups.map(g => <option value={g.month} key={g.month}>{label(g.month)}</option>)}</optgroup>
        </select>
      </label>
      <label>{tr("지역", "Region", "地區")}
        <select value={region} onChange={e => setRegion(e.target.value)}>
          <option value="">{tr("전체 지역", "All regions", "所有地區")}</option>
          {regions.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <button type="button" onClick={() => { setWhen(""); setRegion(""); }}>{tr("초기화", "Reset", "重設")}</button>
    </div>
    <p role="status">{matches.length ? count(matches.reduce((n, group) => n + group.rows.length, 0))
      : tr("조건에 맞는 행사가 없어요. 다른 시기나 지역을 골라 보세요.", "No events. Try another time or region.", "沒有符合的活動，請調整日期或地區。")}</p>
    {picks.length > 0 && <section className="trip-picks">
      <h2>{tr("여행 일정에 담아볼 행사", "Ideas for your trip", "行程靈感")}</h2>
      <div>{picks.map(row => <a key={row.href} href={row.href}><small>{row.region} · {row.date}</small><strong>{row.title}</strong></a>)}</div>
    </section>}
    {matches.map(({ month, rows }, index) =>
      <details className="calendar-month" key={JSON.stringify([when, region, month])} open={index === 0}>
        <summary>{label(month)} <small>{count(rows.length)}</small></summary>
        {rows.map(row => <a key={row.href} href={row.href}>
          <span>{row.date}</span><strong>{row.title}</strong><span>{row.region}</span>
        </a>)}
      </details>)}
  </>;
}
