"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { AreaGroup } from "@/lib/area-summary";
import type { AreaSummaryData } from "@/lib/explorer-page";
import type { DiscoveryFilters } from "@/lib/discovery-filters";
import { CATEGORY_COLORS, CATEGORY_LABELS } from "@/lib/event-categories";
import { TAG_LABELS } from "@/lib/event-tags";
import { EVENT_THEMES, themeIcon } from "@/lib/event-themes";
import { eventDate, eventPath, type FestivalEvent } from "@/lib/events";
import { fallBackToOriginal, posterSrc } from "@/lib/poster-image";
import { EventPosterDialog } from "./event-poster-dialog";
import { useTranslations } from "./language-provider";

const COLLAPSED_KEY = "festiva-area-summary-collapsed";

/**
 * "{place} at a glance" above the list of a chosen region or map area: group chips with
 * counts, then a short preview of the first groups. A chip or "see all" applies that
 * group's filter (region, area and search stay). Collapsing hides the previews.
 */
export function AreaSummary({ summary, place, filters, disabled = false, onChange, onShowOnMap }: {
  summary: AreaSummaryData;
  place: string;
  filters: DiscoveryFilters;
  disabled?: boolean;
  onChange: (filters: DiscoveryFilters) => void;
  onShowOnMap?: (event: FestivalEvent) => void;
}) {
  const { t, locale } = useTranslations();
  const [collapsed, setCollapsed] = useState(false);
  // Read after mounting so the server and the first client render agree.
  useEffect(() => { try { setCollapsed(localStorage.getItem(COLLAPSED_KEY) === "1"); } catch { /* storage blocked */ } }, []);
  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    try { if (next) localStorage.setItem(COLLAPSED_KEY, "1"); else localStorage.removeItem(COLLAPSED_KEY); } catch { /* storage blocked */ }
  }
  const events = new Map(summary.events.map((event) => [event.id, event]));
  const apply = (group: AreaGroup) => onChange(group.kind === "theme" ? { ...filters, theme: group.theme }
    : group.kind === "tag" ? { ...filters, category: group.category, tag: group.tag } : { ...filters, category: group.category, tag: "" });
  const label = (group: AreaGroup) => group.kind === "theme"
    ? <><span aria-hidden="true">{themeIcon(group.theme)}</span>{t(EVENT_THEMES[group.theme].label)}</>
    : group.kind === "tag" ? <>#{t(TAG_LABELS[group.tag])}</>
    : <><span className="category-dot" style={{ background: CATEGORY_COLORS[group.category] }} aria-hidden="true" />{t(CATEGORY_LABELS[group.category])}</>;
  const previews = collapsed ? [] : summary.groups.filter((group) => group.preview.some((id) => events.has(id)));
  return <section className="area-summary" aria-label={t("{place} 한눈에", { place })}>
    <div className="area-summary__head">
      <h2><span aria-hidden="true">📍</span>{t("{place} 한눈에", { place })}</h2>
      <button type="button" className="area-summary__toggle" aria-expanded={!collapsed} onClick={toggle}>{t(collapsed ? "펼치기" : "접기")}</button>
    </div>
    <div className="area-summary__chips" role="group" aria-label={t("묶어 보기")}>
      {summary.groups.map((group, index) => <button key={index} type="button" className="area-chip" disabled={disabled} onClick={() => apply(group)}>
        {label(group)}<span className="area-chip__count">{group.count.toLocaleString(locale)}</span>
      </button>)}
    </div>
    {previews.map((group, index) => <div key={index} className="area-group">
      <div className="area-group__head">
        <h3>{label(group)} <span className="area-chip__count">{group.count.toLocaleString(locale)}</span></h3>
        <button type="button" disabled={disabled} onClick={() => apply(group)}>{t("모두 보기")} <span aria-hidden="true">›</span></button>
      </div>
      <ul>{group.preview.map((id) => events.get(id)).filter((event): event is FestivalEvent => !!event).map((event) => <AreaRow key={event.id} event={event} onShowOnMap={onShowOnMap} />)}</ul>
    </div>)}
    <p className="area-summary__all">{t("전체 목록")}</p>
  </section>;
}

function AreaRow({ event, onShowOnMap }: { event: FestivalEvent; onShowOnMap?: (event: FestivalEvent) => void }) {
  const { t } = useTranslations();
  const link = useRef<HTMLAnchorElement>(null);
  const [open, setOpen] = useState(false);
  return <li>
    <Link ref={link} prefetch={false} href={eventPath(event)} className="area-row" onClick={(click) => {
      if (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
      click.preventDefault();
      setOpen(true);
    }}>
      <span className="area-row__thumb">{event.poster && <img src={posterSrc(event.poster, "thumb")} {...fallBackToOriginal(event.poster)} alt="" width={36} height={48} loading="lazy" />}</span>
      <span className="area-row__text">
        <strong lang={event.sourceName === "paris_qfap" ? "fr" : undefined}>{event.title}</strong>
        <span>{t(eventDate(event))}</span>
      </span>
    </Link>
    {open && <EventPosterDialog event={event} opener={link} onDismiss={() => setOpen(false)} onShowOnMap={onShowOnMap && ((target) => { setOpen(false); onShowOnMap(target); })} />}
  </li>;
}
