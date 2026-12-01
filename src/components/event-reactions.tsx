"use client";
// ♥ and comments in the event detail (.omc/plans/hearts-comments.md). Anyone can heart (a
// guest session is made on the first tap); Google members write comments; names are masked
// by the database.
import { useEffect, useRef, useState } from "react";
import { deleteCommentAction, loadReactionsAction, moreCommentsAction, postCommentAction, reportCommentAction, toggleHeartAction, type EventComment } from "@/app/actions/reactions";
import { safeAuthReturn } from "@/lib/auth";
import { eventPath, type FestivalEvent } from "@/lib/events";
import { ensureVisitorSession } from "@/lib/supabase/browser-visitor";
import { useAccount } from "./account-provider";
import { AccountDialog } from "./account-control";
import { useTranslations } from "./language-provider";

const MAX = 500;

export type ReactionState = ReturnType<typeof useEventReactions>;

/** Loads the counts, this visitor's heart and the newest comments when the detail opens. */
export function useEventReactions(event: FestivalEvent) {
  const [hearts, setHearts] = useState(event.hearts ?? 0);
  const [hearted, setHearted] = useState(false);
  const [comments, setComments] = useState(event.comments ?? 0);
  const [list, setList] = useState<EventComment[] | null>(null);
  const [more, setMore] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    loadReactionsAction(event.id).then((result) => {
      if (!live) return;
      if ("error" in result) { setFailed(true); setList([]); return; }
      setHearts(result.hearts); setHearted(result.hearted); setComments(result.comments); setList(result.list); setMore(result.more);
    }, () => { if (live) { setFailed(true); setList([]); } });
    return () => { live = false; };
  }, [event.id]);
  return { event, hearts, setHearts, hearted, setHearted, comments, setComments, list, setList, more, setMore, failed };
}

function HeartIcon({ filled }: { filled: boolean }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 20.2s-7.6-4.6-7.6-10.3A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.6 2.5c0 5.7-7.6 10.3-7.6 10.3Z" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>;
}

export function HeartButton({ state }: { state: ReactionState }) {
  const { t, locale } = useTranslations();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { event, hearts, hearted } = state;
  async function toggle() {
    if (busy) return;
    const next = !hearted;
    setBusy(true); setError("");
    // Optimistic; the answer brings the real count.
    state.setHearted(next); state.setHearts((value) => Math.max(0, value + (next ? 1 : -1)));
    try {
      await ensureVisitorSession();
      const result = await toggleHeartAction(event.id, next);
      if ("error" in result) throw new Error(result.error);
      state.setHearted(result.hearted); state.setHearts(result.hearts);
    } catch (problem) {
      state.setHearted(!next); state.setHearts((value) => Math.max(0, value + (next ? -1 : 1)));
      setError(problem instanceof Error && problem.message ? problem.message : "하트를 남기지 못했어요.");
    } finally { setBusy(false); }
  }
  const label = t(hearted ? "하트 취소" : "하트 누르기");
  return <>
    <button type="button" className={`heart-toggle${hearted ? " is-hearted" : ""}`} aria-pressed={hearted} aria-label={`${label} (${hearts})`} title={label} disabled={busy} onClick={toggle}>
      <HeartIcon filled={hearted} /><span>{hearts.toLocaleString(locale)}</span>
    </button>
    {error && <p className="reaction-error" role="alert">{t(error)}</p>}
  </>;
}

