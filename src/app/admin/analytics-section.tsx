import type { ReactNode } from "react";
import Link from "next/link";
import { countries, countryByPath, isCountryCode } from "@/lib/countries";
import { countryName } from "@/lib/requestable-countries";

// Shape returned by public.admin_analytics_summary (supabase/migrations/202611290001_analytics_insights.sql).
export type AnalyticsSummary = {
  days: number; exact: boolean; collectionStart: string | null;
  totals: { visitors: number; sessions: number; pageViews: number; eventViews: number; eventViewSessions: number; outbound: number; outboundSessions: number };
  daily: { date: string; visitors: number; pageViews: number; eventViews: number; outbound: number }[];
  visitorCountries: { code: string | null; pageViews: number }[];
  devices: { device: string | null; pageViews: number }[];
  locales: { locale: string; pageViews: number }[];
  contentCountries: { code: string; pageViews: number; eventViews: number }[];
  referrers: { host: string; sessions: number }[];
  topEvents: { id: string; title: string; countryCode: string; views: number; outbound: number }[];
  searches: { query: string; sessions: number; avgResults: number | null }[];
  zeroSearches: { query: string; sessions: number }[];
  filters: { key: string; value: string; sessions: number }[];
  links: { type: string; service: string | null; clicks: number }[];
  suggestions?: { zeroSearchSessions: number; clickedSessions: number };
  /** Sessions that opened an event from each strip (via): now, popular, suggestion. Missing before 202611300004. */
  picks?: Record<string, number>;
};
/** Shape returned by public.admin_analytics_pages (supabase/migrations/202612170001_analytics_church.sql). */
export type AnalyticsPages = { path: string; pageViews: number; visitors: number }[];
export const STAT_PERIODS = [7, 30, 90] as const;
export type StatPeriod = typeof STAT_PERIODS[number];
export function statPeriod(value: unknown): StatPeriod { return value === "7" ? 7 : value === "90" ? 90 : 30; }

