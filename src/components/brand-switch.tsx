"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { CHURCH_HOME, churchBrand } from "@/lib/churches";
import { localizedPath } from "@/lib/seo";
import { COMMUNITY_BRAND } from "@/lib/shop";
import { useTranslations } from "./language-provider";
import { SiteLinks } from "./site-links";

// The wordmark opens a small menu: 루크맵 (events) or 루크맵 처치 (churches)
// (.omc/plans/christian-map.md). It closes on a pick, a tap outside it or Escape.
export function BrandSwitch({ current }: { current: "events" | "church" | "community" }) {
  const { t, locale } = useTranslations();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
  const button = useRef<HTMLButtonElement | null>(null);
  const menu = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); button.current?.focus(); } };
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("pointerdown", outside, true); window.removeEventListener("keydown", key); };
  }, [open]);
  const items = [
    { key: "events", href: localizedPath("/", locale), name: "LukeMap", note: t("축제와 동네 행사") },
    { key: "church", href: localizedPath(CHURCH_HOME, locale), name: "LukeMap Church", note: t("나라별 교회 역사와 교회 지도") },
    { key: "community", href: localizedPath("/community", locale), name: COMMUNITY_BRAND[locale], note: t("블로그와 추천 쇼핑") },
  ] as const;
  return <div ref={root} className="brand-switch">
    <button ref={button} type="button" className="home-wordmark brand-switch__button" aria-expanded={open} aria-controls={menu}
      aria-label={t("{brand} · 서비스 바꾸기", { brand: current === "church" ? churchBrand(locale) : current === "community" ? COMMUNITY_BRAND[locale] : t("루크맵") })} onClick={() => setOpen((value) => !value)}>
      LukeMap{current === "church" && <span className="brand-switch__church">Church</span>}{current === "community" && <span className="brand-switch__church">LookPick</span>}<span className="home-brand-mark" aria-hidden="true">✳</span>
      <svg className="brand-switch__caret" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
    <ul hidden={!open} id={menu} className="brand-switch__menu">
      {items.map((item) => <li key={item.key}>
        <Link href={item.href} aria-current={item.key === current ? "page" : undefined} onClick={() => setOpen(false)}>
          <strong>{item.name}</strong><span>{item.note}</span>
          {item.key === current && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 12 5 5 9-10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
        </Link>
      </li>)}
      <li><SiteLinks /></li>
    </ul>
  </div>;
}
