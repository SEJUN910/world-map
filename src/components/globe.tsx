"use client";
import { SiteLinks } from "./site-links";
import Link from "next/link";
import { useTranslations } from "@/components/language-provider";
import { CHURCH_HOME } from "@/lib/churches";
import { localizedPath } from "@/lib/seo";

import { COUNTRY_CODES, countries, isCountryCode, type CountryCode } from "@/lib/countries";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { EventMap, type EventMapPoint } from "./event-map";
import { CountryRequestDialog } from "./country-request-dialog";
import { EventCreateButton } from "./event-create-button";
import { TripFinder } from "./trip-finder";

// Value of the last option in the country select; it opens the request dialog instead of navigating.
const REQUEST_OPTION = "__request__";

export function Globe({ points }: { points: EventMapPoint[] }) {
  const { t, locale } = useTranslations();
  const router = useRouter();
  const focusCountry = useRef<((country: CountryCode) => void) | null>(null);
  const destination = useRef("/korea");
  const started = useRef(false);
  const [navigating, setNavigating] = useState<CountryCode | null>(null);
  // Which control opened the request dialog, so focus returns there.
  const [requesting, setRequesting] = useState<"" | "select" | "dock">("");
  const select = useRef<HTMLSelectElement>(null);
  const requestButton = useRef<HTMLButtonElement>(null);
  const [mapReady, setMapReady] = useState(false);
  // Events per country for the phone shortcuts ("대한민국 806").
  const counts = new Map<CountryCode, number>();
  for (const point of points) { const code = point.countryCode || "kr"; counts.set(code, (counts.get(code) || 0) + 1); }

  // The select and a click on the globe share one handoff, so only the first choice wins.
  function go(code: CountryCode) {
    if (started.current) return;
    destination.current = countries[code].path;
    router.prefetch(destination.current);
    if (!focusCountry.current) return router.push(destination.current);
    started.current = true;
    setNavigating(code);
    focusCountry.current(code);
  }

  // LukeMap Church was only behind the wordmark's menu; this says it exists (a corner card on
  // a computer, a row in the phone dock).
  const church = <Link className="home-church" href={localizedPath(CHURCH_HOME, locale)}>
    <svg className="home-church__icon" viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="M12 2v4M10 4h4M12 6l-6 5v10h12V11l-6-5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /><path d="M10 21v-4a2 2 0 0 1 4 0v4" stroke="currentColor" strokeWidth="1.6" /></svg>
    <span><strong>LukeMap Church</strong><small>{t("나라별 교회 역사와 교회 지도")}</small></span>
    <svg className="home-church__go" viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="m9 6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
  </Link>;

  return (
    <>
      <select
        ref={select}
        className="home-country-select"
        aria-label={t("나라 선택")}
        value={navigating || ""}
        disabled={!!navigating}
        onChange={(event) => {
          if (event.target.value === REQUEST_OPTION) setRequesting("select");
          else if (isCountryCode(event.target.value)) go(event.target.value);
        }}
      >
        <option value="" disabled>{t("나라 선택")}</option>
        {COUNTRY_CODES.map((code) => <option key={code} value={code}>{t(countries[code].name)}</option>)}
        <option value={REQUEST_OPTION}>{t("+ 다른 나라 요청하기…")}</option>
      </select>
      {requesting && <CountryRequestDialog opener={requesting === "dock" ? requestButton : select} onDismiss={() => setRequesting("")} />}
      <p className="visually-hidden" role="status">{navigating ? t("{country} 지도로 이동 중…", { country: t(countries[navigating].name) }) : ""}</p>
      <div className="home-globe">
        {/* Shown until the globe draws (seconds on a first visit), instead of a blank page. */}
        {!mapReady && <div className="home-globe__placeholder" aria-hidden="true"><span /><p>{t("지도 불러오는 중…")}</p></div>}
        <EventMap
          points={points}
          overview
          onReady={(focus) => { focusCountry.current = focus; setMapReady(true); }}
          onCountryFocused={() => router.push(destination.current)}
          onCountryClick={go}
        />
      </div>
      <div className="home-church-corner"><Link className="home-quiz-entry" href={localizedPath("/play/trip-finder",locale)}><span><strong>{{ko:"여행 취향 테스트",en:"Travel style test","zh-TW":"旅行偏好測驗"}[locale]}</strong><small>{{ko:"나에게 맞는 여행지 찾기",en:"Find places that suit you","zh-TW":"尋找適合你的旅行地點"}[locale]}</small></span><span aria-hidden="true">→</span></Link><TripFinder />{church}</div>
      <div className="home-site-links"><SiteLinks /></div>
      {/* Phones: what this is, one tap to a country, and a labelled add button. */}
      <section className="home-dock" aria-label={t("나라 선택")}>
        <div className="home-dock__heading"><h2>{t("지도로 만나는 우리 동네 행사")}</h2><Link className="home-play-entry" href={localizedPath("/play/trip-finder",locale)}>{{ko:"여행 취향 테스트",en:"Travel style test", "zh-TW":"旅行偏好測驗"}[locale]}</Link></div>
        <p>{t("작은 동네 행사부터 지역 축제까지")}</p>
        <div className="home-dock__countries">
          {COUNTRY_CODES.map((code) => <button key={code} type="button" disabled={!!navigating} onClick={() => go(code)}>
            <strong>{t(countries[code].name)}</strong>{!!counts.get(code) && <small>{counts.get(code)}</small>}
          </button>)}
          <button ref={requestButton} type="button" className="home-dock__request" onClick={() => setRequesting("dock")}>{t("다른 나라 요청")}</button>
        </div>
        {/* Two side by side, so the globe keeps its height. */}
        <div className="home-dock__links"><TripFinder className="home-trip--dock" />{church}</div>
        <EventCreateButton className="button home-dock__add">{t("＋ 행사 올리기")}</EventCreateButton>
        <SiteLinks />
      </section>
    </>
  );
}
