import "./admin.css";
import { notFound } from "next/navigation";
import { notionConfig } from "@/lib/notion";
import { requireAdmin } from "@/lib/admin";
import { adminChurchRequestAction, adminChurchStatusAction, adminCommentStatusAction, adminDeleteEventAction, adminResolveReportAction } from "./actions";
import { CHURCH_PATHS, DENOMINATION_LABELS, isDenomination, ROLE_LABELS, type ChurchCountry } from "@/lib/churches";
import Link from "next/link";
import { countries, isCountryCode } from "@/lib/countries";
import { countryName } from "@/lib/requestable-countries";
import { analyticsRetentionDays } from "@/lib/analytics";
import { AnalyticsSection, statPeriod, type AnalyticsPages, type AnalyticsSummary } from "./analytics-section";
import { MajorFestivalsSection, type MajorFestivalRow } from "./major-festivals-section";
import { ADMIN_TABS, adminCountryLabel, adminTab, type AdminTab } from "./tabs";
import { AdminTabBar } from "./tab-bar";
import { readShopTheme } from "@/lib/shop-themes";
import { ShopSection } from "./shop-section";
import { BlogSection } from "./blog-section";
import { itemFrom, type ShopItem } from "@/lib/shop";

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
  "shop-batch-saved": { text: "새 후보를 비공개로 저장했어요. 이미 있는 후보는 건너뛰었어요.", failed: false },
  "shop-batch-invalid": { text: "JSON 형식과 필수 항목을 확인해 주세요. 링크 없는 후보를 최대 10개 넣을 수 있어요.", failed: true },
  "shop-batch-duplicate": { text: "모두 이미 있는 후보라서 새로 저장한 항목이 없어요.", failed: false },
  "shop-item-saved": { text: "추천템을 저장했어요. 새 추천템은 비공개예요.", failed: false },
  "shop-drafts-refreshed": { text: "비공개 추천템의 쿠팡 상품을 받아 왔어요. 골라서 공개하기 전에는 관리자에게만 보여요.", failed: false },
  "shop-theme-invalid": { text: "테마를 다시 선택해 주세요. 쿠팡 검색은 실행하지 않았어요.", failed: true },
  "shop-drafts-none": { text: "수집할 비공개 추천템이 없어요. 비공개 추천템을 먼저 추가해주세요.", failed: false },
  "shop-published": { text: "선택한 상품으로 추천템을 공개했어요.", failed: false },
  "shop-publish-failed": { text: "공개하지 못했어요. 현재 검색어로 상품을 다시 받아오고 구매 링크를 확인해주세요.", failed: true },
  "shop-item-deleted": { text: "추천템을 지웠어요.", failed: false },
  "shop-item-invalid": { text: "추천템을 저장하지 못했어요. 이름, 검색어(2자 이상), 카테고리를 확인하고, 쿠팡 링크는 link.coupang.com 주소만 넣어주세요.", failed: true },
  "shop-item-exists": { text: "같은 주소 이름(id)의 추천템이 이미 있어요. 다른 이름으로 넣어주세요.", failed: true },
  "shop-item-failed": { text: "추천템을 저장하거나 지우지 못했어요. 이미 지워졌는지 확인해주세요.", failed: true },
  "shop-pinned": { text: "보여 줄 상품을 바꿨어요.", failed: false },
  "shop-failed": { text: "상품을 바꾸지 못했어요. 검색 결과가 바뀌었는지 확인해주세요.", failed: true },
  "shop-refreshed": { text: "쿠팡에서 상품을 받아 왔어요. 가장 오래전에 받은 추천템부터 10개씩 채워요.", failed: false },
  "shop-refresh-partial": { text: "상품을 받아 왔는데 일부는 실패했어요. 아래 목록에 실패 이유가 보여요.", failed: true },
  "shop-refresh-stopped": { text: "쿠팡이 요청을 거절해서 멈췄어요(호출 한도나 키 문제일 수 있어요). 쿠팡이 보낸 이유:", failed: true },
  "shop-unavailable": { text: "이 서버에서는 수동 수집을 사용할 수 없어요.", failed: true },
  "shop-busy": { text: "이미 처리한 요청이거나 다른 수집이 진행 중이에요. 아래 이력을 확인하세요.", failed: false },
  "shop-budget": { text: "최근 65분의 검색 한도를 모두 사용했어요.", failed: false },
  "shop-refresh-none": { text: "받아 올 추천템이 없어요. 공개된 추천템이 있는지 확인해주세요.", failed: false },
  "shop-no-keys": { text: "쿠팡 키가 서버에 없어요. Vercel 환경 변수 COUPANG_ACCESS_KEY와 COUPANG_SECRET_KEY를 넣고 다시 배포해주세요.", failed: true },
  "shop-refresh-failed": { text: "상품을 받아 오지 못했어요. 잠시 뒤에 다시 해주세요.", failed: true },
  "blog-synced": { text: "노션에서 발행한 글을 가져왔어요. 블로그에 바로 보여요.", failed: false },
  "blog-synced-more": { text: "노션 글 일부를 가져왔어요. 글이 많아 나머지는 한 번 더 누르면 가져와요.", failed: false },
  "blog-no-notion": { text: "노션 키가 서버에 없어요. Vercel 환경 변수 NOTION_TOKEN과 NOTION_BLOG_DATABASE_ID를 넣고 다시 배포해주세요.", failed: true },
  "blog-notion-denied": { text: "노션이 접근을 거절했어요. 키가 맞는지, 룩픽 블로그 데이터베이스의 연결에 이 키가 추가됐는지 확인해주세요.", failed: true },
  "blog-sync-failed": { text: "노션 글을 가져오지 못했어요. 잠시 뒤에 다시 해주세요.", failed: true },
};

