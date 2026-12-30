"use client";

import { useState } from "react";
import type { Locale } from "@/lib/i18n";

export type Life = {
  name: string; names: string[]; href: string; years: string; city: string;
  birth: number; death: number;
  events: { country: string; year: string; name: string; href: string }[];
};

const normalize = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[\s’'·-]/gu, "");

export function PeopleFinder({ people, locale }: { people: Life[]; locale: Locale }) {
  const [century, setCentury] = useState(0);
  const [country, setCountry] = useState("");
  const [query, setQuery] = useState("");
  const tr = (ko: string, en: string, zh: string) => ({ ko, en, "zh-TW": zh })[locale];
  const centuries = [...new Set(people.flatMap(p => {
    const first = Math.ceil(p.birth / 100);
    return Array.from({ length: Math.ceil(p.death / 100) - first + 1 }, (_, i) => first + i);
  }))].sort((a,b) => a-b);
  const countries = [...new Set(people.flatMap(p => p.events.map(e => e.country)))].sort((a,b) => a.localeCompare(b, locale));
  const words = query.split(/\s+/).map(normalize).filter(Boolean);
  const matches = people.flatMap(person => {
    if (century && (person.birth > century * 100 || person.death <= (century - 1) * 100)) return [];
    const terms = normalize([...person.names, person.years, person.city].join(" "));
    const events = person.events.filter(e => (!country || e.country === country)
      && words.every(w => terms.includes(w) || normalize(e.country + " " + e.name + " " + e.year).includes(w)));
    return events.length ? [{ ...person, events }] : [];
  });

  return <>
    <section className="guide-search" role="search" aria-label={tr("교회사 인물 검색", "Search people", "搜尋人物")}>
      <div className="guide-search__fields">
        <label>{tr("이름·도시·사건", "Name, city or event", "人名、城市或事件")}
          <input type="search" value={query} placeholder={tr("루터, 성경 번역", "Luther, Bible", "路德、聖經")}
            onChange={e => setQuery(e.target.value)} />
        </label>
        <label>{tr("생존 시기", "Lived during", "生存年代")}
          <select value={century} onChange={e => setCentury(Number(e.target.value))}>
            <option value="0">{tr("모든 시대", "All eras", "所有年代")}</option>
            {centuries.map(c => <option key={c} value={c}>{tr(c + "세기", c + (c === 21 ? "st" : "th") + " century", c + " 世紀")}</option>)}
          </select>
        </label>
        <label>{tr("관련 사건 지역", "Event location", "事件地區")}
          <select value={country} onChange={e => setCountry(e.target.value)}>
            <option value="">{tr("모든 지역", "All places", "所有地區")}</option>
            {countries.map(c => <option value={c} key={c}>{c}</option>)}
          </select>
        </label>
      </div>
    </section>
    <div className="guide-search__status">
      <p role="status">{tr(matches.length + "명 · 출생 연도순", matches.length + " people by birth year", matches.length + " 位人物，依出生年排列")}</p>
      <button type="button" disabled={!query && !century && !country}
        onClick={() => { setCentury(0); setCountry(""); setQuery(""); }}>{tr("초기화", "Reset", "重設")}</button>
    </div>
    {!matches.length && <p className="guide-search__empty">{tr("검색어나 필터를 바꿔 보세요.", "Try a different search or filter.", "請更改關鍵字或篩選條件。")}</p>}
    <div className="people-results">{matches.map(p => <article key={p.href}>
      <small>{p.years} · {p.city}</small>
      <h2><a href={p.href}>{p.name} →</a></h2>
      <ul>{p.events.map(e => <li key={e.href}><a href={e.href}><small>{e.country} · {e.year}</small>{e.name}</a></li>)}</ul>
    </article>)}</div>
  </>;
}