export function EventComments({ state }: { state: ReactionState }) {
  const { t, locale } = useTranslations();
  const { account } = useAccount();
  const member = !!account && !account.anonymous;
  const { event, list, comments, more } = state;
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [reported, setReported] = useState<Set<string>>(new Set());
  const [login, setLogin] = useState<string | null>(null);
  const loginButton = useRef<HTMLButtonElement>(null);
  const loadingMore = useRef(false);
  const askLogin = () => setLogin(safeAuthReturn(eventPath(event)));
  const when = (at: string) => new Intl.DateTimeFormat(locale, { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(at));

  async function submit(form: React.FormEvent) {
    form.preventDefault();
    if (busy || !text.trim()) return;
    setBusy(true); setNotice(null);
    const result = await postCommentAction(event.id, text).catch(() => ({ error: "댓글을 등록하지 못했어요." }));
    setBusy(false);
    if ("error" in result) { setNotice({ text: result.error, error: true }); return; }
    setText("");
    state.setList((items) => [result.comment, ...(items || [])]);
    state.setComments((value) => value + 1);
  }
  async function remove(comment: EventComment) {
    if (!window.confirm(t("댓글을 지울까요?"))) return;
    const result = await deleteCommentAction(comment.id).catch(() => ({ error: "댓글을 지우지 못했어요." }));
    if (result.error) { setNotice({ text: result.error, error: true }); return; }
    state.setList((items) => (items || []).filter((item) => item.id !== comment.id));
    state.setComments((value) => Math.max(0, value - 1));
  }
  async function report(comment: EventComment) {
    if (!member) { askLogin(); return; }
    const result = await reportCommentAction(comment.id).catch(() => ({ error: "신고하지 못했어요." }));
    if (result.error) { setNotice({ text: result.error, error: true }); return; }
    setReported((items) => new Set(items).add(comment.id));
  }
  async function loadMore() {
    const last = list?.[list.length - 1];
    if (!last || loadingMore.current) return;
    loadingMore.current = true;
    const result = await moreCommentsAction(event.id, last.at).catch(() => ({ error: "댓글을 불러오지 못했어요." }));
    loadingMore.current = false;
    if ("error" in result) { setNotice({ text: result.error, error: true }); return; }
    state.setList((items) => { const seen = new Set((items || []).map((item) => item.id)); return [...(items || []), ...result.list.filter((item) => !seen.has(item.id))]; });
    state.setMore(result.more);
  }

  return <section className="event-comments" aria-labelledby={`comments-${event.id}`}>
    <h3 id={`comments-${event.id}`}>{t("댓글")} <span className="event-comments__count">{comments.toLocaleString(locale)}</span></h3>
    {member
      ? <form className="event-comments__form" onSubmit={submit}>
        <textarea aria-label={t("댓글 쓰기")} placeholder={t("이 행사에 대한 이야기를 남겨주세요")} maxLength={MAX} rows={2} value={text} onChange={(change) => setText(change.target.value)} />
        <div className="event-comments__submit"><span aria-live="polite">{text.length}/{MAX}</span><button type="submit" disabled={busy || !text.trim()}>{t("등록")}</button></div>
      </form>
      : <button ref={loginButton} type="button" className="event-comments__login" onClick={askLogin}>{t("Google로 로그인하고 댓글 쓰기")}</button>}
    {notice && <p className={`reaction-error${notice.error ? "" : " is-info"}`} role={notice.error ? "alert" : "status"}>{t(notice.text)}</p>}
    {list === null ? <p className="event-comments__empty" role="status">{t("불러오는 중…")}</p>
      : state.failed && !list.length ? <p className="event-comments__empty">{t("반응을 불러오지 못했어요.")}</p>
      : !list.length ? <p className="event-comments__empty">{t("첫 댓글을 남겨보세요.")}</p>
      : <ul className="event-comments__list">{list.map((comment) => <li key={comment.id}>
        <div className="event-comments__meta"><strong>{comment.name}</strong><time dateTime={comment.at}>{when(comment.at)}</time>
          {comment.mine ? <button type="button" onClick={() => remove(comment)}>{t("삭제")}</button>
            : reported.has(comment.id) ? <span>{t("신고했어요")}</span>
            : <button type="button" onClick={() => report(comment)}>{t("신고")}</button>}
        </div>
        <p>{comment.body}</p>
      </li>)}</ul>}
    {more && <button type="button" className="event-comments__more" onClick={loadMore}>{t("댓글 더 보기")}</button>}
    {login && <AccountDialog opener={loginButton} next={login} intro={t("Google로 로그인하면 댓글을 쓰고 신고할 수 있어요. 처음이면 자동으로 가입됩니다.")} onClose={() => setLogin(null)} />}
  </section>;
}
