"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import type { DiscoveryFilters } from "@/lib/discovery-filters";
import { EVENT_THEMES, isEventTheme, isSeasonTheme, themeIcon, type EventTheme } from "@/lib/event-themes";
import type { QuickCounts, QuickWhen } from "@/lib/explorer-page";
import { useTranslations } from "./language-provider";

export type PickKind = "now" | "popular";
const WHEN_CHIPS: { when: QuickWhen; icon: string; label: string }[] = [
  { when: "today", icon: "📅", label: "오늘" },
  { when: "weekend", icon: "🗓️", label: "이번 주말" },
  { when: "ending", icon: "⏳", label: "곧 끝나요" },
];
const THEME_CHIPS: { theme: EventTheme; icon: string }[] = [
  { theme: "night", icon: "🌙" }, { theme: "kids", icon: "👶" }, { theme: "date", icon: "💑" }, { theme: "tradition", icon: "🏯" },
];

/**
 * Desktop bar over the map (like a map app's category row): one region menu, then quick
 * chips — the weather/popular picks (when there are some), date shortcuts and themes —
 * each with how many events tapping it would list. Tapping an active chip clears it.
 */
export function DiscoverBar({ country, regions, region, regionHref, filters, counts, seasons = [], picks, activePick, onPick, onChange, disabled = false }: {
  country: string;
  regions: { code: string; name: string }[];
  region: string;
  regionHref: (code: string) => string;
  filters: DiscoveryFilters;
  counts: QuickCounts | null;
  seasons?: EventTheme[];
  picks: Partial<Record<PickKind, number>>;
  activePick: PickKind | null;
  onPick: (kind: PickKind) => void;
  onChange: (filters: DiscoveryFilters) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslations();
  const menu = useRef<HTMLDetailsElement>(null);
  const all = t(country === "kr" ? "전국" : "전체");
  const current = regions.find((item) => item.code === region)?.name || all;
  // The region list stays in the page (crawlable links); the menu closes on Escape,
  // a click outside it, or after choosing.
  useEffect(() => {
    const close = (event: Event) => {
      const element = menu.current;
      if (!element?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        element.open = false; element.querySelector("summary")?.focus();
      } else if (!element.contains(event.target as Node)) element.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, []);
  const count = (value: number | undefined) => value != null && <span className="discover-chip__count">{value.toLocaleString()}</span>;
  const pickChips: { kind: PickKind; icon: string; label: string }[] = [{ kind: "now", icon: "☀️", label: "지금 가기 좋은" }, { kind: "popular", icon: "🔥", label: "지금 인기" }];
  // Season chips (in their window) come before the year-round themes; a chosen season
  // theme stays visible out of season so it can be cleared.
  const activeSeason = isEventTheme(filters.theme) && isSeasonTheme(filters.theme) && !seasons.includes(filters.theme) ? [filters.theme] : [];
  const themeChips = [...[...activeSeason, ...seasons].map((theme) => ({ theme, icon: themeIcon(theme) })), ...THEME_CHIPS];
  return <div className="discover-bar">
    <details ref={menu} className="region-menu">
      <summary className={region ? "is-active" : ""} aria-label={`${t("지역 필터")}: ${current}`}>
        <span aria-hidden="true">📍</span>{current}
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </summary>
      <nav className="region-menu__list" aria-label={t("지역 필터")}>
        <Link prefetch={false} href={regionHref("")} className={!region ? "active" : ""} aria-current={!region ? "page" : undefined} onClick={() => { if (menu.current) menu.current.open = false; }}>{all}</Link>
        {regions.map((item) => <Link key={item.code} prefetch={false} href={regionHref(item.code)} className={region === item.code ? "active" : ""} aria-current={region === item.code ? "page" : undefined} onClick={() => { if (menu.current) menu.current.open = false; }}>{item.name}</Link>)}
      </nav>
    </details>
    <div className="discover-bar__chips" role="group" aria-label={t("빠른 필터")}>
      {pickChips.filter(({ kind }) => (picks[kind] ?? 0) > 0).map(({ kind, icon, label }) =>
        <button key={kind} type="button" className="discover-chip" aria-pressed={activePick === kind} disabled={disabled} onClick={() => onPick(kind)}>
          <span aria-hidden="true">{icon}</span>{t(label)}{count(picks[kind])}
        </button>)}
      {WHEN_CHIPS.filter(({ when }) => !counts || counts.when[when] > 0 || filters.when === when).map(({ when, icon, label }) =>
        <button key={when} type="button" className="discover-chip" aria-pressed={filters.when === when} disabled={disabled}
          onClick={() => onChange({ ...filters, when: filters.when === when ? "all" : when, from: "", to: "" })}>
          <span aria-hidden="true">{icon}</span>{t(label)}{count(counts?.when[when])}
        </button>)}
      {themeChips.filter(({ theme }) => !counts || (counts.themes[theme] ?? 0) > 0 || filters.theme === theme).map(({ theme, icon }) =>
        <button key={theme} type="button" className="discover-chip" aria-pressed={filters.theme === theme} disabled={disabled}
          onClick={() => onChange({ ...filters, theme: filters.theme === theme ? "" : theme })}>
          <span aria-hidden="true">{icon}</span>{t(EVENT_THEMES[theme].label)}{count(counts?.themes[theme])}
        </button>)}
    </div>
  </div>;
}
