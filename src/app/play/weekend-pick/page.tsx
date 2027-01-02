import { getLocale } from "@/lib/i18n/server";
import { localizedPath, pageMetadata } from "@/lib/seo";
import { festivalPlayCopy } from "@/lib/play-festivals-copy";
import { FestivalPlay } from "@/lib/play-festivals-client";
import { todayInCountry } from "@/lib/events";

const path = "/play/weekend-pick";
const mode = "weekend" as const;

export async function generateMetadata() {
  const locale = await getLocale();
  const t = festivalPlayCopy[locale];
  return pageMetadata({path, locale, title:t.weekendTitle, description:t.weekendDescription});
}
export default async function Page() {
  const locale = await getLocale(), t = festivalPlayCopy[locale];
  const [,month,day] = todayInCountry("kr").split("-").map(Number);
  return <main className="play-shell play-random" id="main" lang={locale}>
    <p className="play-random-back"><a href={localizedPath("/play",locale)}>‹ {t.hub}</a></p>
    <header><h1>{t.weekendTitle}</h1><p>{t.weekendDescription}</p></header>
    <FestivalPlay mode={mode} locale={locale} initialMonth={month} initialDay={day}/>
    <nav aria-label={t.guide} className="festival-play-links">
      <a className="play-link" href={localizedPath("/festivals",locale)}>{t.guide} →</a>
      <a className="play-link" href={localizedPath("/play/birthday-festivals",locale)}>{t.birthdayLabel} →</a>
    </nav>
  </main>;
}