type Client = NonNullable<Awaited<ReturnType<typeof requireAdmin>>>;
type ReportRow = { id: string; reason: string; created_at: string; status: string; events: { id: string; title: string; publication_status: string } | null };
type EventRow = { id: string; title: string; publication_status: string; created_at: string; country_code: string };
type CommentRow = { id: string; event_title: string; author_name: string; body: string; status: string; reports: number | string; created_at: string };
type ChurchRequest = { id: string; kind: string; church_id: string | null; country_code: string; name: string; denomination: string | null; latitude: number; longitude: number; address: string | null; website: string | null; phone: string | null; service_times: string | null; role: string; note: string | null; status: string; reject_reason: string | null; created_at: string };
const CHURCH_REQUEST_FIELDS = "id,kind,church_id,country_code,name,denomination,latitude,longitude,address,website,phone,service_times,role,note,status,reject_reason,created_at";

const when = (value: string) => value.slice(0, 16).replace("T", " ");
const day = (value: string) => value.slice(0, 10);
const eventLink = (id: string, country: string) => `${countries[isCountryCode(country) ? country : "kr"].path}?event=${id}`;
/** Where an action sends the admin back to: the tab its button was on. */
const TabField = ({ tab }: { tab: AdminTab }) => <input type="hidden" name="tab" value={tab} />;
const count = (value: number | null) => value === null ? "?" : value;

type Search = { result?: string | string[]; detail?: string | string[]; reqSort?: string | string[]; stats?: string | string[]; shopTheme?: string | string[]; tab?: string | string[] };
type Counts = Record<"reports" | "churches" | "festivals" | "comments", number | null>;

