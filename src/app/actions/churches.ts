"use server";
// LukeMap Church requests (.omc/plans/christian-map.md). The database enforces the rules
// (members only, 5 a day, approval by an admin); this action validates and shapes answers.
import { createClient } from "@/lib/supabase/server";
import { churchRequestSchema, churchSpotFits, type ChurchRequestInput } from "@/lib/churches";
import { countries } from "@/lib/countries";

// Database hints (202612070001_churches.sql, 202612070002_church_request_fixes.sql) → messages (translation keys).
const MESSAGES: Record<string, string> = {
  member_required: "Google로 로그인하면 교회를 등록할 수 있어요.",
  rate_limited: "오늘은 요청을 더 보낼 수 없어요. 내일 다시 시도해주세요.",
  not_found: "지도에 있는 교회가 아니에요.",
  address_required: "주소를 검색해서 위치를 골라주세요.",
  outside: "고른 위치가 이 나라 밖이에요. 주소를 다시 검색해주세요.",
};

export async function submitChurchRequestAction(input: ChurchRequestInput): Promise<{ ok: true } | { error: string }> {
  const parsed = churchRequestSchema.safeParse(input);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return { error: field === "website" ? "웹사이트 주소는 https://로 시작해야 해요." : field === "address" || field === "latitude" ? MESSAGES.address_required : field === "name" ? "교회 이름을 입력해주세요." : "입력한 내용을 확인해주세요." };
  }
  const value = parsed.data;
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user || user.is_anonymous) return { error: MESSAGES.member_required };
  let original: { latitude: number; longitude: number; country_code: string } | null = null;
  if (value.kind === "edit" && value.churchId) {
    const { data } = await client.from("churches").select("latitude,longitude,country_code").eq("id", value.churchId).maybeSingle();
    if (!data || data.country_code !== value.country) return { error: MESSAGES.not_found };
    original = data;
  }
  if (!churchSpotFits(countries[value.country].bounds, value, original)) return { error: MESSAGES.outside };
  const { error } = await client.rpc("submit_church_request", {
    p_kind: value.kind, p_church: value.kind === "edit" ? value.churchId ?? null : null, p_country: value.country, p_name: value.name,
    p_denomination: value.denomination ?? null, p_latitude: value.latitude, p_longitude: value.longitude, p_address: value.address,
    p_region: value.region, p_website: value.website, p_phone: value.phone, p_service_times: value.serviceTimes, p_role: value.role, p_note: value.note,
  });
  if (error) {
    if (!error.hint || !MESSAGES[error.hint]) console.error("[church] request failed", error.code);
    return { error: MESSAGES[error.hint || ""] || "요청을 보내지 못했어요. 잠시 후 다시 시도해주세요." };
  }
  return { ok: true };
}
