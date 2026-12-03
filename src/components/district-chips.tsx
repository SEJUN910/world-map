"use client";
import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "./language-provider";

// "동네별로 보기": the 시·군·구 of a 시·도, most events first (.omc/plans/district-pages.md).
// Every district is a real link (search engines follow them); past the first few they are
// folded behind "더 보기" until opened. The current district always stays visible.
const SHOWN = 8;
export function DistrictChips({ regionName, districts, current, showCounts, allHref, hrefFor }: {
  regionName: string; districts: { name: string; count: number }[]; current: string; showCounts: boolean;
  allHref: string; hrefFor: (district: string) => string;
}) {
  const { t, locale } = useTranslations();
  const [open, setOpen] = useState(false);
  return <nav className="district-chips" aria-label={t("동네별로 보기")}>
    <h2 className="district-chips__title">{t("동네별로 보기")}</h2>
    <ul className="district-chips__list" id="district-chips-list">
      {current && <li><Link className="district-chip district-chip--all" href={allHref}>{t("{region} 전체", { region: regionName })}</Link></li>}
      {districts.map((district, index) => <li key={district.name} hidden={!open && index >= SHOWN && district.name !== current}>
        <Link className="district-chip" href={hrefFor(district.name)} aria-current={district.name === current ? "page" : undefined}>
          {district.name}{showCounts && <small><span className="visually-hidden">, </span>{t("{count}개", { count: district.count.toLocaleString(locale) })}</small>}
        </Link>
      </li>)}
      {districts.length > SHOWN && <li><button type="button" className="district-chip district-chip--more" aria-expanded={open} aria-controls="district-chips-list" onClick={() => setOpen((value) => !value)}>{t(open ? "접기" : "더 보기")}</button></li>}
    </ul>
  </nav>;
}
