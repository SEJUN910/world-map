"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { eventDate, eventPath, type FestivalEvent } from "@/lib/events";
import { fallBackToOriginal, posterSrc } from "@/lib/poster-image";
import { pickReasons, type NowPick } from "@/lib/weather";
import type { EventVia } from "@/lib/analytics-client";
import type { HotEvent, RecentComment } from "@/lib/event-repository";
import { useTranslations } from "./language-provider";
import { EventPosterDialog } from "./event-poster-dialog";

type Badge = { key: string; values?: Record<string, string | number> };

// Horizontal strip of picks above the list. Chosen by date, weather and use —
// nothing here is paid placement. Opening a card records where it came from (via).
export function PicksStrip({ title, items, via, onShowOnMap }: {
  title: string; items: { event: FestivalEvent; badges?: Badge[] }[]; via?: EventVia; onShowOnMap?: (event: FestivalEvent) => void;
}) {
  const { t, locale } = useTranslations();
  const [open, setOpen] = useState<FestivalEvent | null>(null);
  const opener = useRef<HTMLAnchorElement | null>(null);
  const heading = useId();
  const list = useRef<HTMLUListElement | null>(null);
  // ‹ › for a mouse without sideways scrolling; hidden on touch screens (CSS) and at either end.
  const [ends, setEnds] = useState({ start: true, end: true });
  const measure = useCallback(() => {
    const ul = list.current;
    if (ul) setEnds({ start: ul.scrollLeft <= 2, end: ul.scrollLeft + ul.clientWidth >= ul.scrollWidth - 2 });
  }, []);
  useEffect(() => {
    const ul = list.current;
    if (!ul) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(ul);
    return () => observer.disconnect();
  }, [measure, items.length]);
  const page = (direction: 1 | -1) => {
    const ul = list.current;
    if (!ul) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ul.scrollBy({ left: direction * Math.max(142, ul.clientWidth - 142), behavior: still ? "auto" : "smooth" });
  };
  if (items.length < 3) return null;
  return <section className="featured-strip" aria-labelledby={heading}>
    <h2 id={heading}>{t(title)}</h2>
    <div className="featured-strip__track">
    {!ends.start && <button type="button" className="featured-strip__nav is-prev" aria-label={t("이전 행사")} onClick={() => page(-1)}><span aria-hidden="true">‹</span></button>}
    {!ends.end && <button type="button" className="featured-strip__nav is-next" aria-label={t("다음 행사")} onClick={() => page(1)}><span aria-hidden="true">›</span></button>}
    <ul ref={list} onScroll={measure}>
      {items.map(({ event, badges }) => <li key={event.id}>
        <Link prefetch={false} href={eventPath(event, locale)} onClick={(click) => {
          if (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
          click.preventDefault();
          opener.current = click.currentTarget;
          setOpen(event);
        }}>
          {event.poster
            ? <img src={posterSrc(event.poster, "thumb")} {...fallBackToOriginal(event.poster)} alt="" width={132} height={84} loading="lazy" />
            : <span className="featured-strip__blank" aria-hidden="true">★</span>}
          {!!badges?.length && <span className="featured-strip__badges">{badges.map((badge) => <em key={badge.key}>{t(badge.key, badge.values)}</em>)}</span>}
          <strong lang={event.sourceName === "paris_qfap" || (event.majorFestival && event.countryCode === "fr") ? "fr" : undefined}>{event.title}</strong>
          <span>{t(eventDate(event))}</span>
        </Link>
      </li>)}
    </ul>
    </div>
    {open && <EventPosterDialog event={open} via={via} opener={opener} onDismiss={() => setOpen(null)}
      onShowOnMap={onShowOnMap && ((target) => { setOpen(null); onShowOnMap(target); })} />}
  </section>;
}

/** This weekend's events with a poster (the fallback when there are too few "now" picks). */
export function FeaturedStrip({ events, onShowOnMap }: { events: FestivalEvent[]; onShowOnMap?: (event: FestivalEvent) => void }) {
  return <PicksStrip title="이번 주말 가볼 만한 행사" items={events.map((event) => ({ event }))} onShowOnMap={onShowOnMap} />;
}

/** "Good to go now" (with weather reasons; falls back to the weekend strip), "실시간 HOT" and the newest comments. */
export function NowStrips({ nowPicks, hot, recentComments, featured, majors = [], onShowOnMap }: {
  nowPicks: { event: FestivalEvent; pick: NowPick }[]; hot: HotEvent[]; recentComments: RecentComment[]; featured: FestivalEvent[]; majors?: FestivalEvent[]; onShowOnMap?: (event: FestivalEvent) => void;
}) {
  return <>
    <PicksStrip title="대표 축제" items={majors.map((event) => ({ event, badges: event.dateApproximate ? [{ key: "날짜 발표 전" }] : undefined }))} onShowOnMap={onShowOnMap} />
    {nowPicks.length >= 3
      ? <PicksStrip title="지금 가기 좋은" via="now" items={nowPicks.map(({ event, pick }) => ({ event, badges: pickReasons(pick) }))} onShowOnMap={onShowOnMap} />
      : <FeaturedStrip events={featured} onShowOnMap={onShowOnMap} />}
    <HotList items={hot} onShowOnMap={onShowOnMap} />
    <RecentCommentsList items={recentComments} onShowOnMap={onShowOnMap} />
  </>;
}

/** Opens an event's detail in place (the row stays the focus target when it closes). */
function useOpenEvent(onShowOnMap?: (event: FestivalEvent) => void, via?: EventVia) {
  const [open, setOpen] = useState<FestivalEvent | null>(null);
  const opener = useRef<HTMLAnchorElement | null>(null);
  const onClick = (event: FestivalEvent) => (click: React.MouseEvent<HTMLAnchorElement>) => {
    if (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
    click.preventDefault();
    opener.current = click.currentTarget;
    setOpen(event);
  };
  const dialog = open && <EventPosterDialog event={open} via={via} opener={opener} onDismiss={() => setOpen(null)}
    onShowOnMap={onShowOnMap && ((target) => { setOpen(null); onShowOnMap(target); })} />;
  return { onClick, dialog };
}

/** "실시간 HOT": ranked by the last 72 hours (the database returns nothing below 3 events). */
function HotList({ items, onShowOnMap }: { items: HotEvent[]; onShowOnMap?: (event: FestivalEvent) => void }) {
  const { t, locale } = useTranslations();
  const heading = useId();
  const [all, setAll] = useState(false);
  const { onClick, dialog } = useOpenEvent(onShowOnMap, "popular");
  if (items.length < 3) return null;
  return <section className="hot-list" aria-labelledby={heading}>
    <div className="hot-list__head">
      <h2 id={heading}><span aria-hidden="true">🔥</span>{t("실시간 HOT")}</h2>
      {items.length > 5 && <button type="button" aria-expanded={all} onClick={() => setAll((value) => !value)}>{t(all ? "접기" : "더 보기")}</button>}
    </div>
    <ol>
      {(all ? items : items.slice(0, 5)).map(({ event, views }, index) => <li key={event.id}>
        <Link prefetch={false} href={eventPath(event, locale)} onClick={onClick(event)}>
          <span className={`hot-list__rank${index < 3 ? " is-top" : ""}`}>{index + 1}</span>
          <span className="hot-list__thumb">{event.poster && <img src={posterSrc(event.poster, "thumb")} {...fallBackToOriginal(event.poster)} alt="" width={36} height={48} loading="lazy" />}</span>
          <span className="hot-list__text">
            <strong lang={event.sourceName === "paris_qfap" ? "fr" : undefined}>{event.title}</strong>
            <span>
              {!!event.hearts && <em className="is-heart">♥ {event.hearts}</em>}
              {!!event.comments && <em>💬 {event.comments}</em>}
              {views > 0 && <em>{t("조회 {count}", { count: views })}</em>}
            </span>
          </span>
        </Link>
      </li>)}
    </ol>
    {dialog}
  </section>;
}

function timeAgo(at: string, now: number) {
  const minutes = Math.max(0, Math.round((now - Date.parse(at)) / 60000));
  if (minutes < 1) return { key: "방금 전" };
  if (minutes < 60) return { key: "{count}분 전", values: { count: minutes } };
  if (minutes < 60 * 24) return { key: "{count}시간 전", values: { count: Math.floor(minutes / 60) } };
  return { key: "{count}일 전", values: { count: Math.floor(minutes / 1440) } };
}

/** "최근 댓글": the country's newest visible comments; a row opens its event. */
function RecentCommentsList({ items, onShowOnMap }: { items: RecentComment[]; onShowOnMap?: (event: FestivalEvent) => void }) {
  const { t, locale } = useTranslations();
  const heading = useId();
  const { onClick, dialog } = useOpenEvent(onShowOnMap);
  if (!items.length) return null;
  const now = Date.now();
  return <section className="recent-comments" aria-labelledby={heading}>
    <h2 id={heading}><span aria-hidden="true">💬</span>{t("최근 댓글")}</h2>
    <ul>
      {items.map((comment) => { const ago = timeAgo(comment.at, now); return <li key={comment.id}>
        <Link prefetch={false} href={eventPath(comment.event, locale)} onClick={onClick(comment.event)}>
          <span className="recent-comments__meta"><strong>{comment.name}</strong> · <time dateTime={comment.at} suppressHydrationWarning>{t(ago.key, ago.values)}</time></span>
          <span className="recent-comments__body">{comment.body}</span>
          <span className="recent-comments__event" lang={comment.event.sourceName === "paris_qfap" ? "fr" : undefined}>{comment.event.title}</span>
        </Link>
      </li>; })}
    </ul>
    {dialog}
  </section>;
}
