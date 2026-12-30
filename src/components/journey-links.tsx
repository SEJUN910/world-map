import { mapEntries, paulGuide, stopHash } from "@/lib/journey-index";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/seo";
import { GuideLink } from "./reading-guide";

export function JourneyLinks({ locale, current, maps: results }: { locale: Locale; current?: string; maps?: typeof mapEntries }) {
  const maps = results ?? mapEntries;
  const compare = current !== "paul" && maps.some(j => j.slug.startsWith("paul-"));
  return <section className="journey-links">
    <h2>{{ ko: "지도로 읽는 성경과 교회사", en: "Bible and church history maps", "zh-TW": "聖經與教會歷史地圖" }[locale]}</h2>
    <div>
      {compare && <a href={localizedPath(paulGuide.path, locale)}>{paulGuide.name[locale]} →</a>}
      {maps.filter(j => j.slug !== current).map(j =>
        <a key={j.slug} href={localizedPath(j.path, locale)}>{j.name[locale]} →</a>)}
    </div>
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
