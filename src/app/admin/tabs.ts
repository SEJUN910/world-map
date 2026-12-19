// The /admin tabs. "todo" (할 일) is the default: what waits on the admin, before statistics.
export const ADMIN_TABS = [
  { id: "todo", label: "할 일" },
  { id: "stats", label: "통계" },
  { id: "festivals", label: "대표 축제" },
  { id: "churches", label: "교회 요청" },
  { id: "comments", label: "댓글" },
  { id: "events", label: "최근 행사" },
  { id: "requests", label: "나라 요청" },
] as const;
export type AdminTab = (typeof ADMIN_TABS)[number]["id"];
export function adminTab(value: unknown): AdminTab {
  return ADMIN_TABS.find((tab) => tab.id === value)?.id ?? "todo";
}
/** Where a server action sends the admin back to: "/admin?result=…", on the tab the form was on. */
export function adminResultPath(result: string, form?: FormData) {
  const tab = adminTab(form?.get("tab"));
  return `/admin?${new URLSearchParams({ ...(tab !== "todo" ? { tab } : {}), result })}`;
}
