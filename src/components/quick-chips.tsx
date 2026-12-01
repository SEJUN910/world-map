"use client";
import type { DiscoveryFilters } from "@/lib/discovery-filters";
import { EVENT_THEMES, isEventTheme, YEAR_ROUND_THEMES } from "@/lib/event-themes";
import { useTranslations } from "./language-provider";

// One-tap filters above the list: "this weekend" (the date filter) and the
// themes of src/lib/event-themes.ts. Tapping an active chip clears it. Themes
// with no events in this country are hidden unless chosen (no counts = all shown).
// Season themes live in the desktop bar; a chosen one shows here so it can be cleared.
export function QuickChips({ filters, disabled = false, onChange, themeCounts = null }: { filters: DiscoveryFilters; disabled?: boolean; onChange: (filters: DiscoveryFilters) => void; themeCounts?: Partial<Record<string, number>> | null }) {
  const { t } = useTranslations();
  const weekend = filters.when === "weekend";
  const active = isEventTheme(filters.theme) && !YEAR_ROUND_THEMES.includes(filters.theme) ? [filters.theme] : [];
  const themes = [...active, ...YEAR_ROUND_THEMES.filter((theme) => !themeCounts || (themeCounts[theme] ?? 0) > 0 || filters.theme === theme)];
  return <div className="tag-chips quick-chips" role="group" aria-label={t("빠른 필터")}>
    <button type="button" aria-pressed={weekend} disabled={disabled}
      onClick={() => onChange({ ...filters, when: weekend ? "all" : "weekend", from: "", to: "" })}>{t("이번 주말")}</button>
    {themes.map((theme) => <button key={theme} type="button" aria-pressed={filters.theme === theme} disabled={disabled}
      onClick={() => onChange({ ...filters, theme: filters.theme === theme ? "" : theme })}>{t(EVENT_THEMES[theme].label)}</button>)}
  </div>;
}
