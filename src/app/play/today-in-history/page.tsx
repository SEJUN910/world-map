import type { Metadata } from "next";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { historyToday } from "@/lib/play-history";
import { copy } from "./copy";
import { HistoryCalendar } from "./history-calendar";
import styles from "./history.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ title: copy[locale].title, description: copy[locale].description, path: "/play/today-in-history", locale });
}

export default async function HistoryPage() {
  const locale = await getLocale();
  const t = copy[locale];
  return <main id="main" className={`play-shell ${styles.shell}`}>
    <header>
      <p className="play-kicker">{t.kicker}</p>
      <h1>{t.title}</h1>
      <p>{t.description}</p>
    </header>
    <HistoryCalendar locale={locale} initialDate={historyToday()} />
    <p className={styles.note}>{t.note}</p>
    <nav className={styles.nav} aria-label={t.all}>
      <a className="play-link" href={`/church/history?lang=${locale}`}>{t.all} →</a>
      <a className="play-link" href={`/church/journeys?lang=${locale}`}>{{ko:"성경 지도",en:"Bible maps","zh-TW":"聖經地圖"}[locale]} →</a>
    </nav>
  </main>;
}
