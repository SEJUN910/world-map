import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { adminChurchRequestAction, adminChurchStatusAction, adminCommentStatusAction, adminDeleteEventAction, adminResolveReportAction } from "./actions";
import { CHURCH_PATHS, DENOMINATION_LABELS, isDenomination, ROLE_LABELS, type ChurchCountry } from "@/lib/churches";
import Link from "next/link";
import { countries, isCountryCode } from "@/lib/countries";
import { countryName } from "@/lib/requestable-countries";
import { analyticsRetentionDays } from "@/lib/analytics";
import { AnalyticsSection, statPeriod, type AnalyticsPages, type AnalyticsSummary } from "./analytics-section";
import { MajorFestivalsSection, type MajorFestivalRow } from "./major-festivals-section";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin", robots: { index: false, follow: false } };

const RESULTS: Record<string, { text: string; failed: boolean }> = {
  deleted: { text: "행사를 삭제했어요.", failed: false },
  resolved: { text: "신고를 처리 완료로 바꿨어요.", failed: false },
  "delete-failed": { text: "행사를 삭제하지 못했어요. 이미 처리됐거나 관리자 권한(app_metadata.role)이 없는지 확인해주세요.", failed: true },
  "resolve-failed": { text: "신고를 처리 완료로 바꾸지 못했어요. 이미 처리됐거나 관리자 권한(app_metadata.role)이 없는지 확인해주세요.", failed: true },
  forbidden: { text: "관리자 권한이 확인되지 않아 처리하지 못했어요. 다시 로그인해주세요.", failed: true },
  "comment-hidden": { text: "댓글을 숨겼어요.", failed: false },
  "comment-restored": { text: "댓글을 다시 보이게 했어요.", failed: false },
  "comment-failed": { text: "댓글 상태를 바꾸지 못했어요. 이미 지워졌거나 관리자 권한이 없는지 확인해주세요.", failed: true },
  "church-approved": { text: "교회 요청을 승인했어요. 지도에 곧 보여요.", failed: false },
  "church-rejected": { text: "교회 요청을 반려했어요.", failed: false },
  "church-hidden": { text: "교회를 지도에서 숨겼어요.", failed: false },
  "church-shown": { text: "교회를 다시 보이게 했어요.", failed: false },
  "church-failed": { text: "교회 요청을 처리하지 못했어요. 이미 처리됐는지 확인해주세요.", failed: true },
};

