import { mapEntries, oldTestament, paulGuide, stopHash } from "@/lib/journey-index";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/seo";
import { GuideLink } from "./reading-guide";

export function JourneyLinks({ locale, current, maps: results }: { locale: Locale; current?: string; maps?: typeof mapEntries }) {
  const maps = (results ?? mapEntries).filter(j => j.slug !== current);
  const compare = current !== "paul" && maps.some(j => j.slug.startsWith("paul-"));
  const groups = [
    { title: { ko: "구약", en: "Old Testament", "zh-TW": "舊約" },
      entries: oldTestament.flatMap(slug => maps.filter(j => j.slug === slug)) },
    { title: { ko: "신약", en: "New Testament", "zh-TW": "新約" },
      entries: [...(compare ? [paulGuide] : []), ...maps.filter(j => j.stops[0].source.includes("/") && !oldTestament.includes(j.slug))] },
    { title: { ko: "교회사", en: "Church history", "zh-TW": "教會歷史" },
      entries: maps.filter(j => !j.stops[0].source.includes("/")) },
  ];
  return <section className="journey-links">
    <h2>{{ ko: "지도로 읽는 성경과 교회사", en: "Bible and church history maps", "zh-TW": "聖經與教會歷史地圖" }[locale]}</h2>
    <a className="guide-link" href={localizedPath("/church/journeys", locale)}>
      <strong>{{ ko: "인물이나 장소로 찾기", en: "Search by person or place", "zh-TW": "搜尋人物或地點" }[locale]}</strong> →
    </a>
    {groups.filter(g => g.entries.length).map(group => <div key={group.title.en}>
      <h3>{group.title[locale]}</h3>
      {group.entries.map(j => <a key={j.path} href={localizedPath(j.path, locale)}>{j.name[locale]} →</a>)}
    </div>)}
    {!results && <GuideLink parent="/church/journeys" locale={locale} />}
  </section>;
}

export function RelatedMaps({ locale, events }: { locale: Locale; events: string[] }) {
  return <>{mapEntries.map(journey => {
    const stops = journey.stops.map((s, index) => ({ ...s, index })).filter(s => events.includes(s.source));
    if (!stops.length) return null;
    return <div className="journey-context" key={journey.slug}>
      <strong>{journey.name[locale]}</strong>
      <div>{stops.map(stop => <a key={stop.index} href={localizedPath(journey.path, locale) + stopHash(stop.index)}>
        {stop.name[locale]} ↗
      </a>)}</div>
    </div>;
  })}{events.some(id => id === "kr-incheon-ewha" || id === "kr-manchuria-bible") &&
    <GuideLink parent="/church/journeys" locale={locale} />}</>;
}
