"use client";
import { useState } from "react";
import { HISTORY_TAG_LABELS, HISTORY_TAGS, type ChurchHistory, type HistoryImage, type HistoryTag } from "@/lib/church-history-meta";
import { useTranslations } from "./language-provider";
import { Flag } from "./flag";

// One country's church history: overview, a timeline that can be narrowed by tag, current
// issues and numbered sources. Citation marks link to their source at the end.
export function ChurchHistoryView({ history, worldLink, headingLevel = 2 }: { history: ChurchHistory; worldLink?: string; headingLevel?: 1 | 2 }) {
  const { t } = useTranslations();
  const [tag, setTag] = useState<HistoryTag | null>(null);
  const known = new Set(history.sources.map((source) => source.id));
  const cite = (ids: number[]) => ids.filter((id) => known.has(id)).map((id) => <a key={id} className="church-history__cite" href={`#church-source-${id}`} aria-label={t("출처 {n}", { n: id })}>[{id}]</a>);
  const used = HISTORY_TAGS.filter((name) => history.events.some((event) => event.tags.includes(name)));
  const events = tag ? history.events.filter((event) => event.tags.includes(tag)) : history.events;
  return <article className="church-history" lang={history.locale}>
    {history.status !== "published" && <p className="church-history__draft" role="note">{t("검수 전 초안이에요. 운영자가 확인한 뒤 공개돼요.")}</p>}
    {headingLevel === 1
      ? <h1 className="church-history__title"><Flag iso={history.country} size={28} />{history.title}</h1>
      : <h2 className="church-history__title"><Flag iso={history.country} size={22} />{history.title}</h2>}
    {history.overview.map((paragraph, index) => <p key={index}>{paragraph}</p>)}

    <h3>{t("연표")}</h3>
    {used.length > 1 && <div className="church-tags" role="group" aria-label={t("주제로 보기")}>
      <button type="button" className="church-tag" aria-pressed={!tag} onClick={() => setTag(null)}>{t("전체")}</button>
      {used.map((name) => <button key={name} type="button" className="church-tag" aria-pressed={tag === name} onClick={() => setTag(tag === name ? null : name)}>{t(HISTORY_TAG_LABELS[name])}</button>)}
    </div>}
    <ol className="church-timeline">
      {events.map((item) => <li key={`${item.from}-${item.title}`}>
        <span className="church-timeline__year">{item.year}</span>
        <div>
          <strong>{item.title}</strong> <span>{item.text}</span> {cite(item.sources)}
          <span className="church-timeline__tags">{item.tags.map((name) => <span key={name}>#{t(HISTORY_TAG_LABELS[name])}</span>)}</span>
          {item.image && <HistoryPhoto image={item.image} />}
        </div>
      </li>)}
    </ol>
    {worldLink && <p className="church-history__world"><a href={worldLink}>{t("세계 개신교 연표 보기")} →</a></p>}

    {history.issues.length > 0 && <>
      <h3>{t("지금의 이슈")}</h3>
      <ul className="church-issues">
        {history.issues.map((issue, index) => <li key={index}>
          <strong>{issue.title}</strong> <span className="church-issues__as-of">{t("{date} 기준", { date: issue.asOf })}</span>
          <p>{issue.text} {cite(issue.sources)}</p>
        </li>)}
      </ul>
    </>}

    <h3>{t("출처")}</h3>
    <ol className="church-sources">
      {history.sources.map((source) => <li key={source.id} id={`church-source-${source.id}`} value={source.id}>
        <a href={source.url} target="_blank" rel="noopener noreferrer nofollow">{source.title}</a> · {source.publisher}
      </li>)}
    </ol>
    <p className="church-history__updated">{t("마지막 정리: {date}", { date: history.updated })}</p>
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
