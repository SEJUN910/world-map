import Link from "next/link";
import { countries, isCountryCode, type CountryCode } from "@/lib/countries";
import { todayInCountry } from "@/lib/events";

// "대표 축제 · 날짜 필요" (.omc/plans/major-festivals.md): the major festivals on the site, and
// which of them are still shown by their usual months because no dates are announced yet.
// Dates go into data/major-festivals/<country>.json (editions); the Monday sync applies them.
export type MajorFestivalRow = { id: string; title: string; country_code: string; start_date: string | null; end_date: string | null; official_url: string; date_approximate: boolean; source_name: string | null };

const SOON_DAYS = 60;
const cell = { padding: "0.5rem", verticalAlign: "top" } as const;
const months = (start: string | null, end: string | null) => !start ? "" : !end || start.slice(0, 7) === end.slice(0, 7) ? start.slice(0, 7).replace("-", ".") : `${start.slice(0, 7).replace("-", ".")} — ${end.slice(0, 7).replace("-", ".")}`;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** How pressing a missing date is: the usual months have begun, start within 60 days, or later. */
function urgency(row: MajorFestivalRow) {
  const today = todayInCountry(isCountryCode(row.country_code) ? row.country_code : "kr");
  if (!row.start_date) return { label: "", color: "#666", rank: 2 };
  if (row.start_date <= today) return { label: "예년 시기 시작됨", color: "#c00", rank: 0 };
  const days = daysBetween(today, row.start_date);
  return days <= SOON_DAYS ? { label: `D-${days}`, color: "#c25e00", rank: 1 } : { label: `${Math.ceil(days / 30)}개월 남음`, color: "#666", rank: 2 };
}

export function MajorFestivalsSection({ rows, failed }: { rows: MajorFestivalRow[] | null; failed: boolean }) {
  const list = rows ?? [];
  const needed = list.filter((row) => row.date_approximate)
    .map((row) => ({ row, when: urgency(row) }))
    .sort((a, b) => a.when.rank - b.when.rank || (a.row.start_date ?? "").localeCompare(b.row.start_date ?? ""));
  const byCountry = (Object.keys(countries) as CountryCode[]).map((code) => {
    const mine = list.filter((row) => row.country_code === code);
    return { code, total: mine.length, dated: mine.filter((row) => !row.date_approximate).length };
  }).filter((item) => item.total);
  return <section style={{ marginTop: "3rem" }}>
    <h2 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>대표 축제 · 날짜 필요 ({needed.length}개)</h2>
    {failed ? <p role="alert" style={{ color: "#a00" }}>대표 축제를 불러오지 못했어요.</p> : <>
      <p style={{ color: "#555", fontSize: "0.85rem", margin: "0 0 0.75rem" }}>
        {byCountry.map((item) => `${countries[item.code].name} ${item.total}개 중 ${item.dated}개 날짜 확정`).join(" · ") || "아직 대표 축제가 없어요."}
        <br />날짜가 아직 없어 예년 시기로 보이는 축제예요. 공식 사이트에서 날짜가 나오면 목록 파일(data/major-festivals)에 넣으면 다음 월요일 자동 갱신 때 반영돼요. 관광공사·대만 관광청 자료에 먼저 들어오면 저절로 바뀌어요.
      </p>
      {!needed.length ? <p style={{ color: "#666" }}>날짜가 필요한 축제가 없어요.</p>
        : <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #eee", textAlign: "left" }}>
              <th style={cell}>축제</th><th style={cell}>국가</th><th style={cell}>예년 시기</th><th style={cell}>남은 때</th><th style={cell}>확인할 곳</th>
            </tr>
          </thead>
          <tbody>
            {needed.map(({ row, when }) => <tr key={row.id} style={{ borderBottom: "1px solid #f0f0f0" }}>
              <td style={cell}><Link href={`${countries[isCountryCode(row.country_code) ? row.country_code : "kr"].path}?event=${row.id}`} target="_blank" style={{ color: "#1a56db" }}>{row.title}</Link></td>
              <td style={cell}>{row.country_code.toUpperCase()}</td>
              <td style={{ ...cell, whiteSpace: "nowrap" }}>{months(row.start_date, row.end_date)}</td>
              <td style={{ ...cell, color: when.color, fontWeight: when.rank < 2 ? 600 : 400, whiteSpace: "nowrap" }}>{when.label}</td>
              <td style={cell}>{row.official_url ? <a href={row.official_url} target="_blank" rel="noopener noreferrer" style={{ color: "#1a56db" }}>공식 사이트</a> : "—"}</td>
            </tr>)}
          </tbody>
        </table>}
    </>}
  </section>;
}