type ReportRow = { id: string; reason: string; created_at: string; status: string; events: { id: string; title: string; publication_status: string } | null };
type EventRow = { id: string; title: string; publication_status: string; created_at: string; country_code: string };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ result?: string | string[]; reqSort?: string | string[]; stats?: string | string[] }> }) {
  const client = await requireAdmin();
  if (!client) notFound();
  const { result: resultParam, reqSort, stats } = await searchParams;
  const sortRecent = reqSort === "30d";
  const period = statPeriod(stats);
  const statsQuery = period !== 30 ? `stats=${period}` : "";
  const result = typeof resultParam === "string" ? RESULTS[resultParam] : undefined;

  const [{ data: reports, error: reportsError }, { data: events, error: eventsError }, { data: requests, error: requestsError }] = await Promise.all([
    client.from("reports").select("id,reason,created_at,status,events(id,title,publication_status)")
      .eq("status", "open").order("created_at", { ascending: false }).limit(100),
    client.from("events").select("id,title,publication_status,created_at,country_code")
      .order("created_at", { ascending: false }).limit(50),
    client.rpc("country_request_summary"),
  ]);
  // LukeMap Church: every pending request (oldest first: the longest waiting), then the latest
  // 30 decisions; and whether each church is on the map now (an admin may have hidden it).
  const CHURCH_REQUEST_FIELDS = "id,kind,church_id,country_code,name,denomination,latitude,longitude,address,website,phone,service_times,role,note,status,reject_reason,created_at";
  const [pendingChurch, decidedChurch] = await Promise.all([
    client.from("church_requests").select(CHURCH_REQUEST_FIELDS, { count: "exact" }).eq("status", "pending").order("created_at").limit(300),
    client.from("church_requests").select(CHURCH_REQUEST_FIELDS).neq("status", "pending").order("created_at", { ascending: false }).limit(30),
  ]);
  const churchError = pendingChurch.error || decidedChurch.error;
  const churchRequests = [...(pendingChurch.data ?? []), ...(decidedChurch.data ?? [])];
  const churchIds = [...new Set(churchRequests.map((r) => r.church_id).filter((id): id is string => !!id))];
  // Ids go in the URL: batches of 150.
  const churchStates = await Promise.all(Array.from({ length: Math.ceil(churchIds.length / 150) }, (_, index) =>
    client.from("churches").select("id,status").in("id", churchIds.slice(index * 150, index * 150 + 150))));
  const churchStateError = churchStates.find((answer) => answer.error)?.error;
  const hiddenChurches = new Set(churchStates.flatMap((answer) => answer.data ?? []).filter((c) => c.status === "hidden").map((c) => c.id));
  // Comments: reported first, then the newest (on their own, like the statistics).
  const { data: comments, error: commentsError } = await client.rpc("admin_comments", { p_limit: 50 });
  // Statistics load on their own so a failure (e.g. migration not applied yet) leaves the rest usable.
  const { data: summary, error: summaryError } = await client.rpc("admin_analytics_summary", { p_days: period, p_retention_days: analyticsRetentionDays(process.env.ANALYTICS_RETENTION_DAYS) });
  // Per-page split (festival maps vs. LukeMap Church); the block is simply left out if it fails.
  const { data: pages, error: pagesError } = await client.rpc("admin_analytics_pages", { p_days: period });
  // Major festivals on the site (published), for the "날짜 필요" list; on their own like the statistics.
  const { data: majors, error: majorsError } = await client.from("events")
    .select("id,title,country_code,start_date,end_date,official_url,date_approximate,source_name")
    .not("major_festival", "is", null).eq("publication_status", "published").order("start_date").limit(300);
  // Requested countries, most wanted first (all time or the last 30 days).
  const supportedIsos = new Set<string>(Object.values(countries).map((country) => country.iso));
  const requestRows = [...(requests ?? [])].filter((row) => !supportedIsos.has(row.country_code)).sort((a, b) => sortRecent
    ? Number(b.recent_count) - Number(a.recent_count) || Number(b.total_count) - Number(a.total_count)
    : Number(b.total_count) - Number(a.total_count) || Number(b.recent_count) - Number(a.recent_count));

  const typedReports = (reports ?? []) as ReportRow[];
  const typedEvents = (events ?? []) as EventRow[];

  return (
    <main style={{ padding: "2rem", maxWidth: "900px", margin: "0 auto", fontFamily: "sans-serif" }}>
      <h1 style={{ fontSize: "1.5rem", marginBottom: "2rem" }}>LukeMap admin</h1>
      {result && (
        <p role={result.failed ? "alert" : "status"} style={{ padding: "0.75rem 1rem", marginBottom: "1.5rem", borderRadius: "6px", background: result.failed ? "#fdecec" : "#eaf6ec", color: result.failed ? "#a00" : "#0a5c1f" }}>
          {result.text}
        </p>
      )}
      {(reportsError || eventsError) && (
        <p role="alert" style={{ padding: "0.75rem 1rem", marginBottom: "1.5rem", borderRadius: "6px", background: "#fdecec", color: "#a00" }}>
          목록을 불러오지 못했어요. 잠시 후 새로고침해주세요.
        </p>
      )}

      <AnalyticsSection summary={summaryError || !summary ? null : summary as unknown as AnalyticsSummary} pages={pagesError || !Array.isArray(pages) ? null : pages as unknown as AnalyticsPages} failed={!!summaryError} period={period} reqSort={sortRecent ? "30d" : ""} />

      <MajorFestivalsSection rows={majors as MajorFestivalRow[] | null} failed={!!majorsError} />

      <section style={{ marginTop: "3rem" }}>
        <h2 style={{ fontSize: "1.1rem", marginBottom: "1rem" }}>교회 등록·수정 요청 ({pendingChurch.count ?? pendingChurch.data?.length ?? 0}개 대기)</h2>
        {churchStateError && <p role="alert" style={{ color: "#a00" }}>교회가 지도에 보이는지 확인하지 못했어요. 숨기기/다시 보이기 버튼이 맞지 않을 수 있어요.</p>}
        {churchError ? <p role="alert" style={{ color: "#a00" }}>교회 요청을 불러오지 못했어요.</p>
          : !churchRequests?.length ? <p style={{ color: "#666" }}>요청 없음</p>
          : <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
            <thead>
              <tr style={{ borderBottom: "2px solid #eee", textAlign: "left" }}>
                <th style={{ padding: "0.5rem" }}>요청</th><th style={{ padding: "0.5rem" }}>교회</th><th style={{ padding: "0.5rem" }}>보낸 사람 · 메모</th><th style={{ padding: "0.5rem" }}>처리</th>
              </tr>
            </thead>
            <tbody>
              {churchRequests.map((r) => {
                const where = `${CHURCH_PATHS[r.country_code as ChurchCountry] ?? "/church"}?at=${r.latitude.toFixed(5)},${r.longitude.toFixed(5)}`;
                return <tr key={r.id} style={{ borderBottom: "1px solid #f0f0f0", background: r.status === "pending" ? "#fffbea" : undefined, verticalAlign: "top" }}>
                  <td style={{ padding: "0.5rem", whiteSpace: "nowrap" }}>{r.kind === "new" ? "새 교회" : "정보 수정"}<br /><span style={{ color: "#888" }}>{r.created_at.slice(0, 16).replace("T", " ")}</span></td>
                  <td style={{ padding: "0.5rem", maxWidth: "320px" }}>
                    <strong>{r.name}</strong> {isDenomination(r.denomination) ? `· ${DENOMINATION_LABELS[r.denomination]}` : ""}<br />
                    {r.address ?? <span style={{ color: "#888" }}>(주소 그대로)</span>} <Link href={where} target="_blank" style={{ color: "#1f5fd1" }}>지도</Link>
                    {r.website && <><br /><a href={r.website} target="_blank" rel="noopener noreferrer nofollow" style={{ color: "#1f5fd1" }}>{r.website}</a></>}
                    {(r.phone || r.service_times) && <><br /><span style={{ color: "#555" }}>{[r.phone, r.service_times].filter(Boolean).join(" · ")}</span></>}
                  </td>
                  <td style={{ padding: "0.5rem", maxWidth: "200px" }}>{ROLE_LABELS[r.role as keyof typeof ROLE_LABELS] ?? r.role}{r.note && <><br /><span style={{ color: "#555" }}>{r.note}</span></>}</td>
                  <td style={{ padding: "0.5rem", minWidth: "180px" }}>
                    {r.status === "pending" ? <>
                      <form action={adminChurchRequestAction.bind(null, r.id, true)} style={{ marginBottom: "0.4rem" }}>
                        <button type="submit" style={{ background: "#1f5fd1", color: "#fff", border: "none", borderRadius: "4px", padding: "0.25rem 0.75rem", cursor: "pointer", fontSize: "0.8rem" }}>승인</button>
                      </form>
                      <form action={adminChurchRequestAction.bind(null, r.id, false)} style={{ display: "flex", gap: "0.3rem" }}>
                        <input name="reason" maxLength={300} placeholder="반려 이유 (요청자에게 보여요)" aria-label="반려 이유" style={{ flex: 1, minWidth: 0, fontSize: "0.8rem", padding: "0.2rem 0.4rem" }} />
                        <button type="submit" style={{ background: "#eee", color: "#222", border: "none", borderRadius: "4px", padding: "0.25rem 0.6rem", cursor: "pointer", fontSize: "0.8rem" }}>반려</button>
                      </form>
                    </> : <span style={{ color: r.status === "approved" ? "#0a5c1f" : "#c00" }}>{r.status === "approved" ? "승인됨" : `반려됨${r.reject_reason ? ` · ${r.reject_reason}` : ""}`}</span>}
                    {r.church_id && r.status !== "rejected" && (hiddenChurches.has(r.church_id)
                      ? <form action={adminChurchStatusAction.bind(null, r.church_id, "published")} style={{ marginTop: "0.4rem" }}>
                        <span style={{ color: "#888", fontSize: "0.75rem", marginRight: "0.4rem" }}>지도에서 숨겨짐</span>
                        <button type="submit" style={{ background: "none", color: "#1f5fd1", border: "1px solid #1f5fd1", borderRadius: "4px", padding: "0.15rem 0.6rem", cursor: "pointer", fontSize: "0.75rem" }}>다시 보이기</button>
                      </form>
                      : <form action={adminChurchStatusAction.bind(null, r.church_id, "hidden")} style={{ marginTop: "0.4rem" }}>
                        <button type="submit" style={{ background: "none", color: "#c00", border: "1px solid #c00", borderRadius: "4px", padding: "0.15rem 0.6rem", cursor: "pointer", fontSize: "0.75rem" }}>지도에서 숨기기</button>
                      </form>)}
                  </td>
                </tr>;
              })}
            </tbody>
          </table>}
      </section>

      <section style={{ marginTop: "3rem" }}>
        <h2 style={{ fontSize: "1.1rem", marginBottom: "1rem" }}>댓글 (신고된 것 먼저, 최근 50개)</h2>
        {commentsError ? <p role="alert" style={{ color: "#a00" }}>댓글을 불러오지 못했어요.</p>
          : !comments?.length ? <p style={{ color: "#666" }}>댓글 없음</p>
          : <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
            <thead>
              <tr style={{ borderBottom: "2px solid #eee", textAlign: "left" }}>
                <th style={{ padding: "0.5rem" }}>행사</th><th style={{ padding: "0.5rem" }}>작성자 · 내용</th><th style={{ padding: "0.5rem" }}>신고</th><th style={{ padding: "0.5rem" }}>상태</th><th style={{ padding: "0.5rem" }}>액션</th>
              </tr>
            </thead>
            <tbody>
              {comments.map((c) => (
                <tr key={c.id} style={{ borderBottom: "1px solid #f0f0f0", background: Number(c.reports) > 0 ? "#fff7f0" : undefined }}>
                  <td style={{ padding: "0.5rem", maxWidth: "180px" }}>{c.event_title}</td>
                  <td style={{ padding: "0.5rem", maxWidth: "320px" }}><strong>{c.author_name}</strong> <span style={{ color: "#888" }}>{c.created_at.slice(0, 16).replace("T", " ")}</span><br />{c.body}</td>
                  <td style={{ padding: "0.5rem" }}>{Number(c.reports)}</td>
                  <td style={{ padding: "0.5rem", color: c.status === "hidden" ? "#c00" : "#0a5c1f" }}>{c.status === "hidden" ? "숨김" : "보임"}</td>
                  <td style={{ padding: "0.5rem" }}>
                    <form action={adminCommentStatusAction.bind(null, c.id, c.status === "hidden" ? "visible" : "hidden")}>
                      <button type="submit" style={{ background: c.status === "hidden" ? "#eee" : "#c00", color: c.status === "hidden" ? "#222" : "#fff", border: "none", borderRadius: "4px", padding: "0.25rem 0.75rem", cursor: "pointer", fontSize: "0.8rem" }}>{c.status === "hidden" ? "다시 보이기" : "숨기기"}</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>}
      </section>

      <section style={{ marginTop: "3rem" }}>
        <h2 style={{ fontSize: "1.1rem", marginBottom: "1rem" }}>신고 대기 ({typedReports.length})</h2>
        {typedReports.length === 0 ? (
          <p style={{ color: "#666" }}>신고 없음</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
            <thead>
              <tr style={{ borderBottom: "2px solid #eee", textAlign: "left" }}>
                <th style={{ padding: "0.5rem" }}>행사</th>
                <th style={{ padding: "0.5rem" }}>신고 사유</th>
                <th style={{ padding: "0.5rem" }}>일시</th>
                <th style={{ padding: "0.5rem" }}>상태</th>
                <th style={{ padding: "0.5rem" }}>액션</th>
              </tr>
            </thead>
            <tbody>
              {typedReports.map((r) => (
                <tr key={r.id} style={{ borderBottom: "1px solid #f0f0f0" }}>
                  <td style={{ padding: "0.5rem" }}>
                    {r.events ? (
                      <span>
                        <span style={{ opacity: 0.5, marginRight: "0.25rem", fontSize: "0.75rem" }}>[{r.events.publication_status}]</span>
                        {r.events.title}
                      </span>
                    ) : <span style={{ color: "#999" }}>삭제된 행사</span>}
                  </td>
                  <td style={{ padding: "0.5rem", maxWidth: "240px" }}>{r.reason}</td>
                  <td style={{ padding: "0.5rem", whiteSpace: "nowrap", color: "#666" }}>{r.created_at.slice(0, 10)}</td>
                  <td style={{ padding: "0.5rem" }}>
                    <span style={{ color: r.events?.publication_status === "published" ? "#c00" : "#888" }}>
                      {r.events?.publication_status ?? "—"}
                    </span>
                  </td>
                  <td style={{ padding: "0.5rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    {r.events && r.events.publication_status !== "deleted" && (
                      <form action={adminDeleteEventAction.bind(null, r.events.id)}>
                        <button type="submit" style={{ background: "#c00", color: "#fff", border: "none", borderRadius: "4px", padding: "0.25rem 0.75rem", cursor: "pointer", fontSize: "0.8rem" }}>삭제</button>
                      </form>
                    )}
                    <form action={adminResolveReportAction.bind(null, r.id)}>
                      <button type="submit" style={{ background: "#eee", border: "none", borderRadius: "4px", padding: "0.25rem 0.75rem", cursor: "pointer", fontSize: "0.8rem" }}>처리 완료</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section style={{ marginTop: "3rem" }}>
        <h2 style={{ fontSize: "1.1rem", marginBottom: "1rem" }}>최근 행사 (50개)</h2>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #eee", textAlign: "left" }}>
              <th style={{ padding: "0.5rem" }}>제목</th>
              <th style={{ padding: "0.5rem" }}>국가</th>
              <th style={{ padding: "0.5rem" }}>상태</th>
              <th style={{ padding: "0.5rem" }}>등록일</th>
              <th style={{ padding: "0.5rem" }}>액션</th>
            </tr>
          </thead>
          <tbody>
            {typedEvents.map((e) => (
              <tr key={e.id} style={{ borderBottom: "1px solid #f0f0f0" }}>
                <td style={{ padding: "0.5rem" }}>
                  <Link href={`${countries[isCountryCode(e.country_code) ? e.country_code : "kr"].path}?event=${e.id}`} target="_blank" style={{ color: "#1a56db" }}>{e.title}</Link>
                </td>
                <td style={{ padding: "0.5rem" }}>{e.country_code?.toUpperCase()}</td>
                <td style={{ padding: "0.5rem", color: e.publication_status === "published" ? "#090" : e.publication_status === "deleted" ? "#999" : "#a60" }}>{e.publication_status}</td>
                <td style={{ padding: "0.5rem", color: "#666" }}>{e.created_at.slice(0, 10)}</td>
                <td style={{ padding: "0.5rem" }}>
                  {e.publication_status !== "deleted" && (
                    <form action={adminDeleteEventAction.bind(null, e.id)}>
                      <button type="submit" style={{ background: "#fee", border: "1px solid #c00", color: "#c00", borderRadius: "4px", padding: "0.25rem 0.75rem", cursor: "pointer", fontSize: "0.8rem" }}>삭제</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section style={{ marginTop: "3rem" }}>
        <h2 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>나라 추가 요청 ({requestRows.length}개국)</h2>
        <p style={{ marginBottom: "1rem", fontSize: "0.875rem" }}>
          정렬: <Link href={statsQuery ? `/admin?${statsQuery}` : "/admin"} style={{ fontWeight: sortRecent ? 400 : 700 }}>전체순</Link> · <Link href={`/admin?reqSort=30d${statsQuery ? `&${statsQuery}` : ""}`} style={{ fontWeight: sortRecent ? 700 : 400 }}>최근 30일순</Link>
        </p>
        {requestsError ? <p role="alert" style={{ color: "#a00" }}>요청 집계를 불러오지 못했어요.</p> : requestRows.length === 0 ? (
          <p style={{ color: "#666" }}>아직 요청 없음</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
            <thead>
              <tr style={{ borderBottom: "2px solid #eee", textAlign: "left" }}>
                <th style={{ padding: "0.5rem" }}>순위</th><th style={{ padding: "0.5rem" }}>나라</th>
                <th style={{ padding: "0.5rem" }}>전체</th><th style={{ padding: "0.5rem" }}>최근 30일</th><th style={{ padding: "0.5rem" }}>마지막 요청</th>
              </tr>
            </thead>
            <tbody>
              {requestRows.map((row, index) => (
                <tr key={row.country_code} style={{ borderBottom: "1px solid #f0f0f0" }}>
                  <td style={{ padding: "0.5rem" }}>{index + 1}</td>
                  <td style={{ padding: "0.5rem" }}>{countryName(row.country_code, "ko")} <span style={{ color: "#999" }}>{row.country_code}</span></td>
                  <td style={{ padding: "0.5rem" }}>{row.total_count}</td>
                  <td style={{ padding: "0.5rem" }}>{row.recent_count}</td>
                  <td style={{ padding: "0.5rem", color: "#666" }}>{row.last_requested_at.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
