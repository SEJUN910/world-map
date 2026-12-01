"use server";
// Hearts and comments on events (.omc/plans/hearts-comments.md). The database enforces the
// rules (RLS, post_comment limits, masked names); these actions only shape the answers.
import { createClient } from "@/lib/supabase/server";
import { isEventId } from "@/lib/events";

export type EventComment = { id: string; name: string; body: string; at: string; mine: boolean };
export type Reactions = { hearts: number; hearted: boolean; comments: number; list: EventComment[]; more: boolean; member: boolean };

const PAGE = 20;
// Database hints (202612010001_hearts_comments.sql) → messages (translation keys).
const MESSAGES: Record<string, string> = {
  member_required: "Google로 로그인하면 댓글을 쓸 수 있어요.",
  not_found: "공개 중인 행사가 아니에요.",
  empty: "댓글 내용을 입력해주세요.",
  too_long: "댓글은 500자까지 쓸 수 있어요.",
  rate_limited: "잠시 후 다시 시도해주세요. 댓글을 너무 자주 쓰고 있어요.",
};
const failure = (hint: string | undefined, fallback: string) => MESSAGES[hint || ""] || fallback;
const toComment = (row: { id: string; author_name: string; body: string; created_at: string; mine: boolean }): EventComment => ({ id: row.id, name: row.author_name, body: row.body, at: row.created_at, mine: row.mine });

/** Counts, whether this browser/account hearted it, and the newest comments. */
export async function loadReactionsAction(eventId: string): Promise<Reactions | { error: string }> {
  if (!isEventId(eventId)) return { error: "잘못된 요청입니다." };
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  const [counts, mine, comments] = await Promise.all([
    client.from("event_reaction_counts").select("hearts,comments").eq("event_id", eventId).maybeSingle(),
    user ? client.from("event_hearts").select("event_id").eq("event_id", eventId).eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null, error: null }),
    client.rpc("list_comments", { p_event: eventId, p_limit: PAGE + 1 }),
  ]);
  if (counts.error || comments.error) return { error: "반응을 불러오지 못했어요." };
  const rows = comments.data || [];
  return {
    hearts: counts.data?.hearts ?? 0, comments: counts.data?.comments ?? 0, hearted: !!mine.data,
    list: rows.slice(0, PAGE).map(toComment), more: rows.length > PAGE, member: !!user && !user.is_anonymous,
  };
}

export async function moreCommentsAction(eventId: string, before: string): Promise<{ list: EventComment[]; more: boolean } | { error: string }> {
  if (!isEventId(eventId) || Number.isNaN(Date.parse(before))) return { error: "잘못된 요청입니다." };
  const client = await createClient();
  const { data, error } = await client.rpc("list_comments", { p_event: eventId, p_before: before, p_limit: PAGE + 1 });
  if (error) return { error: "댓글을 불러오지 못했어요." };
  return { list: (data || []).slice(0, PAGE).map(toComment), more: (data || []).length > PAGE };
}

/**
 * Adds or removes this session's heart. Guests call ensureVisitorSession() in the browser
 * first (an anonymous session), so every browser counts once.
 */
export async function toggleHeartAction(eventId: string, heart: boolean): Promise<{ hearts: number; hearted: boolean } | { error: string }> {
  if (!isEventId(eventId) || typeof heart !== "boolean") return { error: "잘못된 요청입니다." };
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return { error: "잠시 후 다시 시도해주세요." };
  const { error } = heart
    ? await client.from("event_hearts").upsert({ event_id: eventId, user_id: user.id }, { onConflict: "event_id,user_id", ignoreDuplicates: true })
    : await client.from("event_hearts").delete().eq("event_id", eventId).eq("user_id", user.id);
  if (error) return { error: error.hint === "rate_limited" ? "잠시 후 다시 시도해주세요." : "하트를 남기지 못했어요." };
  const { data } = await client.from("event_reaction_counts").select("hearts").eq("event_id", eventId).maybeSingle();
  return { hearts: data?.hearts ?? 0, hearted: heart };
}

export async function postCommentAction(eventId: string, body: string): Promise<{ comment: EventComment } | { error: string }> {
  if (!isEventId(eventId) || typeof body !== "string" || body.length > 2000) return { error: "잘못된 요청입니다." };
  const client = await createClient();
  const { data: id, error } = await client.rpc("post_comment", { p_event: eventId, p_body: body });
  if (error || !id) return { error: failure(error?.hint, "댓글을 등록하지 못했어요.") };
  const { data } = await client.rpc("list_comments", { p_event: eventId, p_limit: 5 });
  const row = (data || []).find((item) => item.id === id);
  return row ? { comment: toComment(row) } : { error: "댓글을 등록하지 못했어요." };
}

export async function deleteCommentAction(id: string): Promise<{ error?: string }> {
  if (!isEventId(id)) return { error: "잘못된 요청입니다." };
  const client = await createClient();
  const { data, error } = await client.rpc("delete_comment", { p_id: id });
  return error || !data ? { error: "댓글을 지우지 못했어요." } : {};
}

export async function reportCommentAction(id: string): Promise<{ error?: string }> {
  if (!isEventId(id)) return { error: "잘못된 요청입니다." };
  const client = await createClient();
  const { error } = await client.rpc("report_comment", { p_id: id });
  return error ? { error: failure(error.hint, "신고하지 못했어요.") } : {};
}
