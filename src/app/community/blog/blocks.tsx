import Link from "next/link";
import { BLOG_COPY, imagePath, runsText, type Block, type CardKind, type Run } from "@/lib/blog";
import { churchCountryPath, countryName, type ChurchHistory } from "@/lib/church-history";
import { eventDate, eventPath, type FestivalEvent } from "@/lib/events";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/seo";
import type { ShopItem, ShopProduct } from "@/lib/shop";
import { ProductCard } from "../product-card";

// 룩픽 블로그 body: the site's blocks (src/lib/blog.ts) as magazine HTML, with the card lines as
// 룩픽 picks, festival cards and church-history cards. Cards that found nothing are left out.
export type CardData = {
  pick: Map<string, { item: ShopItem; product: ShopProduct | null }>;
  festival: Map<string, FestivalEvent>;
  history: Map<string, ChurchHistory>;
};
export const cardKey = (kind: CardKind, ref: string) => `${kind}:${ref}`;

function Text({ runs }: { runs: Run[] }) {
  return <>{runs.map((run, index) => {
    let node: React.ReactNode = run.t;
    if (run.c) node = <code>{node}</code>;
    if (run.b) node = <strong>{node}</strong>;
    if (run.i) node = <em>{node}</em>;
    if (run.s) node = <s>{node}</s>;
    if (run.u) node = <u>{node}</u>;
    if (run.href) node = run.href.startsWith("/") ? <Link href={run.href}>{node}</Link> : <a href={run.href} target="_blank" rel="noopener nofollow">{node}</a>;
    return <span key={index}>{node}</span>;
  })}</>;
}

function FestivalCard({ event, locale }: { event: FestivalEvent; locale: Locale }) {
  return <Link className="bl-card bl-card--festival" href={localizedPath(eventPath(event), locale)}>
    {event.poster
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={event.poster} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
      : <span className="bl-card__mark" aria-hidden="true">✦</span>}
    <span className="bl-card__text">
      <span className="cm-kicker">{BLOG_COPY.festival[locale]}</span>
      <strong>{event.title}</strong>
      <span>{[eventDate(event), event.region, event.venue].filter(Boolean).join(" · ")}</span>
      <span className="bl-card__go">{BLOG_COPY.openMap[locale]} →</span>
    </span>
  </Link>;
}

function HistoryCard({ history, locale }: { history: ChurchHistory; locale: Locale }) {
  const photo = history.events.find((event) => event.image)?.image ?? null;
  return <Link className="bl-card bl-card--history" href={localizedPath(churchCountryPath(history.country), locale)}>
    {photo
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={photo.src} alt={photo.alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
      : <span className="bl-card__mark" aria-hidden="true">✝</span>}
    <span className="bl-card__text">
      <span className="cm-kicker">{BLOG_COPY.history[locale]} · {countryName(history.country, locale)}</span>
      <strong>{history.title}</strong>
      <span>{history.summary}</span>
      <span className="bl-card__go">{BLOG_COPY.openHistory[locale]} →</span>
    </span>
  </Link>;
}

/** Consecutive pick cards share one grid, like the shop. */
function groupPicks(blocks: Block[]) {
  const out: (Block | { k: "picks"; refs: string[] })[] = [];
  for (const block of blocks) {
    const last = out[out.length - 1];
    if (block.k === "card" && block.kind === "pick") {
      if (last && last.k === "picks") last.refs.push(block.ref); else out.push({ k: "picks", refs: [block.ref] });
    } else out.push(block);
  }
  return out;
}

export function BlogBlocks({ blocks, cards, editedAt, locale }: { blocks: Block[]; cards: CardData; editedAt: string; locale: Locale }) {
  return <>{groupPicks(blocks).map((block, index) => {
    switch (block.k) {
      case "p": return <p key={index}><Text runs={block.rt} /></p>;
      case "h2": return <h2 key={index}><Text runs={block.rt} /></h2>;
      case "h3": return <h3 key={index}><Text runs={block.rt} /></h3>;
      case "h4": return <h4 key={index}><Text runs={block.rt} /></h4>;
      case "ul": case "ol": {
        const List = block.k;
        return <List key={index}>{block.items.map((item, i) => <li key={i}><Text runs={item.rt} />{item.children?.length ? <BlogBlocks blocks={item.children} cards={cards} editedAt={editedAt} locale={locale} /> : null}</li>)}</List>;
      }
      case "quote": return <blockquote key={index}><Text runs={block.rt} /></blockquote>;
      case "callout": return <aside key={index} className="bl-callout">{block.icon && <span aria-hidden="true">{block.icon}</span>}<p><Text runs={block.rt} /></p></aside>;
      case "toggle": return <details key={index} className="bl-toggle"><summary><Text runs={block.rt} /></summary><BlogBlocks blocks={block.children} cards={cards} editedAt={editedAt} locale={locale} /></details>;
      case "hr": return <hr key={index} />;
      case "img": return <figure key={index} className="bl-figure">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imagePath(block.key, editedAt)} alt={runsText(block.caption)} loading={index < 3 ? "eager" : "lazy"} decoding="async" />
        {block.caption.length > 0 && <figcaption><Text runs={block.caption} /></figcaption>}
      </figure>;
      case "link": return <p key={index} className="bl-link"><a href={block.url} target="_blank" rel="noopener nofollow">{block.caption.length ? runsText(block.caption) : new URL(block.url).host} ↗</a></p>;
      case "picks": {
        const picks = block.refs.map((ref) => cards.pick.get(ref)).filter((pick) => !!pick);
        return picks.length ? <div key={index} className={`cm-grid bl-picks${picks.length === 1 ? " is-single" : ""}`}>{picks.map((pick) => <ProductCard key={pick.item.id} item={pick.item} product={pick.product} locale={locale} />)}</div> : null;
      }
      case "card": {
        if (block.kind === "festival") { const event = cards.festival.get(block.ref); return event ? <FestivalCard key={index} event={event} locale={locale} /> : null; }
        if (block.kind === "history") { const history = cards.history.get(block.ref); return history ? <HistoryCard key={index} history={history} locale={locale} /> : null; }
        return null;
      }
    }
  })}</>;
}
