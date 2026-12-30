import { notFound } from "next/navigation";
import journeys from "../../../../../content/church-history/journeys.json";
import { BrandSwitch } from "@/components/brand-switch";
import { StructuredData } from "@/components/structured-data";
import { JourneyLinks } from "@/components/journey-links";
import { JourneyMap } from "@/components/journey-map";
import { paulGuide, stopHash } from "@/lib/journey-index";
import { historyPeople } from "@/lib/church-history";
import { CHURCH_HOME, churchBrand } from "@/lib/churches";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { breadcrumbJsonLd, localizedPath, pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

async function read({ params }: Props) {
  const [{ slug }, locale, t] = await Promise.all([params, getLocale(), getTranslations()]);
  const journey = journeys.find(row => row.slug === slug);
  if (!journey) notFound();
  return { journey, locale, t, path: "/church/journeys/" + slug, title: journey.name[locale] };
}

export async function generateMetadata(props: Props) {
  const { journey, locale, path, title } = await read(props);
  const label = journey.slug.startsWith("paul-") ? { ko: " 지도", en: " map", "zh-TW": "地圖" }[locale] : "";
  return pageMetadata({ title: title + label + " | " + churchBrand(locale), description: journey.intro[locale], locale, path, brand: churchBrand(locale) });
}

export default async function JourneyPage(props: Props) {
  const { journey, locale, t, path, title } = await read(props);
  const tr = (ko: string, en: string, zh: string) => ({ ko, en, "zh-TW": zh })[locale];
  const books: Record<string, string> = {
    genesis: tr("창세기", "Genesis", "創世記"),
    "1samuel": tr("사무엘상", "1 Samuel", "撒母耳記上"), "2samuel": tr("사무엘하", "2 Samuel", "撒母耳記下"),
    acts: tr("사도행전", "Acts", "使徒行傳"), mark: tr("마가복음", "Mark", "馬可福音"), luke: tr("누가복음", "Luke", "路加福音"),
    exodus: tr("출애굽기", "Exodus", "出埃及記"), numbers: tr("민수기", "Numbers", "民數記"),
    deuteronomy: tr("신명기", "Deuteronomy", "申命記"),
  };
  const bible = journey.stops[0].source.includes("/");
  const partial = journey.stops.some(s => s.lng === null);
  const points = journey.stops.map(stop => ({
    lng: stop.lng, lat: stop.lat, name: stop.name[locale], text: stop.text[locale],
    ref: bible ? books[stop.source.split("/")[0]] + " " + stop.ref : stop.ref,
  }));
  const crumbs = [{ name: churchBrand(locale), path: CHURCH_HOME }, { name: t("세계 개신교 연표"), path: "/church/history" }];
  return <main id="main" className="church-home history-story">
    <StructuredData value={breadcrumbJsonLd([...crumbs, { name: title, path }], locale)} />
    <header className="home-masthead church-home__masthead"><BrandSwitch current="church" /></header>
    <nav className="church-crumbs" aria-label={t("위치")}>
      {crumbs.map(c => <a key={c.path} href={localizedPath(c.path, locale)}>{c.name} › </a>)}
      <span aria-current="page">{title}</span>
    </nav>
    <article className="church-history" lang={locale}>
      <header className="story-intro"><h1>{title}</h1><p>{journey.intro[locale]}</p></header>
      {journey.slug.startsWith("paul-") && <a className="journey-compare" href={localizedPath(paulGuide.path, locale)}>
        {paulGuide.name[locale]} →
      </a>}
      <JourneyMap key={journey.slug} points={points} locale={locale} connect={bible && !partial} />
      {!partial && <p className="journey-note">{tr("현대 지도에 대략적인 위치를 표시했습니다.", "Locations are approximate on a modern map.", "現代地圖上的位置僅供參考。")}
        {bible && <> {tr("점선은 본문 순서이며 실제 이동 경로와 다를 수 있습니다.", "Dashed lines show narrative order. Actual paths may differ.", "虛線顯示經文順序，實際路線可能不同。")} <a href="https://www.openbible.info/geo/">OpenBible Geocoding</a></>}
      </p>}
      <ol className="journey-stops">{points.map((point, i) => {
        const stop = journey.stops[i];
        const { source } = stop;
        const url = bible ? "https://bible.usccb.org/bible/" + source : localizedPath("/church/history/" + source, locale);
        return <li key={i} id={"church-source-" + i}>
          <span className="church-timeline__year">{point.ref}</span>
          <h2>{point.name}</h2><p>{point.text}</p>
          <div><a href={stopHash(i)}>{point.lng === null ? tr("장면 보기", "View scene", "查看場景") : t("지도에서 보기")}</a>
            <a href={url}>{bible ? tr("성경 본문 (영문)", "Read in USCCB", "經文（英文）") : t("사건 해설 읽기")}</a>
            {"noteSource" in stop && stop.noteSource && <a href={"https://bible.usccb.org/bible/" + stop.noteSource}>
              {tr("홍해 지명 주석 (15:4)", "Note on the Red Sea (15:4)", "紅海地名註解（15:4）")}
            </a>}
            {"geo" in stop && stop.geo && <a href={stop.geo}>{tr("후보지 비교", "Compare proposed sites", "比較候選地點")} · OpenBible</a>}
            {!partial && <a href={"https://www.openstreetmap.org/?mlat=" + point.lat + "&mlon=" + point.lng + "#map=12/" + point.lat + "/" + point.lng}>OpenStreetMap</a>}
          </div>
          {!bible && <div>{tr("관련 인물", "Related people", "相關人物")}
            {historyPeople.filter(person => person.events.includes(source)).map(p =>
              <a key={p.slug} href={localizedPath(p.path, locale)}>{p.name[locale]}</a>)}</div>}
        </li>;
      })}</ol>
    </article>
    <JourneyLinks current={journey.slug} locale={locale} />
  </main>;
}
