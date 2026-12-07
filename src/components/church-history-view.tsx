"use client";
import type { ChurchHistory } from "@/lib/church-history";
import { useTranslations } from "./language-provider";

// One country's church history: overview, timeline, current issues and numbered sources.
// Citation marks link to their source at the end.
export function ChurchHistoryView({ history }: { history: ChurchHistory }) {
  const { t } = useTranslations();
  const known = new Set(history.sources.map((source) => source.id));
  const cite = (ids: number[]) => ids.filter((id) => known.has(id)).map((id) => <a key={id} className="church-history__cite" href={`#church-source-${id}`} aria-label={t("출처 {n}", { n: id })}>[{id}]</a>);
  return <article className="church-history" lang={history.locale}>
    {history.status !== "published" && <p className="church-history__draft" role="note">{t("검수 전 초안이에요. 운영자가 확인한 뒤 공개돼요.")}</p>}
    <h2>{history.title}</h2>
    {history.overview.map((paragraph, index) => <p key={index}>{paragraph}</p>)}

    <h3>{t("연표")}</h3>
    <ol className="church-timeline">
      {history.timeline.map((item, index) => <li key={index}>
        <span className="church-timeline__year">{item.year}</span>
        <div><strong>{item.title}</strong> <span>{item.text}</span> {cite(item.sources)}</div>
      </li>)}
    </ol>

    <h3>{t("지금의 이슈")}</h3>
    <ul className="church-issues">
      {history.issues.map((issue, index) => <li key={index}>
        <strong>{issue.title}</strong> <span className="church-issues__as-of">{t("{date} 기준", { date: issue.asOf })}</span>
        <p>{issue.text} {cite(issue.sources)}</p>
      </li>)}
    </ul>

    <h3>{t("출처")}</h3>
    <ol className="church-sources">
      {history.sources.map((source) => <li key={source.id} id={`church-source-${source.id}`} value={source.id}>
        <a href={source.url} target="_blank" rel="noopener noreferrer nofollow">{source.title}</a> · {source.publisher}
      </li>)}
    </ol>
    <p className="church-history__updated">{t("마지막 정리: {date}", { date: history.updated })}</p>
  </article>;
}