const cell = { padding: "0.4rem 0.5rem" } as const;
const table = { width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" } as const;
const head = { borderBottom: "2px solid #eee", textAlign: "left" } as const;
const row = { borderBottom: "1px solid #f0f0f0" } as const;
const muted = { color: "#666" } as const;
const num = (n: number) => n.toLocaleString("ko-KR");
const pct = (part: number, whole: number) => whole > 0 ? `${(part / whole * 100).toFixed(1)}%` : "—";

const DEVICE_LABELS: Record<string, string> = { mobile: "모바일", tablet: "태블릿", desktop: "PC" };
const LOCALE_LABELS: Record<string, string> = { ko: "한국어", en: "English", "zh-TW": "繁體中文" };
const FILTER_LABELS: Record<string, string> = { when: "기간", category: "카테고리", tag: "태그", theme: "테마", sort: "정렬", view: "보기", play: "여행·퀴즈 행동" };
const LINK_LABELS: Record<string, string> = { official: "공식 안내", directions: "길찾기", calendar_google: "Google 캘린더", calendar_ics: "일정 파일(.ics)", source: "출처" };
const SERVICE_LABELS: Record<string, string> = { naver: "네이버 지도", kakao: "카카오맵", google: "Google 지도" };
const PAGE_LABELS: Record<string, string> = { "/": "첫 화면", "/regions": "지역 페이지", "/dart": "다트 게임", "/church": "루크맵 처치 (교회 전체)", "/festivals": "축제 가이드", "/play":"여행 발견", "/play/birthday-festivals":"생일 축제 찾기", "/play/weekend-pick":"주말 랜덤 뽑기", "/play/country-quiz":"세계 나라 퀴즈", "/play/bible-quiz":"성경 지도 퀴즈", "/play/today-in-history":"오늘의 역사", "/play/trip-finder":"여행 취향 추천" };
function pageLabel(path: string) { const code = countryByPath(path); return code ? `${countries[code].name} 축제 지도` : PAGE_LABELS[path] ?? path; }

function Empty() { return <p style={muted}>아직 데이터 없음</p>; }
function Block({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return <div style={{ marginTop: "1.75rem" }}>
    <h3 style={{ fontSize: "0.95rem", marginBottom: "0.5rem" }}>{title}{note && <span style={{ ...muted, fontWeight: 400, fontSize: "0.8rem", marginLeft: "0.5rem" }}>{note}</span>}</h3>
    {children}
  </div>;
}
// Two-column list with a proportional bar.
function Bars({ rows }: { rows: { label: ReactNode; value: number; key: string }[] }) {
  if (!rows.length) return <Empty />;
  const max = Math.max(...rows.map((r) => r.value), 1);
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  return <table style={table}><tbody>
    {rows.map((r) => <tr key={r.key} style={row}>
      <td style={{ ...cell, width: "35%" }}>{r.label}</td>
      <td style={cell}><div style={{ background: "#dbe6fb", height: "0.7rem", width: `${Math.max(2, r.value / max * 100)}%`, borderRadius: "2px" }} /></td>
      <td style={{ ...cell, textAlign: "right", whiteSpace: "nowrap" }}>{num(r.value)} <span style={muted}>({pct(r.value, total)})</span></td>
    </tr>)}
  </tbody></table>;
}

export function AnalyticsSection({ summary, pages, failed, period }: { summary: AnalyticsSummary | null; pages: AnalyticsPages | null; failed: boolean; period: StatPeriod }) {
  const periodHref = (days: StatPeriod) => `/admin?${new URLSearchParams({ tab: "stats", ...(days !== 30 ? { stats: String(days) } : {}) })}`;
  const s = summary;
  const since = s?.collectionStart ? `수집 시작: ${s.collectionStart}` : "배포 후부터 수집";
  const maxDaily = Math.max(1, ...(s?.daily ?? []).map((d) => d.pageViews));
  return <section>
    <h2 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>통계</h2>
    <p style={{ marginBottom: "1rem", fontSize: "0.875rem" }}>
      기간: {STAT_PERIODS.map((days, index) => <span key={days}>{index > 0 && " · "}<Link href={periodHref(days)} style={{ fontWeight: period === days ? 700 : 400 }}>최근 {days}일</Link></span>)}
      <span style={{ ...muted, marginLeft: "0.75rem" }}>서울 기준 · 추적 거부(DNT/GPC)·봇·미리보기 제외</span>
    </p>
    {failed || !s ? <p role="alert" style={{ color: "#a00" }}>통계를 불러오지 못했어요. 마이그레이션 적용 여부를 확인하고 잠시 후 새로고침해주세요.</p> : <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "0.75rem" }}>
        {[
          ["순방문자", num(s.totals.visitors), s.exact ? "" : "일별 합계(중복 포함)"],
          ["세션", num(s.totals.sessions), s.exact ? "" : "일별 합계"],
          ["페이지뷰", num(s.totals.pageViews), ""],
          ["행사 조회", num(s.totals.eventViews), ""],
          ["외부 링크 클릭", num(s.totals.outbound), since],
          ["전환율", pct(s.totals.outboundSessions, s.totals.eventViewSessions), "외부 클릭 세션 / 행사 조회 세션"],
        ].map(([label, value, note]) => <div key={label} style={{ border: "1px solid #eee", borderRadius: "6px", padding: "0.75rem" }}>
          <div style={{ ...muted, fontSize: "0.8rem" }}>{label}</div>
          <div style={{ fontSize: "1.3rem", fontWeight: 700 }}>{value}</div>
          {note && <div style={{ ...muted, fontSize: "0.7rem" }}>{note}</div>}
        </div>)}
      </div>

      <Block title="일별 추이" note="막대 = 페이지뷰">
        <div style={{ maxHeight: "320px", overflowY: "auto" }}>
          <table style={table}>
            <thead><tr style={head}><th style={cell}>날짜</th><th style={cell}></th><th style={cell}>방문자</th><th style={cell}>페이지뷰</th><th style={cell}>행사 조회</th><th style={cell}>외부 클릭</th></tr></thead>
            <tbody>{[...s.daily].reverse().map((d) => <tr key={d.date} style={row}>
              <td style={{ ...cell, whiteSpace: "nowrap" }}>{d.date.slice(5)}</td>
              <td style={{ ...cell, width: "35%" }}><div style={{ background: "#dbe6fb", height: "0.7rem", width: `${d.pageViews / maxDaily * 100}%`, borderRadius: "2px" }} /></td>
              <td style={cell}>{num(d.visitors)}</td><td style={cell}>{num(d.pageViews)}</td><td style={cell}>{num(d.eventViews)}</td><td style={cell}>{num(d.outbound)}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </Block>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", columnGap: "2rem" }}>
        {pages && <Block title="페이지별" note="페이지뷰 · 교회는 2026-12-17부터 집계">
          <Bars rows={pages.map((p) => ({ key: p.path, label: <>{pageLabel(p.path)} <span style={muted}>방문자 {num(p.visitors)}</span></>, value: p.pageViews }))} />
        </Block>}
        <Block title="방문자 국가" note={`페이지뷰 기준 · ${since}`}>
          <Bars rows={s.visitorCountries.map((c) => ({ key: c.code ?? "?", label: c.code ? <>{countryName(c.code, "ko")} <span style={muted}>{c.code}</span></> : <span style={muted}>알 수 없음</span>, value: c.pageViews }))} />
        </Block>
        <Block title="기기" note={`페이지뷰 기준 · ${since}`}>
          <Bars rows={s.devices.map((d) => ({ key: d.device ?? "?", label: d.device ? DEVICE_LABELS[d.device] ?? d.device : <span style={muted}>알 수 없음</span>, value: d.pageViews }))} />
        </Block>
        <Block title="언어" note="페이지뷰 기준">
          <Bars rows={s.locales.map((l) => ({ key: l.locale, label: LOCALE_LABELS[l.locale] ?? l.locale, value: l.pageViews }))} />
        </Block>
        <Block title="보고 있는 나라" note="페이지뷰 + 행사 조회">
          <Bars rows={s.contentCountries.map((c) => ({ key: c.code, label: isCountryCode(c.code) ? countries[c.code].name : c.code, value: c.pageViews + c.eventViews }))} />
        </Block>
        <Block title="유입 경로" note="세션 기준 · 상위 10">
          <Bars rows={s.referrers.map((r) => ({ key: r.host || "direct", label: r.host || <span style={muted}>직접 방문</span>, value: r.sessions }))} />
        </Block>
        <Block title="외부 링크 클릭" note={since}>
          <Bars rows={s.links.map((l) => ({ key: `${l.type}:${l.service ?? ""}`, label: <>{LINK_LABELS[l.type] ?? l.type}{l.service && <span style={muted}> · {SERVICE_LABELS[l.service] ?? l.service}</span>}</>, value: l.clicks }))} />
        </Block>
      </div>

      <Block title="인기 행사" note="상위 20">
        {s.topEvents.length === 0 ? <Empty /> : <table style={table}>
          <thead><tr style={head}><th style={cell}>#</th><th style={cell}>행사</th><th style={cell}>조회</th><th style={cell}>외부 클릭</th><th style={cell}>클릭률</th></tr></thead>
          <tbody>{s.topEvents.map((e, index) => <tr key={e.id} style={row}>
            <td style={cell}>{index + 1}</td>
            <td style={cell}><Link href={`${countries[isCountryCode(e.countryCode) ? e.countryCode : "kr"].path}?event=${e.id}`} target="_blank" style={{ color: "#1a56db" }}>{e.title}</Link></td>
            <td style={cell}>{num(e.views)}</td><td style={cell}>{num(e.outbound)}</td><td style={cell}>{pct(e.outbound, e.views)}</td>
          </tr>)}</tbody>
        </table>}
      </Block>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", columnGap: "2rem" }}>
        <Block title="검색어" note={`세션 기준 · 상위 20 · ${since}`}>
          {s.searches.length === 0 ? <Empty /> : <table style={table}>
            <thead><tr style={head}><th style={cell}>검색어</th><th style={cell}>세션</th><th style={cell}>평균 결과</th></tr></thead>
            <tbody>{s.searches.map((q) => <tr key={q.query} style={row}><td style={cell}>{q.query}</td><td style={cell}>{num(q.sessions)}</td><td style={{ ...cell, color: q.avgResults === 0 ? "#c00" : undefined }}>{q.avgResults ?? "—"}</td></tr>)}</tbody>
          </table>}
        </Block>
        <Block title="결과 0건 검색어" note="찾는데 없는 행사·지역">
          {s.zeroSearches.length === 0 ? <Empty /> : <table style={table}>
            <thead><tr style={head}><th style={cell}>검색어</th><th style={cell}>세션</th></tr></thead>
            <tbody>{s.zeroSearches.map((q) => <tr key={q.query} style={row}><td style={cell}>{q.query}</td><td style={cell}>{num(q.sessions)}</td></tr>)}</tbody>
          </table>}
          {/* Picks shown on empty result pages (.omc/plans/zero-result-suggestions.md). Missing before 202611300001. */}
          {s.suggestions && <p style={{ margin: "0.75rem 0 0", fontSize: "0.8rem", color: "#555" }}>
            0건 검색 세션 {num(s.suggestions.zeroSearchSessions)} · 추천 클릭 세션 {num(s.suggestions.clickedSessions)}
            {s.suggestions.zeroSearchSessions > 0 && <> (클릭률 {Math.round(s.suggestions.clickedSessions / s.suggestions.zeroSearchSessions * 100)}%)</>}
          </p>}
          {s.picks && <p style={{ margin: "0.4rem 0 0", fontSize: "0.8rem", color: "#555" }}>
            추천 줄·넘겨보기·다트에서 연 세션: 지금 가기 좋은 {num(s.picks.now ?? 0)} · 실시간 HOT {num(s.picks.popular ?? 0)} · 포스터 넘겨보기 {num(s.picks.swipe ?? 0)} · 다트 {num(s.picks.dart ?? 0)}
            {s.totals.sessions > 0 && <> (전체 세션 대비 {Math.round(((s.picks.now ?? 0) + (s.picks.popular ?? 0) + (s.picks.swipe ?? 0) + (s.picks.dart ?? 0)) / s.totals.sessions * 100)}%)</>}
          </p>}
        </Block>
      </div>

      <Block title="여행·퀴즈 유입과 행동" note="조회수와 각 행동별 세션 수 · 클릭은 시도 기준">
        <div style={{ overflowX: "auto" }}><table style={table}>
          <thead><tr style={head}><th style={cell}>페이지</th><th style={cell}>조회</th><th style={cell}>시작</th><th style={cell}>공유 시도</th><th style={cell}>축제 연결</th><th style={cell}>교회 연결</th><th style={cell}>추천 완료</th><th style={cell}>길찾기 클릭</th></tr></thead>
          <tbody>{["trip-finder","birthday-festivals","weekend-pick","country-quiz","bible-quiz","today-in-history"].map(slug => {
            const path = "/play/" + slug;
            const counter = (action: string) => s.filters.find(f => f.key === "play" && f.value === slug + "-" + action)?.sessions ?? 0;
            return <tr style={row} key={slug}><td style={cell}><Link href={path} target="_blank">{pageLabel(path)}</Link></td><td style={cell}>{pages ? num(pages.find(p => p.path === path)?.pageViews ?? 0) : "—"}</td><td style={cell}>{num(counter("start"))}</td><td style={cell}>{num(counter("share"))}</td><td style={cell}>{num(counter("festival"))}</td><td style={cell}>{num(counter("church"))}</td><td style={cell}>{slug === "trip-finder" ? num(counter("complete")) : "—"}</td><td style={cell}>{slug === "trip-finder" ? num(counter("directions")) : "—"}</td></tr>;
          })}</tbody>
        </table></div>
        <p style={{...muted,fontSize:"0.75rem"}}>날짜·답·점수는 기록하지 않습니다. 운영 반영 이후부터 집계하며, 방문자/행동의 집계 단위가 달라 단순히 나눈 값은 전환율이 아닙니다.</p>
      </Block>
      <Block title="필터 사용" note={`값별 사용 세션 · ${since}`}>
        {s.filters.filter(f => f.key !== "play").length === 0 ? <Empty /> : <table style={table}>
          <thead><tr style={head}><th style={cell}>항목</th><th style={cell}>값</th><th style={cell}>세션</th></tr></thead>
          <tbody>{s.filters.filter(f => f.key !== "play").map((f) => <tr key={`${f.key}:${f.value}`} style={row}><td style={cell}>{FILTER_LABELS[f.key] ?? f.key}</td><td style={cell}>{f.value}</td><td style={cell}>{num(f.sessions)}</td></tr>)}</tbody>
        </table>}
      </Block>
    </>}
  </section>;
}
