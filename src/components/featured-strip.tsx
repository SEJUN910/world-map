"use client";
import { useId, useRef, useState } from "react";
import Link from "next/link";
import { eventDate, eventPath, type FestivalEvent } from "@/lib/events";
import { fallBackToOriginal, posterSrc } from "@/lib/poster-image";
import { pickReasons, type NowPick } from "@/lib/weather";
import type { EventVia } from "@/lib/analytics-client";
import { useTranslations } from "./language-provider";
import { EventPosterDialog } from "./event-poster-dialog";

type Badge = { key: string; values?: Record<string, string | number> };

// Horizontal strip of picks above the list. Chosen by date, weather and use —
// nothing here is paid placement. Opening a card records where it came from (via).
export function PicksStrip({ title, items, via, onShowOnMap }: {
  title: string; items: { event: FestivalEvent; badges?: Badge[] }[]; via?: EventVia; onShowOnMap?: (event: FestivalEvent) => void;
}) {
  const { t } = useTranslations();
  const [open, setOpen] = useState<FestivalEvent | null>(null);
  const opener = useRef<HTMLAnchorElement | null>(null);
  const heading = useId();
  if (items.length < 3) return null;
  return <section className="featured-strip" aria-labelledby={heading}>
    <h2 id={heading}>{t(title)}</h2>
    <ul>
      {items.map(({ event, badges }) => <li key={event.id}>
        <Link prefetch={false} href={eventPath(event)} onClick={(click) => {
          if (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
          click.preventDefault();
          opener.current = click.currentTarget;
          setOpen(event);
        }}>
          <img src={posterSrc(event.poster, "thumb")} {...fallBackToOriginal(event.poster)} alt="" width={132} height={84} loading="lazy" />
          {!!badges?.length && <span className="featured-strip__badges">{badges.map((badge) => <em key={badge.key}>{t(badge.key, badge.values)}</em>)}</span>}
          <strong lang={event.sourceName === "paris_qfap" ? "fr" : undefined}>{event.title}</strong>
          <span>{t(eventDate(event))}</span>
        </Link>
      </li>)}
    </ul>
    {open && <EventPosterDialog event={open} via={via} opener={opener} onDismiss={() => setOpen(null)}
      onShowOnMap={onShowOnMap && ((target) => { setOpen(null); onShowOnMap(target); })} />}
  </section>;
}

/** This weekend's events with a poster (the fallback when there are too few "now" picks). */
export function FeaturedStrip({ events, onShowOnMap }: { events: FestivalEvent[]; onShowOnMap?: (event: FestivalEvent) => void }) {
  return <PicksStrip title="이번 주말 가볼 만한 행사" items={events.map((event) => ({ event }))} onShowOnMap={onShowOnMap} />;
}

/** "Good to go now" (with weather reasons) and "popular now"; falls back to the weekend strip. */
export function NowStrips({ nowPicks, popular, featured, onShowOnMap }: {
  nowPicks: { event: FestivalEvent; pick: NowPick }[]; popular: FestivalEvent[]; featured: FestivalEvent[]; onShowOnMap?: (event: FestivalEvent) => void;
}) {
  return <>
    {nowPicks.length >= 3
      ? <PicksStrip title="지금 가기 좋은" via="now" items={nowPicks.map(({ event, pick }) => ({ event, badges: pickReasons(pick) }))} onShowOnMap={onShowOnMap} />
      : <FeaturedStrip events={featured} onShowOnMap={onShowOnMap} />}
    <PicksStrip title="지금 인기" via="popular" items={popular.map((event) => ({ event }))} onShowOnMap={onShowOnMap} />
  </>;
}
