// Coupang Partners Open API (search only), called by /api/cron/shop/[run] and nowhere else, so
// visitors never cause a call. Keys: COUPANG_ACCESS_KEY and COUPANG_SECRET_KEY (Vercel env).
// Auth: "CEA algorithm=HmacSHA256, access-key, signed-date (yyMMdd'T'HHmmss'Z', UTC), signature",
// the signature being hex HMAC-SHA256 over signed-date + method + path + query (no "?").
import { createHmac } from "node:crypto";
import { isPartnerLink, productFrom, type ShopProduct } from "./shop";

export const COUPANG_HOST = "https://api-gateway.coupang.com";
export const SEARCH_PATH = "/v2/providers/affiliate_open_api/apis/openapi/v1/products/search";
/** Groups the clicks in Coupang's reports. */
export const SUB_ID = "lukeshop";

export function signedDate(now: Date) {
  const iso = now.toISOString(); // 2026-12-20T05:30:22.123Z
  return `${iso.slice(2, 4)}${iso.slice(5, 7)}${iso.slice(8, 10)}T${iso.slice(11, 13)}${iso.slice(14, 16)}${iso.slice(17, 19)}Z`;
}
export function authorization(method: string, path: string, query: string, accessKey: string, secretKey: string, now: Date) {
  const date = signedDate(now);
  const signature = createHmac("sha256", secretKey).update(`${date}${method}${path}${query}`).digest("hex");
  return `CEA algorithm=HmacSHA256, access-key=${accessKey}, signed-date=${date}, signature=${signature}`;
}
export function searchQuery(keyword: string) {
  return new URLSearchParams({ keyword, limit: "10", subId: SUB_ID, imageSize: "512x512" }).toString();
}

export type SearchResult = { products: ShopProduct[]; landingUrl: string | null };
/** The API's answer to our stored shape; rCode "0" is success. */
export function parseSearch(body: unknown): SearchResult {
  const answer = body as { rCode?: unknown; rMessage?: unknown; data?: { landingUrl?: unknown; productData?: unknown } } | null;
  if (!answer || String(answer.rCode) !== "0") throw new Error(`Coupang ${String(answer?.rCode ?? "?")}: ${String(answer?.rMessage ?? "").slice(0, 120)}`);
  const rows = Array.isArray(answer.data?.productData) ? answer.data.productData : [];
  const products = rows.slice(0, 10).map((row: Record<string, unknown>) => productFrom({
    id: row.productId, name: row.productName, price: row.productPrice, image: row.productImage, url: row.productUrl,
    rocket: row.isRocket, freeShipping: row.isFreeShipping,
  })).filter((product): product is ShopProduct => !!product);
  return { products, landingUrl: isPartnerLink(answer.data?.landingUrl) ? answer.data.landingUrl : null };
}

/** Thrown when Coupang refuses for rate or auth: the run stops at once rather than keep calling. */
export class CoupangStop extends Error {}
export async function searchProducts(keyword: string, accessKey: string, secretKey: string): Promise<SearchResult> {
  const query = searchQuery(keyword);
  const response = await fetch(`${COUPANG_HOST}${SEARCH_PATH}?${query}`, {
    headers: { Authorization: authorization("GET", SEARCH_PATH, query, accessKey, secretKey, new Date()), "Content-Type": "application/json;charset=UTF-8" },
    cache: "no-store", signal: AbortSignal.timeout(15_000),
  });
  const body = await response.json().catch(() => null);
  if (response.status === 401 || response.status === 403 || response.status === 429 || ["401", "403", "429"].includes(String(body?.rCode))) {
    throw new CoupangStop(`Coupang ${response.status} ${String(body?.rCode ?? "")}: ${String(body?.rMessage ?? body?.message ?? "").slice(0, 120)}`);
  }
  if (!response.ok) throw new Error(`Coupang HTTP ${response.status}`);
  return parseSearch(body);
}
