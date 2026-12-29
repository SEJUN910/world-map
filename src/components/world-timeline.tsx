"use client";

import Link from "next/link";
import type { HistoryEvent } from "@/lib/church-history-meta";
import { HistoryPhoto } from "./church-history-view";

type PublicLink = { name: string; href: string };
type TimelineRow = Pick<HistoryEvent, "year" | "title" | "text" | "image"> & {
  heading: string | null;
  country: PublicLink;
  story: PublicLink | null;
  tags: PublicLink[];
};

// Server-render the links and text on first load. Pass just the visible data
// through the React server payload instead of serializing every list element.
export function TimelineRows({ rows }: { rows: TimelineRow[] }) {
  return <ol className="church-world__list">
    {rows.map(row => (
      <li key={`${row.country.href}-${row.year}-${row.title}`} className={row.heading ? "church-world__item church-world__item--first" : "church-world__item"}>
        {row.heading && <h2 className="church-world__century">{row.heading}</h2>}
        <div className="church-world__head">
          <span className="church-timeline__year">{row.year}</span>
          <a className="church-world__country" href={row.country.href}>{row.country.name} ↗</a>
        </div>
        <strong><a className="church-world__event" href={row.story?.href ?? row.country.href}>{row.title}</a></strong> <span>{row.text}</span>
        {row.story && <a className="story-more" href={row.story.href}>{row.story.name} →</a>}
        <span className="church-timeline__tags">{row.tags.map(tag =>
          <Link prefetch={false} key={tag.href} href={tag.href}>#{tag.name}</Link>
        )}</span>
        {row.image && <HistoryPhoto image={row.image} />}
      </li>
    ))}
  </ol>;
}

export function TimelineCountries({ links }: { links: PublicLink[] }) {
  return <ul>{links.map(link =>
    <li key={link.href}><Link prefetch={false} href={link.href}>{link.name}</Link></li>
  )}</ul>;
}
