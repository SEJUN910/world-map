"use client";
import { useState, useTransition } from "react";
import { countries, COUNTRY_CODES } from "./countries";
import { translate, type Locale } from "./i18n";
import { pickIndex } from "./play-festivals";
import { festivalPlayCopy } from "./play-festivals-copy";
import { findPlayFestivals, type FestivalLookup } from "@/app/play/birthday-festivals/actions";
import type { PlayFestivalCard } from "./play-festivals-data";
import "./play-festivals.css";

const range = (n: number) => Array.from({length:n},(_,i)=>i+1);
const monthDays = [31,29,31,30,31,30,31,31,30,31,30,31];

export function FestivalPlay({ mode, locale, initialMonth, initialDay }: { mode: "birthday" | "weekend"; locale: Locale; initialMonth: number; initialDay: number }) {
  const t = festivalPlayCopy[locale];
  const [country,setCountry] = useState(mode === "birthday" ? "" : "kr");
  const [month,setMonth] = useState(initialMonth);
  const [day,setDay] = useState(initialDay);
  const [result,setResult] = useState<FestivalLookup | null>(null);
  const [selection,setSelection] = useState<number | null>(null);
  const [pending,startTransition] = useTransition();
  const [shareNotice,setShareNotice] = useState("");
  const reset = () => { setResult(null); setSelection(null); setShareNotice(""); };
  function run() {
    reset();
    startTransition(async () => {
      try {
        const response = await findPlayFestivals(mode === "birthday" ? {mode, month, day, country, locale} : {mode, country, locale});
        setResult(response);
        if (mode === "weekend" && response.status === "ok") setSelection(pickIndex(response.items.length));
      } catch { setResult({status:"error"}); }
    });
  }
  function another() {
    if (result?.status !== "ok" || result.items.length < 2) return;
    // Pick from all except the current result, so a redraw visibly changes.
    const index = pickIndex(result.items.length - 1);
    if (index !== null) setSelection(index >= (selection ?? -1) ? index+1 : index);
  }
  async function share() {
    const url = new URL(location.pathname,location.origin);
    url.searchParams.set("lang",locale);
    // Never share chosen date or selected personal fields.
    try {
      if (navigator.share) await navigator.share({title: mode === "birthday" ? t.birthdayTitle : t.weekendTitle,url:url.href});
      else { await navigator.clipboard.writeText(url.href); setShareNotice(t.shared); }
    } catch (error) {
      if (!(error instanceof Error) || error.name !== "AbortError") {
        try { await navigator.clipboard.writeText(url.href); setShareNotice(t.shared); }
        catch { setShareNotice(t.shareFailed); }
      }
    }
  }
  function card(item: PlayFestivalCard) {
    const countryLabel = translate(locale,countries[item.country].name);
    return <article className="play-result festival-play-card" key={item.id}>
      <span className="festival-play-tag">{countryLabel}</span>
      <h3>{item.title}</h3>
      <p className="festival-play-date">{item.dateLabel}</p>
      <p>{item.venue}</p>
      <div className="festival-play-links">
        <a className="play-link" href={item.href}>{t.map} →</a>
        <a className="play-link" href={item.source} target="_blank" rel="noreferrer noopener">{item.official?t.sourceOfficial:t.source} ↗</a>
        {mode==="weekend"&&<a className="play-link" href={countries[item.country].path+"?lang="+locale}>{t.explore} →</a>}
      </div>
    </article>;
  }
  const matching = result?.status === "ok" ? result.items : [];
  return <>
    <section className="play-panel festival-play-panel" aria-label={mode==="birthday"?t.birthdayLabel:t.weekendLabel}>
      <form onSubmit={e => { e.preventDefault(); if (!pending) run(); }} className="festival-play-form">
        {mode === "birthday" && <div className="festival-play-date-input">
          <label>{t.month}<select value={month} disabled={pending} onChange={e=>{const m=Number(e.target.value); setMonth(m); setDay(d=>Math.min(d,monthDays[m-1])); reset();}}>{range(12).map(n=><option key={n} value={n}>{n}</option>)}</select></label>
          <label>{t.day}<select value={day} disabled={pending} onChange={e=>{setDay(Number(e.target.value));reset();}}>{range(monthDays[month-1]).map(n=><option key={n} value={n}>{n}</option>)}</select></label>
        </div>}
        <label>{t.country}<select value={country} onChange={e=>{setCountry(e.target.value);reset();}} disabled={pending}>
          {mode === "birthday" && <option value="">{t.allCountries}</option>}
          {COUNTRY_CODES.map(code=><option value={code} key={code}>{translate(locale,countries[code].name)}</option>)}
        </select></label>
        <button type="submit" className="play-button" data-play-action="start" disabled={pending}>{pending?t.loading:mode==="birthday"?t.birthdayStart:t.weekendStart}</button>
      </form>
      <p className="festival-play-note">{mode==="birthday"?t.birthdayNote:t.weekendNote}</p>
    </section>
    <section className="festival-play-results" aria-live="polite" aria-busy={pending}>
      {pending && <p role="status">{t.loading}</p>}
      {result?.status === "invalid" && <p role="status" className="play-panel">{t.badInput}</p>}
      {result?.status === "error" && <p role="status" className="play-panel">{t.error}</p>}
      {result?.status === "ok" && <>
        <h2>{mode==="birthday"?t.results:t.weekendResult} · {result.from}{result.to!==result.from?" — "+result.to:""}</h2>
        {matching.length===0 ? <div className="play-panel"><p>{t.empty}</p><a className="play-link" href={country?countries[country as keyof typeof countries].path+"?lang="+locale:"/festivals?lang="+locale}>{t.explore} →</a></div>
          : mode==="birthday"?<div className="festival-play-grid">{matching.map(card)}</div>:
            <>
              {selection!==null && matching[selection] && card(matching[selection])}
              {matching.length>1?<button type="button" className="play-button" data-play-action="start" onClick={another}>{t.again}</button>:<p>{t.onlyOne}</p>}
            </>}
        {!!matching.length && <p className="festival-play-note">{t.poolNotice}</p>}
        <button type="button" className="play-button festival-play-share" data-play-action="share" onClick={share}>{t.share}</button>
      </>}
      {shareNotice && <p role="status">{shareNotice}</p>}
    </section>
  </>;
}
