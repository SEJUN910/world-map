import { cache } from "react";
import { FestivalCalendar } from "@/components/festival-calendar";
import { GuideLink } from "@/components/reading-guide";
import { notFound } from "next/navigation";
import { countries, COUNTRY_CODES, countryByPath, type CountryCode } from "@/lib/countries";
import { publicClient } from "@/lib/event-repository";
import { eventDate, eventPath, todayInCountry } from "@/lib/events";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { brandName, breadcrumbJsonLd, localizedPath, pageMetadata } from "@/lib/seo";
import { StructuredData } from "@/components/structured-data";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ country: string }> };
type Listing = {
  id: string; title: string; region: string; start_date: string | null;
  end_date: string | null; date_approximate: boolean; event_status: string;
};

// Select just the public fields needed by the calendar. Stable ordering keeps
// consecutive PostgREST ranges disjoint, including events with unknown dates.
const calendar = cache(async (code: CountryCode) => {
  const today = todayInCountry(code);
  const client = publicClient();
  const groups = new Map<string, Listing[]>();
  const seen = new Set<string>();
  const size = 1000;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await client.from("events")
      .select("id,title,region,start_date,end_date,date_approximate,event_status")
      .eq("publication_status", "published").eq("country_code", code)
      .or("end_date.is.null,end_date.gte." + today)
      .order("start_date", { nullsFirst: false }).order("id")
      .range(offset, offset + size - 1);
    if (error || !data) throw Error("Could not load festival calendar");
    for (const event of data as Listing[]) {
      if (seen.has(event.id)) continue;
      seen.add(event.id);
      const key = event.start_date?.slice(0, 7) || "undated";
      const group = groups.get(key) ?? [];
      group.push(event);
      groups.set(key, group);
    }
    if (data.length < size) break;
  }
  return { groups, count: seen.size, today };
});

async function view({ params }: Props) {
  const [route, locale, t] = await Promise.all([params, getLocale(), getTranslations()]);
  const code = countryByPath("/" + route.country);
  if (!code) notFound();
  const { groups, count, today } = await calendar(code);
  const country = t(countries[code].name);
  const path = "/festivals" + countries[code].path;
  const title = t("{country} 축제·행사 일정", { country });
  const description = t("{country}에서 열리는 축제와 행사를 시작 월별로 모았습니다. 날짜와 지역을 비교하고 행사명을 눌러 장소와 상세 정보를 확인하세요.", { country });
  return { code, locale, t, country, path, title, description, groups, count, today };
}

export async function generateMetadata(props: Props) {
  const { locale, path, title, description, count } = await view(props);
  return pageMetadata({ locale, path, title, description, noindex: count === 0 });
}

export default async function CalendarPage(props: Props) {
  const { code, locale, t, country, path, title, description, groups, count, today } = await view(props);
  return <main id="main" className="reader-page">
    <StructuredData value={breadcrumbJsonLd([{ name: brandName(locale), path: "/" },
      { name: country, path: countries[code].path }, { name: title, path }], locale)} />
    <header>
      <a href={localizedPath(countries[code].path, locale)}>← {t("지도에서 보기")}</a>
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
    <nav className="calendar-countries" aria-label={t("나라별 일정")}>
      <a href={localizedPath("/festivals", locale)}>{{ ko: "축제 특집 검색", en: "Find festival guides", "zh-TW": "搜尋節慶專題" }[locale]} →</a>
      {COUNTRY_CODES.map(key => <a key={key} aria-current={code === key ? "page" : undefined}
        href={localizedPath("/festivals" + countries[key].path, locale)}>{t(countries[key].name)}</a>)}
    </nav>
    <GuideLink parent={path} locale={locale} />
    {!count && <p>{t("조건에 맞는 기록이 없어요.")}</p>}
    {count > 0 && <FestivalCalendar key={code} locale={locale} groups={Array.from(groups, ([month, rows]) => ({
      month, rows: rows.map(row => ({
        title: row.title, region: row.region,
        href: localizedPath(eventPath({ countryCode: code, id: row.id }), locale),
        date: [t(eventDate({ id: row.id, startDate: row.start_date, endDate: row.end_date, dateApproximate: row.date_approximate })),
          row.date_approximate && t("날짜 발표 전"),
          row.event_status === "cancelled" && t("취소된 행사입니다."),
          row.event_status === "postponed" && t("연기된 행사입니다.")].filter(Boolean).join(" · "),
        suggest: !!row.start_date && (row.end_date ?? row.start_date) >= today &&
          !row.date_approximate && row.event_status === "scheduled",
      })),
    }))} />}
  </main>;
}