// One tab at a time: "할 일" first with what waits on the admin,
// the rest on their own tabs, so a phone shows a short page and loads only that tab's data.
export default async function AdminPage({ searchParams }: { searchParams: Promise<Search> }) {
  const client = await requireAdmin();
  if (!client) notFound();
  const { result: resultParam, detail: detailParam, reqSort, stats, shopTheme, tab: tabParam } = await searchParams;
  const tab = adminTab(tabParam);
  const result = typeof resultParam === "string" ? RESULTS[resultParam] : undefined;
  const detail = result?.failed && typeof detailParam === "string" ? detailParam.slice(0, 160) : "";

  // Counts for the tab badges and the to-do tiles; each on its own, so a failure shows as "?".
  const [openReports, pendingChurches, datelessFestivals, commentAnswer] = await Promise.all([
    client.from("reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    client.from("church_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
    client.from("events").select("id", { count: "exact", head: true }).not("major_festival", "is", null)
      .eq("publication_status", "published").eq("date_approximate", true),
    // Comments: reported first, then the newest.
    client.rpc("admin_comments", { p_limit: 50 }),
  ]);
  const comments = (commentAnswer.data ?? []) as CommentRow[];
  const flaggedComments = comments.filter((c) => Number(c.reports) > 0 && c.status !== "hidden");
  const counts: Counts = {
    reports: openReports.error ? null : openReports.count ?? 0,
    churches: pendingChurches.error ? null : pendingChurches.count ?? 0,
    festivals: datelessFestivals.error ? null : datelessFestivals.count ?? 0,
    comments: commentAnswer.error ? null : flaggedComments.length,
  };
  const badges: Partial<Record<AdminTab, number>> = {
    todo: (counts.reports ?? 0) + (counts.churches ?? 0) + (counts.comments ?? 0),
    festivals: counts.festivals ?? 0, churches: counts.churches ?? 0, comments: counts.comments ?? 0,
  };

  return (
    <main className="adm">
      <h1>LukeMap admin</h1>
      <AdminTabBar current={tab}>
        {ADMIN_TABS.map((item) => <Link key={item.id} href={item.id === "todo" ? "/admin" : `/admin?tab=${item.id}`} aria-current={item.id === tab ? "page" : undefined}>
          {item.label}{!!badges[item.id] && <span className="adm-badge">{badges[item.id]}</span>}
        </Link>)}
      </AdminTabBar>
      {result && <p role={result.failed ? "alert" : "status"} className="adm-flash">{result.text}{detail && <> <code>{detail}</code></>}</p>}

      {tab === "todo" && <TodoTab client={client} counts={counts} flaggedComments={flaggedComments} commentsFailed={!!commentAnswer.error} />}
      {tab === "stats" && <StatsTab client={client} period={statPeriod(stats)} />}
      {tab === "festivals" && <FestivalsTab client={client} />}
      {tab === "churches" && <ChurchesTab client={client} />}
      {tab === "comments" && <>
        <h2>댓글 (신고된 것 먼저, 최근 50개)</h2>
        <CommentsTable rows={comments} failed={!!commentAnswer.error} tab="comments" empty="댓글 없음" />
      </>}
      {tab === "events" && <EventsTab client={client} />}
      {tab === "requests" && <RequestsTab client={client} sortRecent={reqSort === "30d"} />}
      {tab === "shop" && <ShopTab client={client} theme={readShopTheme(shopTheme)} />}
      {tab === "blog" && <BlogTab client={client} />}
    </main>
  );
}

async function TodoTab({ client, counts, flaggedComments, commentsFailed }: { client: Client; counts: Counts; flaggedComments: CommentRow[]; commentsFailed: boolean }) {
  const [{ data: reports, error: reportsError }, church, visits] = await Promise.all([
    client.from("reports").select("id,reason,created_at,status,events(id,title,publication_status)")
      .eq("status", "open").order("created_at", { ascending: false }).limit(100),
    pendingChurchRequests(client),
    // The shortest period the summary takes is 7 days; the card shows its last 3.
    client.rpc("admin_analytics_summary", { p_days: 7, p_retention_days: analyticsRetentionDays(process.env.ANALYTICS_RETENTION_DAYS) }),
  ]);
  const reportRows = (reports ?? []) as ReportRow[];
  const tiles = [
    { label: "신고 대기", value: counts.reports, href: "#reports" },
    { label: "교회 요청 대기", value: counts.churches, href: "#churches" },
    { label: "신고된 댓글", value: counts.comments, href: "#comments" },
    { label: "날짜 필요한 대표 축제", value: counts.festivals, href: "/admin?tab=festivals" },
  ];
  return <>
    <div className="adm-cards">
      {tiles.map((tile) => <a key={tile.label} className={`adm-card${tile.value ? " is-waiting" : ""}`} href={tile.href}>
        <strong>{count(tile.value)}</strong><span>{tile.label}</span>
      </a>)}
    </div>
    <RecentVisits summary={visits.error || !visits.data ? null : visits.data as unknown as AnalyticsSummary} />
    {!counts.reports && !counts.churches && !counts.comments && <p className="adm-muted">지금 처리할 신고·교회 요청·신고된 댓글이 없어요.</p>}

    <h2 id="reports">신고 대기 ({reportRows.length})</h2>
    {reportsError ? <p role="alert" className="adm-error">신고를 불러오지 못했어요. 잠시 후 새로고침해주세요.</p> : <ReportsTable rows={reportRows} />}

    <h2 id="churches">교회 요청 대기 ({church.count})</h2>
    <ChurchTable rows={church.rows} hidden={church.hidden} failed={church.failed} stateFailed={church.stateFailed} tab="todo" empty="대기 중인 교회 요청이 없어요." />

    <h2 id="comments">신고된 댓글 ({flaggedComments.length})</h2>
    <CommentsTable rows={flaggedComments} failed={commentsFailed} tab="todo" empty="신고된 댓글이 없어요." />
  </>;
}

// 최근 3일 방문: visitors, page views and event views per day (Korea time), from the 7-day summary.
function RecentVisits({ summary }: { summary: AnalyticsSummary | null }) {
  if (!summary) return <p className="adm-muted">최근 방문을 불러오지 못했어요.</p>;
  const days = [...summary.daily].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const countriesSeen = summary.visitorCountries.filter((c) => c.code).slice(0, 5);
  const label = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return <section className="adm-visits">
    <h2>최근 3일 방문</h2>
    {!days.length ? <p className="adm-muted">아직 방문 기록이 없어요.</p> : <table className="adm-table">
      <thead><tr><th>날짜</th><th>방문자</th><th>페이지</th><th>축제 창</th></tr></thead>
      <tbody>{days.map((day) => <tr key={day.date}>
        <td>{label(day.date)}{day.date === today && <span className="adm-sub"> (오늘)</span>}</td>
        <td><strong>{day.visitors.toLocaleString("ko-KR")}</strong></td>
        <td>{day.pageViews.toLocaleString("ko-KR")}</td>
        <td>{day.eventViews.toLocaleString("ko-KR")}</td>
      </tr>)}</tbody>
    </table>}
    {!!countriesSeen.length && <p className="adm-note">많이 온 나라 (최근 7일, 페이지 수): {countriesSeen.map((c) => `${countryName(c.code!, "ko")} ${c.pageViews.toLocaleString("ko-KR")}`).join(" · ")}</p>}
    <p className="adm-note"><Link href="/admin?tab=stats&stats=7">통계 탭에서 더 보기</Link></p>
  </section>;
}

function ReportsTable({ rows }: { rows: ReportRow[] }) {
  if (!rows.length) return <p className="adm-muted">신고 없음</p>;
  return <table className="adm-table stack">
    <thead><tr><th>행사</th><th>신고 사유</th><th>일시</th><th>처리</th></tr></thead>
    <tbody>
      {rows.map((r) => <tr key={r.id}>
        <td data-label="행사">{r.events
          ? <>{r.events.title} <span className={r.events.publication_status === "published" ? "adm-bad" : "adm-sub"}>· {r.events.publication_status}</span></>
          : <span className="adm-sub">삭제된 행사</span>}</td>
        <td data-label="신고 사유">{r.reason}</td>
        <td data-label="일시" className="adm-sub">{day(r.created_at)}</td>
        <td data-label="처리"><div className="adm-actions">
          {r.events && r.events.publication_status !== "deleted" && <form action={adminDeleteEventAction.bind(null, r.events.id)}>
            <TabField tab="todo" /><button type="submit" className="adm-btn danger">행사 삭제</button>
          </form>}
          <form action={adminResolveReportAction.bind(null, r.id)}>
            <TabField tab="todo" /><button type="submit" className="adm-btn">처리 완료</button>
          </form>
        </div></td>
      </tr>)}
    </tbody>
  </table>;
}

/** Whether each church behind these requests is on the map now (an admin may have hidden it). Ids go in the URL: batches of 150. */
async function hiddenChurches(client: Client, rows: ChurchRequest[]) {
  const ids = [...new Set(rows.map((r) => r.church_id).filter((id): id is string => !!id))];
  const answers = await Promise.all(Array.from({ length: Math.ceil(ids.length / 150) }, (_, index) =>
    client.from("churches").select("id,status").in("id", ids.slice(index * 150, index * 150 + 150))));
  return {
    hidden: new Set(answers.flatMap((answer) => answer.data ?? []).filter((c) => c.status === "hidden").map((c) => c.id)),
    failed: answers.some((answer) => !!answer.error),
  };
}
/** Every pending LukeMap Church request, oldest first (the longest waiting). */
async function pendingChurchRequests(client: Client) {
  const { data, count: total, error } = await client.from("church_requests").select(CHURCH_REQUEST_FIELDS, { count: "exact" }).eq("status", "pending").order("created_at").limit(300);
  const rows = (data ?? []) as ChurchRequest[];
  const states = await hiddenChurches(client, rows);
  return { rows, count: total ?? rows.length, failed: !!error, hidden: states.hidden, stateFailed: states.failed };
}

async function ChurchesTab({ client }: { client: Client }) {
  const [pending, decided] = await Promise.all([
    pendingChurchRequests(client),
    client.from("church_requests").select(CHURCH_REQUEST_FIELDS).neq("status", "pending").order("created_at", { ascending: false }).limit(30),
  ]);
  const decidedRows = (decided.data ?? []) as ChurchRequest[];
  const decidedStates = await hiddenChurches(client, decidedRows);
  return <>
    <h2>교회 등록·수정 요청 · 대기 ({pending.count})</h2>
    <ChurchTable rows={pending.rows} hidden={pending.hidden} failed={pending.failed} stateFailed={pending.stateFailed} tab="churches" empty="대기 중인 요청이 없어요." />
    <h2>최근 처리한 요청 (30개)</h2>
    <ChurchTable rows={decidedRows} hidden={decidedStates.hidden} failed={!!decided.error} stateFailed={decidedStates.failed} tab="churches" empty="처리한 요청이 없어요." />
  </>;
}

function ChurchTable({ rows, hidden, failed, stateFailed, tab, empty }: { rows: ChurchRequest[]; hidden: Set<string>; failed: boolean; stateFailed: boolean; tab: AdminTab; empty: string }) {
  if (failed) return <p role="alert" className="adm-error">교회 요청을 불러오지 못했어요.</p>;
  if (!rows.length) return <p className="adm-muted">{empty}</p>;
  return <>
    {stateFailed && <p role="alert" className="adm-error">교회가 지도에 보이는지 확인하지 못했어요. 숨기기/다시 보이기 버튼이 맞지 않을 수 있어요.</p>}
    <table className="adm-table stack">
      <thead><tr><th>요청</th><th>교회</th><th>보낸 사람 · 메모</th><th>처리</th></tr></thead>
      <tbody>
        {rows.map((r) => {
          const where = `${CHURCH_PATHS[r.country_code as ChurchCountry] ?? "/church"}?at=${r.latitude.toFixed(5)},${r.longitude.toFixed(5)}`;
          return <tr key={r.id} className={r.status === "pending" ? "is-pending" : undefined}>
            <td data-label="요청">{r.kind === "new" ? "새 교회" : "정보 수정"} <span className="adm-sub">{when(r.created_at)}</span></td>
            <td data-label="교회">
              <strong>{r.name}</strong> {isDenomination(r.denomination) ? `· ${DENOMINATION_LABELS[r.denomination]}` : ""}<br />
              {r.address ?? <span className="adm-sub">(주소 그대로)</span>} <Link href={where} target="_blank">지도</Link>
              {r.website && <><br /><a href={r.website} target="_blank" rel="noopener noreferrer nofollow">{r.website}</a></>}
              {(r.phone || r.service_times) && <><br /><span className="adm-muted">{[r.phone, r.service_times].filter(Boolean).join(" · ")}</span></>}
            </td>
            <td data-label="보낸 사람 · 메모">{ROLE_LABELS[r.role as keyof typeof ROLE_LABELS] ?? r.role}{r.note && <><br /><span className="adm-muted">{r.note}</span></>}</td>
            <td data-label="처리"><div className="adm-actions">
              {r.status === "pending" ? <>
                <form action={adminChurchRequestAction.bind(null, r.id, true)}>
                  <TabField tab={tab} /><button type="submit" className="adm-btn primary">승인</button>
                </form>
                <form action={adminChurchRequestAction.bind(null, r.id, false)} className="adm-reject">
                  <TabField tab={tab} />
                  <input name="reason" maxLength={300} placeholder="반려 이유 (요청자에게 보여요)" aria-label="반려 이유" />
                  <button type="submit" className="adm-btn">반려</button>
                </form>
              </> : <span className={r.status === "approved" ? "adm-ok" : "adm-bad"}>{r.status === "approved" ? "승인됨" : `반려됨${r.reject_reason ? ` · ${r.reject_reason}` : ""}`}</span>}
              {r.church_id && r.status !== "rejected" && (hidden.has(r.church_id)
                ? <form action={adminChurchStatusAction.bind(null, r.church_id, "published")}>
                  <TabField tab={tab} /><span className="adm-sub">지도에서 숨겨짐 </span>
                  <button type="submit" className="adm-btn outline">다시 보이기</button>
                </form>
                : <form action={adminChurchStatusAction.bind(null, r.church_id, "hidden")}>
                  <TabField tab={tab} /><button type="submit" className="adm-btn outline-danger">지도에서 숨기기</button>
                </form>)}
            </div></td>
          </tr>;
        })}
      </tbody>
    </table>
  </>;
}

function CommentsTable({ rows, failed, tab, empty }: { rows: CommentRow[]; failed: boolean; tab: AdminTab; empty: string }) {
  if (failed) return <p role="alert" className="adm-error">댓글을 불러오지 못했어요.</p>;
  if (!rows.length) return <p className="adm-muted">{empty}</p>;
  return <table className="adm-table stack">
    <thead><tr><th>행사</th><th>작성자 · 내용</th><th>신고</th><th>상태</th><th>처리</th></tr></thead>
    <tbody>
      {rows.map((c) => <tr key={c.id} className={Number(c.reports) > 0 ? "is-flagged" : undefined}>
        <td data-label="행사">{c.event_title}</td>
        <td data-label="작성자 · 내용"><strong>{c.author_name}</strong> <span className="adm-sub">{when(c.created_at)}</span><br />{c.body}</td>
        <td data-label="신고">{Number(c.reports)}</td>
        <td data-label="상태" className={c.status === "hidden" ? "adm-bad" : "adm-ok"}>{c.status === "hidden" ? "숨김" : "보임"}</td>
        <td data-label="처리">
          <form action={adminCommentStatusAction.bind(null, c.id, c.status === "hidden" ? "visible" : "hidden")}>
            <TabField tab={tab} />
            <button type="submit" className={`adm-btn${c.status === "hidden" ? "" : " danger"}`}>{c.status === "hidden" ? "다시 보이기" : "숨기기"}</button>
          </form>
        </td>
      </tr>)}
    </tbody>
  </table>;
}

async function StatsTab({ client, period }: { client: Client; period: ReturnType<typeof statPeriod> }) {
  // Statistics load on their own so a failure (e.g. migration not applied yet) leaves the rest usable;
  // the per-page split is simply left out if it fails.
  const [{ data: summary, error: summaryError }, { data: pages, error: pagesError }] = await Promise.all([
    client.rpc("admin_analytics_summary", { p_days: period, p_retention_days: analyticsRetentionDays(process.env.ANALYTICS_RETENTION_DAYS) }),
    client.rpc("admin_analytics_pages", { p_days: period }),
  ]);
  return <div className="adm-scroll">
    <AnalyticsSection summary={summaryError || !summary ? null : summary as unknown as AnalyticsSummary} pages={pagesError || !Array.isArray(pages) ? null : pages as unknown as AnalyticsPages} failed={!!summaryError} period={period} />
  </div>;
}

async function ShopTab({ client, theme }: { client: Client; theme: string | null }) {
  // Hidden picks too: the admin reads shop_items directly (RLS lets admins see every row).
  const [{ data, error }, items, runs] = await Promise.all([
    client.from("shop_products").select("item_key, results, pinned_product_id, fetched_at, attempted_at, error"),
    client.from("shop_items").select("*").order("sort"),
    client.rpc("admin_shop_runs"),
  ]);
  return <ShopSection runs={runs.data} theme={theme} items={(items.data ?? []).map(itemFrom).filter((item): item is ShopItem => !!item)} rows={Object.fromEntries((data ?? []).map((row) => [row.item_key, row]))} failed={!!error || !!items.error} />;
}

async function BlogTab({ client }: { client: Client }) {
  const { data, error } = await client.from("blog_posts").select("notion_id, slug, title, topic, published_on, has_cover, blocks, edited_at, synced_at").order("published_on", { ascending: false, nullsFirst: false });
  return <BlogSection rows={data ?? []} failed={!!error} notion={!!notionConfig()} />;
}

async function FestivalsTab({ client }: { client: Client }) {
  // Major festivals on the site (published), for the "날짜 필요" list.
  const { data, error } = await client.from("events")
    .select("id,title,country_code,start_date,end_date,official_url,date_approximate,source_name")
    .not("major_festival", "is", null).eq("publication_status", "published").order("start_date").limit(300);
  const edits = await client.rpc("admin_festival_date_edits", { p_limit: 100 });
  return <>
    <DateEditLog rows={edits.data ?? null} failed={!!edits.error} />
    <MajorFestivalsSection rows={data as MajorFestivalRow[] | null} failed={!!error} />
  </>;
}

type DateEdit = { id: string; event_id: string; event_title: string; country_code: string; user_name: string; user_email: string | null; old_start: string | null; old_end: string | null; old_approximate: boolean; new_start: string; new_end: string; source_url: string | null; created_at: string };
const dayRange = (start: string | null, end: string | null) => !start ? "—" : !end || end === start ? start : `${start} ~ ${end}`;

// Dates members set on festivals (202612190003_festival_date_edits.sql): they apply at once,
// so this log is how the admin sees who changed what.
function DateEditLog({ rows, failed }: { rows: DateEdit[] | null; failed: boolean }) {
  return <section>
    <h2>사용자가 고친 축제 날짜 (최근 100건)</h2>
    {failed ? <p className="adm-muted">기록을 불러오지 못했어요. 날짜 기록 표가 아직 없을 수 있어요.</p>
      : !rows?.length ? <p className="adm-muted">아직 고친 기록이 없어요.</p>
      : <table className="adm-table stack">
        <thead><tr><th>언제</th><th>축제</th><th>바뀐 날짜</th><th>누가</th><th>근거</th></tr></thead>
        <tbody>
          {rows.map((row) => <tr key={row.id}>
            <td data-label="언제" style={{ whiteSpace: "nowrap" }}>{new Date(row.created_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}</td>
            <td data-label="축제"><Link href={eventLink(row.event_id, row.country_code)} target="_blank">{row.event_title}</Link> <span className="adm-sub">{adminCountryLabel(row.country_code, countries)}</span></td>
            <td data-label="바뀐 날짜">{row.old_approximate ? <span className="adm-sub">예년 시기</span> : <span className="adm-sub">{dayRange(row.old_start, row.old_end)}</span>} → <strong>{dayRange(row.new_start, row.new_end)}</strong></td>
            <td data-label="누가">{row.user_name || "이름 없음"}{row.user_email && <div className="adm-sub">{row.user_email}</div>}</td>
            <td data-label="근거">{row.source_url ? <a href={row.source_url} target="_blank" rel="noopener noreferrer nofollow">링크</a> : "—"}</td>
          </tr>)}
        </tbody>
      </table>}
  </section>;
}

async function EventsTab({ client }: { client: Client }) {
  const { data, error } = await client.from("events").select("id,title,publication_status,created_at,country_code")
    .order("created_at", { ascending: false }).limit(50);
  const rows = (data ?? []) as EventRow[];
  return <>
    <h2>최근 등록된 행사 (50개)</h2>
    {error ? <p role="alert" className="adm-error">행사를 불러오지 못했어요. 잠시 후 새로고침해주세요.</p>
      : <table className="adm-table stack">
        <thead><tr><th>제목</th><th>국가</th><th>상태</th><th>등록일</th><th>처리</th></tr></thead>
        <tbody>
          {rows.map((e) => <tr key={e.id}>
            <td data-label="제목"><Link href={eventLink(e.id, e.country_code)} target="_blank">{e.title}</Link></td>
            <td data-label="국가">{adminCountryLabel(e.country_code, countries)}</td>
            <td data-label="상태" className={e.publication_status === "published" ? "adm-ok" : e.publication_status === "deleted" ? "adm-sub" : undefined}>{e.publication_status}</td>
            <td data-label="등록일" className="adm-sub">{day(e.created_at)}</td>
            <td data-label="처리">{e.publication_status !== "deleted" && <form action={adminDeleteEventAction.bind(null, e.id)}>
              <TabField tab="events" /><button type="submit" className="adm-btn outline-danger">삭제</button>
            </form>}</td>
          </tr>)}
        </tbody>
      </table>}
  </>;
}

async function RequestsTab({ client, sortRecent }: { client: Client; sortRecent: boolean }) {
  const { data, error } = await client.rpc("country_request_summary");
  // Requested countries, most wanted first (all time or the last 30 days); supported ones left out.
  const supportedIsos = new Set<string>(Object.values(countries).map((country) => country.iso));
  const rows = [...(data ?? [])].filter((row) => !supportedIsos.has(row.country_code)).sort((a, b) => sortRecent
    ? Number(b.recent_count) - Number(a.recent_count) || Number(b.total_count) - Number(a.total_count)
    : Number(b.total_count) - Number(a.total_count) || Number(b.recent_count) - Number(a.recent_count));
  return <>
    <h2>나라 추가 요청 ({rows.length}개국)</h2>
    <p className="adm-sort">
      정렬: <Link href="/admin?tab=requests" style={{ fontWeight: sortRecent ? 400 : 700 }}>전체순</Link> · <Link href="/admin?tab=requests&reqSort=30d" style={{ fontWeight: sortRecent ? 700 : 400 }}>최근 30일순</Link>
    </p>
    {error ? <p role="alert" className="adm-error">요청 집계를 불러오지 못했어요.</p> : !rows.length ? <p className="adm-muted">아직 요청 없음</p>
      : <table className="adm-table">
        <thead><tr><th>순위</th><th>나라</th><th>전체</th><th>30일</th><th>마지막</th></tr></thead>
        <tbody>
          {rows.map((row, index) => <tr key={row.country_code}>
            <td>{index + 1}</td>
            <td>{countryName(row.country_code, "ko")} <span className="adm-sub">{row.country_code}</span></td>
            <td>{row.total_count}</td>
            <td>{row.recent_count}</td>
            <td className="adm-sub">{day(row.last_requested_at)}</td>
          </tr>)}
        </tbody>
      </table>}
  </>;
}
