"use client";
import type { FestivalEvent } from "@/lib/events";
import type { ZeroResult } from "@/lib/zero-result";
import { useTranslations } from "./language-provider";
import { EventListItem } from "./event-list-item";

// Under "No discoveries here yet": one way out (fewer filters, one word, or a
// close spelling) and a few picks. Opening a pick is recorded as via=suggestion.
export function ZeroResultHelp({ help, onSearch, onShowOnMap, onOpen }: {
  help: ZeroResult | null | undefined;
  /** Search again; clearFilters drops the region and filters too. */
  onSearch: (query: string, clearFilters: boolean) => void;
  onShowOnMap?: (event: FestivalEvent) => void;
  onOpen?: (event: FestivalEvent) => void;
}) {
  const { t } = useTranslations();
  if (!help || (!help.alternative && !help.recommended.length)) return null;
  const alternative = help.alternative;
  return <div className="zero-help">
    {alternative && <p className="zero-help__alternative">
      {alternative.type === "unfiltered" && <>{t("필터 없이 찾으면 {count}건 있어요.", { count: alternative.count })} <button type="button" onClick={() => onSearch(alternative.query, true)}>{t("보기")}</button></>}
      {alternative.type === "partial" && <>{t("'{word}'만 맞는 행사 {count}건", { word: alternative.word, count: alternative.count })} <button type="button" onClick={() => onSearch(alternative.word, false)}>{t("보기")}</button></>}
      {alternative.type === "suggestion" && <>{t("혹시 이걸 찾으셨나요?")} <button type="button" onClick={() => onSearch(alternative.query, true)}>{alternative.query}</button></>}
    </p>}
    {!!help.recommended.length && <section className="zero-help__picks" aria-label={t("이런 행사는 어때요?")}>
      <h3>{t("이런 행사는 어때요?")}</h3>
      <div className="zero-help__rows">
        {help.recommended.map((event) => <EventListItem key={event.id} event={event} via="suggestion" onOpen={onOpen} onShowOnMap={onShowOnMap} />)}
      </div>
    </section>}
  </div>;
}
