"use client";
import { CATEGORY_COLORS, CATEGORY_LABELS, EVENT_CATEGORIES, type EventCategory } from "@/lib/event-categories";
import { useTranslations } from "./language-provider";

// Single-choice category filter: tapping the active chip again (or "전체") clears it.
// Categories with no events in this country are hidden (the chosen one always stays,
// so it can be cleared); without counts every chip shows. The dot doubles as the map legend.
export function CategoryChips({ value, disabled = false, onChange, counts = null }: { value: EventCategory | ""; disabled?: boolean; onChange: (value: EventCategory | "") => void; counts?: Partial<Record<string, number>> | null }) {
  const { t } = useTranslations();
  const shown = EVENT_CATEGORIES.filter((category) => !counts || (counts[category] ?? 0) > 0 || value === category);
  return <div className="category-chips" role="group" aria-label={t("분야 필터")}>
    <button type="button" aria-pressed={!value} disabled={disabled} onClick={() => { if (value) onChange(""); }}>{t("전체")}</button>
    {shown.map((category) => <button key={category} type="button" aria-pressed={value === category} disabled={disabled}
      onClick={() => onChange(value === category ? "" : category)}><span className="category-dot" style={{ background: CATEGORY_COLORS[category] }} aria-hidden="true" />{t(CATEGORY_LABELS[category])}</button>)}
  </div>;
}
