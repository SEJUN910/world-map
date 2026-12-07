import type { Metadata } from "next";
import Link from "next/link";
import { CHURCH_HOME, CHURCH_PATHS, DENOMINATION_LABELS, isDenomination, type ChurchCountry } from "@/lib/churches";
import { countries } from "@/lib/countries";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { localizedPath } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";

// A member's church requests (LukeMap Church) and what became of them.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("교회 요청"), robots: { index: false, follow: false } };
}
export const dynamic = "force-dynamic";
const STATUS = { pending: "확인 중", approved: "지도에 반영됨", rejected: "반려됨" } as const;

export default async function MyChurchRequests() {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  const member = !!user && !user.is_anonymous;
  const { data, error } = member
    ? await client.from("church_requests").select("id,kind,country_code,name,denomination,address,status,reject_reason,created_at,latitude,longitude").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100)
    : { data: [], error: null };
  return <main id="main" className="shell drafts-page church-requests-page">
    <div className="section-heading"><h1>{t("교회 요청")}</h1></div>
    {!member ? <p className="sample-banner">{t("Google로 로그인하면 교회를 등록하거나 정보 수정을 요청할 수 있어요. 처음이면 자동으로 가입됩니다.")}</p>
      : error ? <p role="alert">{t("요청을 불러오지 못했어요.")}</p>
      : !data?.length ? <p className="sample-banner">{t("아직 보낸 요청이 없어요.")} <Link className="text-link" href={localizedPath(CHURCH_HOME, locale)}>{t("교회 지도 보기")}</Link></p>
      : <ul className="church-requests">
        {data.map((request) => {
          const status = STATUS[request.status as keyof typeof STATUS] ?? request.status;
          const path = CHURCH_PATHS[request.country_code as ChurchCountry];
          return <li key={request.id} className={`church-request is-${request.status}`}>
            <p className="church-request__head"><strong>{request.name}</strong> <span>{request.kind === "new" ? t("새 교회") : t("정보 수정")}</span></p>
            <p className="church-request__meta">{[t(countries[request.country_code as ChurchCountry]?.name ?? ""), isDenomination(request.denomination) ? t(DENOMINATION_LABELS[request.denomination]) : "", request.address].filter(Boolean).join(" · ")}</p>
            <p className="church-request__status"><b>{t(status)}</b>{request.status === "rejected" && request.reject_reason ? ` · ${request.reject_reason}` : ""} <span>{request.created_at.slice(0, 10)}</span></p>
            {request.status === "approved" && path && <Link className="text-link" href={localizedPath(path, locale, { at: `${request.latitude.toFixed(5)},${request.longitude.toFixed(5)}` })}>{t("지도에서 보기")}</Link>}
          </li>;
        })}
      </ul>}
  </main>;
}
