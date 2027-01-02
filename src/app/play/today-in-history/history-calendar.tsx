"use client";
import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { historyDateFromHash, historyDateLabel, historyOnDate, shiftHistoryDate, validHistoryDate, type HistoryEvent } from "@/lib/play-history";
import { copy } from "./copy";
import styles from "./history.module.css";

export function HistoryCalendar({ locale, initialDate }: { locale: Locale; initialDate: string }) {
  const t = copy[locale];
  const [date, setDate] = useState(initialDate);
  const [draft, setDraft] = useState(initialDate);
  const [status, setStatus] = useState("");
  const [manualUrl, setManualUrl] = useState("");
  useEffect(() => {
    function sync() {
      const shared = historyDateFromHash(window.location.hash);
      if (shared) { setDate(shared); setDraft(shared); }
    }
    // A shared URL restores the selected calendar day without putting it into SEO parameters.
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  function choose(value: string) {
    if (!validHistoryDate(value)) return;
    setDate(value); setDraft(value); setStatus(""); setManualUrl("");
    window.history.replaceState(null, "", `#date=${value}`);
  }
  const { exact, nearby } = historyOnDate(date);
  async function share(event?: HistoryEvent) {
    const url = new URL(window.location.href);
    url.hash = "date=" + (event?.date ?? date);
    const message = event ? historyDateLabel(event.date, locale, true) + " · " + event.title[locale] : historyDateLabel(date, locale) + " · " + t.title;
    setManualUrl(""); setStatus("");
    try {
      if (navigator.share) { await navigator.share({ title:t.title, text:message, url:url.href }); return; }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(message + "\n" + url.href);
      setStatus(t.copied);
    } catch {
      setStatus(t.copyFail); setManualUrl(url.href);
    }
  }
  function card(e: HistoryEvent, alternate: boolean) {
    return <article key={e.date + e.iso} className={`play-panel ${styles.card}`}>
      <time dateTime={e.date} className={styles.eventDate}>{historyDateLabel(e.date, locale, true)}</time>
      <h3>{e.title[locale]}</h3>
      <p>{e.description[locale]}</p>
      <div className={styles.actions}>
        <a className="play-link" href={`${e.path}?lang=${locale}#${e.anchor}`}>{t.more} →</a>
        {alternate && <button type="button" className="play-button" data-play-action="start" onClick={() => choose(e.date)}>{t.choose}</button>}
        <button type="button" className="play-button" data-play-action="share" onClick={() => share(e)}>{t.share}</button>
      </div>
      <p className={styles.source}>{t.source}: <a href={e.source.url} target="_blank" rel="noopener noreferrer">{e.source.name}</a></p>
    </article>;
  }
  return <>
    <section className={`play-panel ${styles.controls}`} aria-label={t.date}>
      <form className={styles.picker} onSubmit={e => { e.preventDefault(); choose(draft); }}>
        <label htmlFor="history-date">{t.date}</label>
        <input type="date" id="history-date" min="1000-01-01" max="9999-12-31" value={draft} required onChange={e => setDraft(e.target.value)} />
        <button className="play-button" type="submit" data-play-action="start" disabled={!validHistoryDate(draft)}>{t.go}</button>
      </form>
      <div className={styles.actions}>
        <button className="play-button" type="button" data-play-action="start" disabled={date === "1000-01-01"} onClick={() => choose(shiftHistoryDate(date,-1))}>← {t.prev}</button>
        <button className="play-button" type="button" data-play-action="start" onClick={() => choose(initialDate)}>{t.today}</button>
        <button className="play-button" type="button" data-play-action="start" disabled={date === "9999-12-31"} onClick={() => choose(shiftHistoryDate(date,1))}>{t.next} →</button>
      </div>
      <small>{t.hint}</small>
    </section>
    <section className="play-result" aria-labelledby="history-heading">
      <h2 id="history-heading">{historyDateLabel(date, locale)} · {t.exact}</h2>
      <p role="status">{!exact.length ? t.noExact : (locale === "ko" ? `${exact.length}개의 기록` : locale === "zh-TW" ? `${exact.length} 筆記錄` : `${exact.length} ${exact.length === 1 ? "entry" : "entries"}`)}</p>
      {exact.map(e => card(e,false))}
      <button className="play-button" type="button" data-play-action="share" onClick={() => share()}>{t.shareDate}</button>
      <p role="status">{status}</p>
      {manualUrl && <label>{t.shareLabel}<input className={styles.manualUrl} readOnly value={manualUrl} onFocus={e => e.target.select()} /></label>}
    </section>
    {nearby.length ? <section aria-labelledby="history-nearby">
      <h2 id="history-nearby">{t.sameMonth}</h2><p>{t.fallback}</p>
      {nearby.map(e => card(e,true))}
    </section> : !exact.length && <p>{t.empty}</p>}
  </>;
}
