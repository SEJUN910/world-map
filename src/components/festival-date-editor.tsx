"use client";
// A major festival's dates, set by any Google member (202612190003_festival_date_edits.sql):
// the change applies at once and goes into the admin's log. Shown in the event detail of a
// festival's own row (source major_festival) only; imported events keep their feed's dates.
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { editFestivalDatesAction } from "@/app/actions/festival-dates";
import { safeAuthReturn } from "@/lib/auth";
import { eventPath, type FestivalEvent } from "@/lib/events";
import { useAccount } from "./account-provider";
import { AccountDialog } from "./account-control";
import { useTranslations } from "./language-provider";

export function FestivalDateEditor({ event }: { event: FestivalEvent }) {
  const { t } = useTranslations();
  const router = useRouter();
  const { account } = useAccount();
  const member = !!account && !account.anonymous;
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(event.dateApproximate ? "" : event.startDate ?? "");
  const [end, setEnd] = useState(event.dateApproximate ? "" : event.endDate ?? "");
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [login, setLogin] = useState<string | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  if (event.sourceName !== "major_festival") return null;

  function toggle() {
    if (!member) { setLogin(safeAuthReturn(eventPath(event))); return; }
    setOpen((value) => !value); setNotice(null);
  }
  async function submit(form: React.FormEvent) {
    form.preventDefault();
    if (busy) return;
    setBusy(true); setNotice(null);
    const result = await editFestivalDatesAction(event.id, start, end || start, source).catch(() => ({ error: "날짜를 저장하지 못했어요. 잠시 후 다시 시도해주세요." }));
    setBusy(false);
    if ("error" in result) { setNotice({ text: result.error, error: true }); return; }
    setNotice({ text: "날짜를 고쳤어요. 고마워요!" });
    setOpen(false);
    router.refresh();
  }
  return <div className="festival-dates">
    <button ref={opener} type="button" className="share-event__button" aria-expanded={open} onClick={toggle}>
      {event.dateApproximate ? t("날짜 알려주기") : t("날짜 고치기")}
    </button>
    {open && <form className="festival-dates__form" onSubmit={submit}>
      <p>{event.dateApproximate ? t("올해 날짜가 발표됐나요? 알고 있으면 넣어주세요. 바로 반영돼요.") : t("날짜가 틀렸으면 고쳐주세요. 바로 반영돼요.")}</p>
      <label>{t("시작일")}<input type="date" value={start} required onChange={(change) => setStart(change.target.value)} /></label>
      <label>{t("종료일")}<input type="date" value={end} min={start || undefined} onChange={(change) => setEnd(change.target.value)} /></label>
      <label className="festival-dates__source">{t("근거 링크 (선택)")}<input type="url" inputMode="url" placeholder="https://" maxLength={500} value={source} onChange={(change) => setSource(change.target.value)} /></label>
      <button type="submit" disabled={busy || !start}>{busy ? t("저장 중…") : t("저장")}</button>
    </form>}
    {notice && <p className={notice.error ? "festival-dates__error" : "festival-dates__done"} role={notice.error ? "alert" : "status"}>{t(notice.text)}</p>}
    {login && <AccountDialog opener={opener} next={login} intro={t("Google로 로그인하면 축제 날짜를 알려주거나 고칠 수 있어요. 처음이면 자동으로 가입됩니다.")} onClose={() => setLogin(null)} />}
  </div>;
}
