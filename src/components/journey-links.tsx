import journeys from "../../content/church-history/journeys.json";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/seo";

export function JourneyLinks({ locale, current }: { locale: Locale; current?: string }) {
  return <section className="journey-links">
    <h2>{{ ko: "지도로 읽는 성경과 교회사", en: "Bible and church history maps", "zh-TW": "聖經與教會歷史地圖" }[locale]}</h2>
    <div>{journeys.filter(j => j.slug !== current).map(j =>
      <a key={j.slug} href={localizedPath("/church/journeys/" + j.slug, locale)}>{j.name[locale]} →</a>)}</div>
  </section>;
}
