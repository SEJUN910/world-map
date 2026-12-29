"use client";
// "포스터 넘겨보기" (.omc/plans/poster-swipe.md): one poster per screen, swiped up on a phone
// (CSS scroll snapping), arrow keys or buttons on a computer. The deck is the page's own
// conditions; the order comes from src/lib/swipe-order.ts.
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CATEGORY_COLORS, CATEGORY_LABELS } from "@/lib/event-categories";
import { eventDate, eventPath, todayInCountry, type FestivalEvent } from "@/lib/events";
import type { CountryCode } from "@/lib/countries";
import { orderDeck, type DeckItem } from "@/lib/swipe-order";
import { useTranslations } from "./language-provider";
import { EventPosterDialog } from "./event-poster-dialog";
import { HeartButton, useEventReactions } from "./event-reactions";
import { ShareEventButton } from "./saved-events";

const BATCH = 10;
const SEEN_KEY = "lukemap:swipe-seen";
const SEEN_DAYS = 7;

function readSeen(): Record<string, number> {
  try {
    const value = JSON.parse(localStorage.getItem(SEEN_KEY) || "{}");
    if (!value || typeof value !== "object") return {};
    const since = Date.now() - SEEN_DAYS * 86_400_000;
    return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === "number" && entry[1] > since));
  } catch { return {}; }
}
function markSeen(id: string) {
  try {
    const seen = readSeen();
    seen[id] = Date.now();
    // Newest 2,000 only.
    const kept = Object.entries(seen).sort((a, b) => b[1] - a[1]).slice(0, 2000);
    localStorage.setItem(SEEN_KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch { /* private mode: nothing remembered */ }
}
const still = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** ♥ for the card on screen only (it loads this visitor's heart when shown). */
function CardHeart({ event }: { event: FestivalEvent }) {
  return <HeartButton state={useEventReactions(event)} />;
}

export function PosterSwipe({ country, query, place, byRegion, onClose }: {
  country: CountryCode;
  /** The page's conditions as URL parameters (region, district, q, filters). */
  query: string;
  /** Shown in the header: "서울특별시 종로구", "대한민국". */
  place: string;
  /** Country deck: spread 시·도 too. */
  byRegion: boolean;
  onClose: () => void;
}) {
  const { t, locale } = useTranslations();
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [order, setOrder] = useState<string[]>([]);
  const [cards, setCards] = useState<FestivalEvent[]>([]);
  const [requested, setRequested] = useState(0);
  const [index, setIndex] = useState(0);
  const [moved, setMoved] = useState(false);
  const [detail, setDetail] = useState<FestivalEvent | null>(null);
  const [retry, setRetry] = useState(0);
  // Ids that came back without a poster (the counter leaves them out) and a failed batch.
  const [dropped, setDropped] = useState(0);
  const [batchFailed, setBatchFailed] = useState(false);
  const track = useRef<HTMLDivElement | null>(null);
  const root = useRef<HTMLDivElement | null>(null);
  const opener = useRef<HTMLAnchorElement | null>(null);
  const loading = useRef(false);
  // A batch from an earlier deck (reloaded meanwhile) is dropped.
  const generation = useRef(0);

  // The deck: candidates and HOT from the server, ordered here (seen posters last).
  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    fetch(`/api/swipe-deck?${query}${query ? "&" : ""}country=${country}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("deck");
        const body = await response.json() as { candidates: DeckItem[]; hot: string[] };
        const seen = new Set(Object.keys(readSeen()));
        generation.current += 1;
        loading.current = false;
        setOrder(orderDeck(body.candidates, { seed: `${todayInCountry(country)}|${query}`, hot: body.hot, seen, byRegion }));
        setCards([]); setRequested(0); setIndex(0); setDropped(0); setBatchFailed(false);
        setStatus("ready");
      })
      .catch((error) => { if (!controller.signal.aborted) { console.error(error); setStatus("error"); } });
    return () => controller.abort();
  }, [country, query, byRegion, retry]);

  // Posters in batches of ten, a few cards ahead of the one on screen.
  const loadMore = useCallback(async () => {
    if (loading.current || requested >= order.length) return;
    loading.current = true;
    const ids = order.slice(requested, requested + BATCH);
    const mine = generation.current;
    try {
      const response = await fetch(`/api/map-posters?ids=${ids.join(",")}`);
      if (!response.ok) throw new Error("posters");
      const events = new Map((await response.json() as FestivalEvent[]).map((event) => [event.id, event]));
      if (mine !== generation.current) return;
      const shown = ids.map((id) => events.get(id)).filter((event): event is FestivalEvent => !!event?.poster);
      setCards((current) => [...current, ...shown]);
      setDropped((value) => value + ids.length - shown.length);
      setRequested((value) => value + ids.length);
    } catch (error) {
      console.error(error);
      if (mine === generation.current) setBatchFailed(true);
    } finally { if (mine === generation.current) loading.current = false; }
  }, [order, requested]);
  useEffect(() => {
    if (status === "ready" && !batchFailed && requested < order.length && index >= cards.length - 4) void loadMore();
  }, [status, batchFailed, index, cards.length, requested, order.length, loadMore]);

  const current = cards[index];
  useEffect(() => { if (current) markSeen(current.id); }, [current]);

  // The page behind stays still while the deck is open.
  useEffect(() => {
    const page = document.documentElement;
    const before = page.style.overflow;
    page.style.overflow = "hidden";
    // A modal: the rest of the page is out of reach for Tab and screen readers meanwhile.
    const others = [...document.body.children].filter((element): element is HTMLElement => element instanceof HTMLElement && element !== root.current && !element.inert);
    for (const element of others) element.inert = true;
    root.current?.focus({ preventScroll: true });
    return () => { page.style.overflow = before; for (const element of others) element.inert = false; };
  }, []);

  const go = useCallback((next: number) => {
    const el = track.current;
    if (!el) return;
    const target = Math.max(0, Math.min(next, el.children.length - 1));
    el.scrollTo({ top: target * el.clientHeight, behavior: still() ? "auto" : "smooth" });
  }, []);
  // Mouse wheel / trackpad: one poster per notch or gesture. With mandatory snapping Chrome pulls a
  // single notch (~100px) back to the same poster, so the wheel is handled here, over the whole
  // deck (buttons and header too) but not inside the detail dialog. Pinch zoom (ctrl + wheel) is
  // left alone. Every other wheel is cancelled from its first event (Chrome only lets the first
  // one be cancelled for the rest of a gesture). A trackpad's fading tail — small or shrinking
  // deltas — keeps the lock, so one flick is one step; equal mouse notches step each time.
  const indexRef = useRef(index);
  indexRef.current = index;
  const ready = status === "ready" && order.length > 0;
  useEffect(() => {
    const deck = root.current;
    if (!ready || !deck) return;
    let sum = 0, lockedUntil = 0, last = 0, previous = 0;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || (event.target as Element | null)?.closest?.("dialog")) return;
      event.preventDefault();
      if (Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
      const el = track.current;
      if (!el) return;
      const delta = event.deltaY * (event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? el.clientHeight : 1);
      const size = Math.abs(delta), now = performance.now();
      const gap = now - last;
      last = now;
      if (now < lockedUntil) {
        if (size < 40 || size < previous) lockedUntil = Math.max(lockedUntil, now + 150);
        previous = size; sum = 0;
        return;
      }
      if (gap > 200) sum = 0;
      previous = size;
      sum += delta;
      if (Math.abs(sum) < 30) return;
      go(indexRef.current + Math.sign(sum));
      sum = 0; lockedUntil = now + 450;
    };
    deck.addEventListener("wheel", onWheel, { passive: false });
    return () => deck.removeEventListener("wheel", onWheel);
  }, [ready, go]);

  // Mouse drag (touch scrolls natively): the deck follows the pointer, and on release a pull of
  // 60px or more goes one poster that way, less snaps back. A drag is not a click on the poster.
  useEffect(() => {
    const el = track.current;
    if (!ready || !el) return;
    let drag: { y: number; top: number; moved: boolean } | null = null;
    let swallowClick = false;
    const onDown = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      if ((event.target as Element | null)?.closest("input, textarea, select, dialog, .poster-swipe__actions")) return;
      drag = { y: event.clientY, top: el.scrollTop, moved: false };
    };
    const onMove = (event: PointerEvent) => {
      if (!drag) return;
      const dy = event.clientY - drag.y;
      if (!drag.moved) {
        if (Math.abs(dy) < 6) return;
        drag.moved = true;
        el.setPointerCapture(event.pointerId);
        el.classList.add("is-dragging");
      }
      event.preventDefault();
      el.scrollTop = drag.top - dy;
    };
    const onUp = (event: PointerEvent) => {
      const done = drag;
      drag = null;
      if (!done?.moved) return;
      if (el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
      swallowClick = true;
      setTimeout(() => { swallowClick = false; }, 0);
      const dy = event.type === "pointercancel" ? 0 : event.clientY - done.y;
      const start = Math.round(done.top / el.clientHeight);
      go(Math.abs(dy) >= 60 ? start - Math.sign(dy) : start);
      // Snapping comes back once the deck has settled (it would jump to the nearest poster mid-way).
      const settle = () => { if (!drag?.moved) el.classList.remove("is-dragging"); };
      el.addEventListener("scrollend", settle, { once: true });
      setTimeout(settle, 900);
    };
    const onClick = (event: MouseEvent) => { if (swallowClick) { swallowClick = false; event.preventDefault(); event.stopPropagation(); } };
    const noNativeDrag = (event: DragEvent) => event.preventDefault();
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("click", onClick, true);
    el.addEventListener("dragstart", noNativeDrag);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("click", onClick, true);
      el.removeEventListener("dragstart", noNativeDrag);
    };
  }, [ready, go]);
  const onScroll = () => {
    const el = track.current;
    if (!el || !el.clientHeight) return;
    const at = Math.round(el.scrollTop / el.clientHeight);
    if (at !== index) { setIndex(at); setMoved(true); }
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (detail || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
      const step = event.key === "ArrowDown" || event.key === "ArrowRight" || event.key === "PageDown" ? 1
        : event.key === "ArrowUp" || event.key === "ArrowLeft" || event.key === "PageUp" ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      go(index + step);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detail, go, index, onClose]);

  const done = status === "ready" && requested >= order.length;
  const total = order.length - dropped;
  // On body, above the phone sheet and any stacking context of the page.
  return createPortal(<div ref={root} className="poster-swipe" role="dialog" aria-modal="true" aria-label={t("포스터 넘겨보기")} tabIndex={-1}>
    <header className="poster-swipe__head">
      <p><strong>{t("포스터 넘겨보기")}</strong><span>{place}</span></p>
      {status === "ready" && !!cards.length && index < cards.length && <span className="poster-swipe__count" aria-live="polite">{index + 1} / {total}</span>}
      <button type="button" className="poster-swipe__close" aria-label={t("닫기")} onClick={onClose}><span aria-hidden="true">×</span></button>
    </header>
    {status === "loading" && <p className="poster-swipe__notice" role="status">{t("불러오는 중…")}</p>}
    {status === "error" && <div className="poster-swipe__notice" role="alert"><p>{t("행사를 불러오지 못했어요.")}</p><button type="button" onClick={() => setRetry((value) => value + 1)}>{t("다시 시도")}</button></div>}
    {status === "ready" && !order.length && <div className="poster-swipe__notice"><p>{t("넘겨볼 포스터가 없어요.")}</p><button type="button" onClick={onClose}>{t("조건 바꾸기")}</button></div>}
    {status === "ready" && !!order.length && <>
      <div ref={track} className="poster-swipe__track" tabIndex={-1} onScroll={onScroll} aria-label={t("포스터 넘겨보기")}>
        {cards.map((event, i) => {
          const near = Math.abs(i - index) <= 2;
          const where = [event.district ? `${event.region} ${event.district}` : event.region, event.venue].filter(Boolean).join(" · ");
          return <section key={event.id} className="poster-swipe__card" aria-roledescription={t("포스터")} aria-label={`${i + 1} / ${total}: ${event.title}`} aria-hidden={i !== index || undefined}>
            {near && <img className="poster-swipe__backdrop" src={event.poster} alt="" aria-hidden="true" />}
            <div className="poster-swipe__poster">
              {/* A tap on the poster opens the detail, like "자세히 보기". */}
              {near ? <img src={event.poster} alt={`${event.title} ${t("포스터")}`} onClick={(click) => click.currentTarget.closest("section")?.querySelector<HTMLAnchorElement>(".poster-swipe__more")?.click()} /> : <span className="poster-swipe__placeholder" />}
            </div>
            <div className="poster-swipe__info">
              {event.category && <span className="poster-swipe__category"><span className="category-dot" style={{ background: CATEGORY_COLORS[event.category] }} aria-hidden="true" />{t(CATEGORY_LABELS[event.category])}</span>}
              <h2 lang={event.sourceName === "paris_qfap" ? "fr" : undefined}>{event.title}</h2>
              <p>{t(eventDate(event))}</p>
              {where && <p>{where}</p>}
            </div>
            <div className="poster-swipe__actions">
              {i === index ? <CardHeart event={event} /> : <span className="heart-toggle" aria-hidden="true">♥ <span>{(event.hearts ?? 0).toLocaleString(locale)}</span></span>}
              {i === index && <ShareEventButton event={event} />}
              <Link prefetch={false} className="poster-swipe__more" href={eventPath(event, locale)} tabIndex={i === index ? undefined : -1} onClick={(click) => {
                if (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
                click.preventDefault();
                opener.current = click.currentTarget;
                setDetail(event);
              }}>{t("자세히 보기")}</Link>
            </div>
            {i === 0 && !moved && <p className="poster-swipe__hint" aria-hidden="true"><span>⌃</span>{t("위로 밀면 다음 포스터")}</p>}
          </section>;
        })}
        {done && <section className="poster-swipe__card poster-swipe__end">
          <p>{t("다 봤어요")}</p>
          <div>
            <button type="button" onClick={() => go(0)}>{t("처음부터")}</button>
            <button type="button" onClick={onClose}>{t("조건 바꾸기")}</button>
          </div>
        </section>}
      </div>
      {/* Loading / failed batch: over the deck, not a card in it (a snapped card would be followed
          to the end by the browser as new cards arrive above it). */}
      {!done && (batchFailed || index >= cards.length - 1) && <div className={`poster-swipe__status${cards.length ? "" : " is-center"}`} role={batchFailed ? "alert" : "status"}>
        {batchFailed ? <><span>{t("포스터를 불러오지 못했어요.")}</span><button type="button" onClick={() => setBatchFailed(false)}>{t("다시 시도")}</button></> : <span>{t("불러오는 중…")}</span>}
      </div>}
      <div className="poster-swipe__nav">
        <button type="button" aria-label={t("이전 포스터")} disabled={index === 0} onClick={() => go(index - 1)}><span aria-hidden="true">↑</span></button>
        <button type="button" aria-label={t("다음 포스터")} disabled={done && index >= cards.length} onClick={() => go(index + 1)}><span aria-hidden="true">↓</span></button>
      </div>
    </>}
    {detail && <EventPosterDialog event={detail} via="swipe" opener={opener} onDismiss={() => { setDetail(null); track.current?.focus({ preventScroll: true }); }} />}
  </div>, document.body);
}
