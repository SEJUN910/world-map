"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { submitChurchRequestAction } from "@/app/actions/churches";
import { DENOMINATIONS, DENOMINATION_LABELS, REQUESTER_ROLES, ROLE_LABELS, type Church, type ChurchCountry, type Denomination } from "@/lib/churches";
import { AddressSearch } from "./address-search";
import { EventMap } from "./event-map";
import { useTranslations } from "./language-provider";

type Point = { latitude: number; longitude: number };

// "우리 교회 등록하기" / "정보 수정 요청" (Google members). Nothing is public until an
// admin approves it; the requester sees the result under 내 계정 › 교회 요청.
export function ChurchRequestDialog({ country, church, opener, onClose }: {
  country: ChurchCountry; church: Church | null; opener: React.RefObject<HTMLElement | null>; onClose: () => void;
}) {
  const { t } = useTranslations();
  const dialog = useRef<HTMLDialogElement | null>(null);
  const first = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState(church?.name ?? "");
  const [denomination, setDenomination] = useState<Denomination | "">(church?.denomination ?? "");
  const [address, setAddress] = useState(church?.address ?? "");
  const [region, setRegion] = useState(church?.region ?? "");
  const [point, setPoint] = useState<Point | null>(church ? { latitude: church.latitude, longitude: church.longitude } : null);
  const [website, setWebsite] = useState(church?.website ?? "");
  const [phone, setPhone] = useState(church?.phone ?? "");
  const [serviceTimes, setServiceTimes] = useState(church?.serviceTimes ?? "");
  const [role, setRole] = useState<(typeof REQUESTER_ROLES)[number]>("member");
  const [note, setNote] = useState("");
  const [mapOpen, setMapOpen] = useState(!!church);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useLayoutEffect(() => {
    const element = dialog.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element.showModal();
    first.current?.focus();
    const back = opener.current;
    return () => { if (element.open) element.close(); document.body.style.overflow = overflow; if (back?.isConnected) back.focus(); };
  }, [opener]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (sending) return;
    if (!point) { setError(t("주소를 검색해서 위치를 골라주세요.")); return; }
    setSending(true); setError("");
    const answer = await submitChurchRequestAction({
      kind: church ? "edit" : "new", churchId: church?.id ?? null, country, name, denomination: denomination || null,
      latitude: point.latitude, longitude: point.longitude, address: address.trim() || church?.address || "", region,
      website, phone, serviceTimes, role, note,
    }).catch(() => ({ error: "요청을 보내지 못했어요. 잠시 후 다시 시도해주세요." }));
    setSending(false);
    if ("error" in answer) { setError(t(answer.error)); return; }
    setDone(true);
  }

  const title = church ? t("교회 정보 수정 요청") : t("우리 교회 등록하기");
  return <dialog ref={dialog} className="church-dialog" aria-labelledby="church-dialog-title"
    onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="church-dialog__panel">
      <button type="button" className="church-dialog__close" aria-label={t("닫기")} onClick={onClose}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      </button>
      <h2 id="church-dialog-title">{title}</h2>
      {done ? <div className="church-dialog__done" role="status">
        <p>{t("요청을 보냈어요. 운영자가 확인한 뒤 지도에 반영돼요.")}</p>
        <p>{t("결과는 내 계정 › 교회 요청에서 볼 수 있어요.")}</p>
        <button type="button" className="church-dialog__submit" onClick={onClose}>{t("확인")}</button>
      </div> : <form onSubmit={send} className="church-form">
        <p className="church-form__intro">{church ? t("바뀐 내용만 고쳐서 보내주세요. 문을 닫은 교회라면 메모에 적어주세요.") : t("공개 지도에 없는 교회를 알려주세요. 운영자가 확인한 뒤 지도에 올려요.")}</p>
        <label>{t("교회 이름")} <span className="church-form__required">*</span>
          <input ref={first} value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required autoComplete="organization" />
        </label>
        <label>{t("교단")}
          <select value={denomination} onChange={(event) => setDenomination(event.target.value as Denomination | "")}>
            <option value="">{t("모름 / 고르지 않음")}</option>
            {DENOMINATIONS.map((value) => <option key={value} value={value}>{t(DENOMINATION_LABELS[value])}</option>)}
          </select>
        </label>
        <div className="church-form__field">
          <span>{t("주소")}{!church && <> <span className="church-form__required">*</span></>}</span>
          <AddressSearch country={country} value={address} onChange={setAddress} onSelect={(result) => {
            setAddress(result.address); setRegion(result.region || region); setPoint({ latitude: result.latitude, longitude: result.longitude }); setError("");
            if (result.approximate) setMapOpen(true);
          }} />
          <details className="location-adjust" open={mapOpen} onToggle={(event) => setMapOpen(event.currentTarget.open)}>
            <summary>{point ? t("지도로 위치 확인·수정") : t("위치 직접 지정하기")}</summary>
            {mapOpen && <EventMap country={country} point={point} onPick={(value) => { setPoint(value); setError(""); }} />}
          </details>
        </div>
        <label>{t("예배 시간")}
          <textarea value={serviceTimes} onChange={(event) => setServiceTimes(event.target.value)} maxLength={500} rows={2} placeholder={t("예: 주일 11:00, 수요 19:30")} />
        </label>
        <div className="church-form__row">
          <label>{t("웹사이트")}<input type="url" inputMode="url" value={website} onChange={(event) => setWebsite(event.target.value)} maxLength={500} placeholder="https://" /></label>
          <label>{t("전화")}<input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={40} /></label>
        </div>
        <label>{t("교회와의 관계")} <span className="church-form__required">*</span>
          <select value={role} onChange={(event) => setRole(event.target.value as (typeof REQUESTER_ROLES)[number])}>
            {REQUESTER_ROLES.map((value) => <option key={value} value={value}>{t(ROLE_LABELS[value])}</option>)}
          </select>
        </label>
        <label>{t("운영자에게 메모")}
          <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={2} />
        </label>
        <p className="church-form__privacy">{t("보낸 사람 정보는 공개되지 않아요. 교회 정보만 지도에 올라가요.")}</p>
        {error && <p className="church-form__error" role="alert">{error}</p>}
        <button type="submit" className="church-dialog__submit" disabled={sending}>{sending ? t("보내는 중…") : t("요청 보내기")}</button>
      </form>}
    </div>
  </dialog>;
}
