"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { COUNTRY_CODES, countries, isCountryCode, type CountryCode } from "@/lib/countries";
import { churchLayerKind } from "@/lib/churches";
import { validDate } from "@/lib/discovery-filters";
import { todayInCountry } from "@/lib/events";
import { localizedPath } from "@/lib/seo";
import { useTranslations } from "./language-provider";

function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/**
 * "여행 날짜로 찾기" on the home page: a country and the trip's dates open that country's map
 * with the dates chosen (?when=custom&from&to, shareable) and, where there is church data,
 * the church dots turned on (?churches=1).
 */
export function TripFinder({ className = "" }: { className?: string }) {
  const { t } = useTranslations();
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return <>
    <button ref={opener} type="button" className={`home-trip ${className}`.trim()} onClick={() => setOpen(true)}>
      <svg className="home-trip__icon" viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.6" /><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      <span><strong>{t("여행 날짜로 찾기")}</strong><small>{t("그 기간 축제와 근처 교회를 지도로")}</small></span>
      <svg className="home-trip__go" viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="m9 6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
    {open && <TripDialog opener={opener} onDismiss={() => setOpen(false)} />}
  </>;
}

function TripDialog({ opener, onDismiss }: { opener: React.RefObject<HTMLButtonElement | null>; onDismiss: () => void }) {
  const { t, locale } = useTranslations();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [country, setCountry] = useState<CountryCode>("kr");
  const [from, setFrom] = useState(() => todayInCountry("kr"));
  const [to, setTo] = useState(() => addDays(todayInCountry("kr"), 6));
  const [error, setError] = useState("");
  const [going, setGoing] = useState(false);

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => {
      if (element.open) element.close();
      if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
    };
  }, [opener]);

  const churches = churchLayerKind(country);
  return <dialog ref={dialog} className="country-request trip-dialog" aria-labelledby="trip-dialog-title"
    onCancel={(event) => { event.preventDefault(); onDismiss(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onDismiss(); }}>
    <form className="country-request__panel" onSubmit={(event) => {
      event.preventDefault();
      if (!validDate(from) || !validDate(to) || from > to) { setError(t("시작일과 종료일을 확인해주세요.")); return; }
      setError(""); setGoing(true);
      router.push(localizedPath(countries[country].path, locale, { when: "custom", from, to, churches: churches ? "1" : undefined }));
    }}>
      <h2 id="trip-dialog-title">{t("여행 날짜로 찾기")}</h2>
      <p className="country-request__lead">{t("나라와 여행 날짜를 고르면 그 기간에 열리는 축제를 지도에 보여 드려요.")}</p>
      <label className="trip-dialog__field">{t("나라")}
        <select value={country} onChange={(event) => { if (isCountryCode(event.target.value)) setCountry(event.target.value); }}>
          {COUNTRY_CODES.map((code) => <option key={code} value={code}>{t(countries[code].name)}</option>)}
        </select>
      </label>
      <div className="trip-dialog__dates">
        <label className="trip-dialog__field">{t("시작일")}<input type="date" value={from} required onChange={(event) => { setFrom(event.target.value); if (to < event.target.value) setTo(event.target.value); }} /></label>
        <label className="trip-dialog__field">{t("종료일")}<input type="date" value={to} min={from} required onChange={(event) => setTo(event.target.value)} /></label>
      </div>
      <p className="trip-dialog__note">{churches === "full" ? t("교회도 지도에 함께 보여요. 축제를 누르면 근처 교회가 나와요.")
        : churches === "dots" ? t("교회는 위치 점만 함께 보여요.")
        : t("이 나라는 아직 교회 정보가 없어 축제만 보여요.")}</p>
      <p className="country-request__status" role="alert">{error}</p>
      <div className="country-request__actions">
        <button type="button" onClick={onDismiss}>{t("닫기")}</button>
        <button type="submit" disabled={going}>{going ? t("이동 중…") : t("지도에서 보기")}</button>
      </div>
    </form>
  </dialog>;
}
