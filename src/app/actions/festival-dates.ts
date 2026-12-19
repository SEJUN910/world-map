"use server";
// Visitors setting a major festival's dates (202612190003_festival_date_edits.sql). The database
// checks the member, the festival, the dates and the limits; this action only shapes the answer.
import { revalidatePath } from "next/cache";
import { COUNTRY_PATHS } from "@/lib/countries";
import { createClient } from "@/lib/supabase/server";
import { isEventId } from "@/lib/events";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
// Database hints → messages (translation keys).
const MESSAGES: Record<string, string> = {
  member_required: "Google로 로그인하면 날짜를 고칠 수 있어요.",
  not_found: "날짜를 고칠 수 있는 축제가 아니에요.",
  bad_dates: "날짜를 확인해주세요. 종료일은 시작일과 같거나 뒤여야 하고, 기간은 석 달까지예요.",
  bad_source: "근거 링크는 http:// 또는 https://로 시작해야 해요.",
  rate_limited: "오늘은 날짜를 너무 많이 고쳤어요. 내일 다시 해주세요.",
};

export async function editFestivalDatesAction(eventId: string, start: string, end: string, source: string): Promise<{ ok: true } | { error: string }> {
  if (!isEventId(eventId) || !DAY.test(start) || !DAY.test(end)) return { error: "잘못된 요청입니다." };
  if (end < start) return { error: MESSAGES.bad_dates };
  const link = source.trim();
  if (link && (link.length > 500 || !/^https?:\/\/\S+$/.test(link))) return { error: MESSAGES.bad_source };
  const client = await createClient();
  const { error } = await client.rpc("edit_festival_dates", { p_event: eventId, p_start: start, p_end: end, p_source: link || null });
  if (error) {
    if (!MESSAGES[error.hint || ""]) console.error("[festival-dates] edit failed", error.code);
    return { error: MESSAGES[error.hint || ""] || "날짜를 저장하지 못했어요. 잠시 후 다시 시도해주세요." };
  }
  revalidatePath("/");
  for (const path of COUNTRY_PATHS) revalidatePath(path);
  revalidatePath("/events/[id]/[slug]", "page");
  revalidatePath("/admin");
  return { ok: true };
}
