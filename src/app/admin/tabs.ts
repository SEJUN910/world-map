import { readShopTheme } from "@/lib/shop-themes";

// The /admin tabs. "todo" (할 일) is the default: what waits on the admin, before statistics.
export const ADMIN_TABS = [
  { id: "todo", label: "할 일" },
  { id: "stats", label: "통계" },
  { id: "festivals", label: "대표 축제" },
  { id: "churches", label: "교회 요청" },
  { id: "comments", label: "댓글" },
  { id: "events", label: "최근 행사" },
  { id: "requests", label: "나라 요청" },
  { id: "shop", label: "추천템" },
  { id: "blog", label: "블로그" },
] as const;
export type AdminTab = (typeof ADMIN_TABS)[number]["id"];
export function adminTab(value: unknown): AdminTab {
  return ADMIN_TABS.find((tab) => tab.id === value)?.id ?? "todo";
}
/** Where a server action sends the admin back to: "/admin?result=…", on the tab the form was on. */
/** detail: a short reason shown after the result's text (e.g. Coupang's own refusal message). */
export function adminResultPath(result: string, form?: FormData, detail?: string) {
  const tab = adminTab(form?.get("tab"));
  const shopTheme = tab === "shop" ? readShopTheme(form?.get("shopTheme")) : null;
  return `/admin?${new URLSearchParams({ ...(tab !== "todo" ? { tab } : {}), ...(shopTheme ? { shopTheme } : {}), result, ...(detail ? { detail: detail.slice(0, 160) } : {}) })}`;
}

/** "🇭🇰 홍콩" for a site country code; unknown codes stay as they are, upper-cased. */
export function adminCountryLabel(code: string | null | undefined, names: Record<string, { name: string; iso: string }>) {
  if (!code) return "";
  const country = names[code];
  if (!country) return code.toUpperCase();
  const flag = [...country.iso.toUpperCase()].map((letter) => String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65)).join("");
  return `${flag} ${country.name}`;
}
