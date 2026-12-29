"use client";
import { useEffect, useState } from "react";
import { HISTORY_TAG_LABELS, HISTORY_TAGS, type ChurchHistory, type HistoryImage, type HistoryTag } from "@/lib/church-history-meta";
import { useTranslations } from "./language-provider";

// One country's church history: overview, a timeline that can be narrowed by tag, current
// issues and numbered sources. Citation marks link to their source at the end.
export function ChurchHistoryView({ history, worldLink, mapPath, headingLevel = 2 }: { history: ChurchHistory; worldLink?: string; mapPath?: string; headingLevel?: 1 | 2 }) {
  const { t } = useTranslations();
  const [tag, setTag] = useState<HistoryTag | null>(null);
  // Browser back/forward can target an event hidden by a topic filter.
  useEffect(() => {
    function reveal() {
      const id = window.location.hash.slice(1);
      if (!history.events.some(event => event.anchor === id)) return;
      setTag(null);
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    }
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, [history.events]);
  const known = new Set(history.sources.map((source) => source.id));
  const cite = (ids: number[]) => ids.filter((id) => known.has(id)).map((id) => <a key={id} className="church-history__cite" href={`#church-source-${id}`} aria-label={t("출처 {n}", { n: id })}>[{id}]</a>);
  const used = HISTORY_TAGS.filter((name) => history.events.some((event) => event.tags.includes(name)));
  const events = tag ? history.events.filter((event) => event.tags.includes(tag)) : history.events;
  const map = history.journey;
  return <article className="church-history" lang={history.locale}>
    {history.status !== "published" && <p className="church-history__draft" role="note">{t("검수 전 초안이에요. 운영자가 확인한 뒤 공개돼요.")}</p>}
    {headingLevel === 1 ? <h1 className="church-history__title">{history.title}</h1> : <h2>{history.title}</h2>}
    {history.overview.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
    {map && <a className="journey-context" href={map.path + "?lang=" + history.locale + map.hash}>
      <strong>{map.place} · {map.name} →</strong><span>{map.text}</span>
    </a>}

    <details className="church-toc" id="history-contents">
      <summary>{t("연표 목차")} <span>{history.events.length}</span></summary>
      <nav aria-label={t("연표 목차")} onClick={e => {
        const link = (e.target as Element).closest("a");
        if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const menu = e.currentTarget.closest("details");
        if (menu) menu.open = false;
        setTag(null);
        requestAnimationFrame(() => document.getElementById(link.hash.slice(1))?.scrollIntoView({ block: "start" }));
      }}>
        {history.events.map(event => <a key={event.anchor} href={"#" + event.anchor}>
          <span>{event.year}</span>{event.title}
        </a>)}
        {history.issues.length > 0 && <a href="#history-issues">{t("지금의 이슈")}</a>}
        <a href="#history-sources">{t("출처")}</a>
      </nav>
    </details>
    <h3>{t("연표")}</h3>
    {used.length > 1 && <div className="church-tags" role="group" aria-label={t("주제로 보기")}>
      <button type="button" className="church-tag" aria-pressed={!tag} onClick={() => setTag(null)}>{t("전체")}</button>
      {used.map((name) => <button key={name} type="button" className="church-tag" aria-pressed={tag === name} onClick={() => setTag(tag === name ? null : name)}>{t(HISTORY_TAG_LABELS[name])}</button>)}
    </div>}
    <ol className="church-timeline">
      {events.map((item) => <li key={item.anchor} id={item.anchor} tabIndex={-1}>
        <span className="church-timeline__year">{item.year}</span>
        <div>
          <strong><a href={item.storyPath ? item.storyPath + "?lang=" + history.locale : "#" + item.anchor}>{item.title}</a></strong>
          <span>{item.text}</span> {cite(item.sources)}
          {item.storyPath && <a className="story-more" href={item.storyPath + "?lang=" + history.locale}>{t("사건 해설 읽기")} →</a>}
          {item.people?.length && <span className="history-people">{item.people.map(p =>
            <a key={p.path} href={p.path + "?lang=" + history.locale}>{p.name}</a>)}</span>}
          {item.place && <div className="church-place">
            <a href={mapPath
              ? mapPath + "?tab=churches&at=" + item.place.latitude + "," + item.place.longitude + "&lang=" + history.locale
              : "https://www.openstreetmap.org/?mlat=" + item.place.latitude + "&mlon=" + item.place.longitude + "#map=17/" + item.place.latitude + "/" + item.place.longitude}
              target={mapPath ? undefined : "_blank"} rel={mapPath ? undefined : "noopener noreferrer"}>
              <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.7" />
              </svg>
              {item.place.name} · {t("지도에서 보기")}{!mapPath && " ↗"}
            </a>
          </div>}
          <span className="church-timeline__tags">{item.tags.map((name) => <span key={name}>#{t(HISTORY_TAG_LABELS[name])}</span>)}</span>
          {item.image && <HistoryPhoto image={item.image} />}
        </div>
      </li>)}
    </ol>
    {worldLink && <p className="church-history__world"><a href={worldLink}>{t("세계 개신교 연표 보기")} →</a></p>}

    {history.issues.length > 0 && <>
      <h3 id="history-issues">{t("지금의 이슈")}</h3>
      <ul className="church-issues">
        {history.issues.map((issue, index) => <li key={index}>
          <strong>{issue.title}</strong> <span className="church-issues__as-of">{t("{date} 기준", { date: issue.asOf })}</span>
          <p>{issue.text} {cite(issue.sources)}</p>
        </li>)}
      </ul>
    </>}

    <h3 id="history-sources">{t("출처")}</h3>
    <ol className="church-sources">
      {history.sources.map((source) => <li key={source.id} id={`church-source-${source.id}`} value={source.id}>
        <a href={source.url} target="_blank" rel="noopener noreferrer nofollow">{source.title}</a> · {source.publisher}
      </li>)}
    </ol>
    <p className="church-history__updated">{t("마지막 정리: {date}", { date: history.updated })}</p>
    <a className="church-history__back" href="#history-contents">↑ {t("연표 목차")}</a>
  </article>;
}

/** A Wikimedia Commons photo with its author and license, as the license asks. */
export function HistoryPhoto({ image }: { image: HistoryImage }) {
  const { t } = useTranslations();
  return <figure className="church-photo">
    {/* eslint-disable-next-line @next/next/no-img-element -- Commons serves its own sized copy (640px); no resizing service needed. */}
    <img src={image.src} alt={image.alt} loading="lazy" decoding="async" width={image.width ?? undefined} height={image.height ?? undefined} referrerPolicy="no-referrer" />
    <figcaption>
      {image.alt} · <a href={image.page} target="_blank" rel="noopener noreferrer nofollow">{t("사진: {author}", { author: image.author })}</a>
      {" · "}{image.licenseUrl ? <a href={image.licenseUrl} target="_blank" rel="noopener noreferrer nofollow license">{image.license}</a> : image.license}
      {" · "}{t("위키미디어 공용")}
    </figcaption>
  </figure>;
}
