import type { Category } from "@/lib/shop";

// One small line icon per category (24px grid, 1.75 stroke, round caps), drawn for 루크 커뮤니티.
const PATHS: Record<Category, string[]> = {
  church: ["M12 3v5", "M9.5 5.5h5", "M5 21V12l7-4 7 4v9", "M10 21v-4a2 2 0 0 1 4 0v4", "M3 21h18"],
  class: ["M4 5h16v11H4z", "M8 20h8", "M12 16v4", "M8 9h5", "M8 12h8"],
  craft: ["M6 4a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z", "M6 15a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z", "M8 8l12 9", "M8 16l12-9"],
  stationery: ["M15 4l5 5L9 20H4v-5L15 4Z", "M13 6l5 5"],
  book: ["M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z", "M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5", "M9 8h7"],
  gift: ["M4 10h16v10H4z", "M3 7h18v3H3z", "M12 7v13", "M12 7c-1.5-3-5-3.5-5-1.5S10 7 12 7Z", "M12 7c1.5-3 5-3.5 5-1.5S14 7 12 7Z"],
  event: ["M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4L12 3Z", "M18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z", "M6 16l.6 1.4L8 18l-1.4.6L6 20l-.6-1.4L4 18l1.4-.6L6 16Z"],
  life: ["M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V8Z", "M16 10h1.5a2.5 2.5 0 0 1 0 5H16", "M8 3v2", "M11 3v2", "M14 3v2"],
};

export function CategoryIcon({ category, size = 22 }: { category: Category; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {PATHS[category].map((d) => <path key={d} d={d} />)}
  </svg>;
}
