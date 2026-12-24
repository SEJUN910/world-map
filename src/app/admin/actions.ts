"use server";
import { revalidatePath, updateTag } from "next/cache";
import { COUNTRY_PATHS } from "@/lib/countries";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { adminResultPath } from "./tabs";
import { refreshShop } from "@/lib/shop-refresh";
import { syncBlog } from "@/lib/blog-sync";
import { createHash } from "node:crypto";
import { readShopTheme } from "@/lib/shop-themes";
import { draftKey, parseDraftBatch } from "@/lib/shop-draft-import";
import { isItemId, itemInput } from "@/lib/shop";

const UUID = /^[0-9a-f-]{36}$/i;

// RLS silently filters rows it does not allow, so a 0-row update is a failure too.
export async function adminDeleteEventAction(eventId: string, form?: FormData): Promise<void> {
  if (!UUID.test(eventId)) redirect(adminResultPath("delete-failed", form));
  const client = await requireAdmin();
  if (!client) redirect(adminResultPath("forbidden", form));
  const { data, error } = await client.from("events").update({ publication_status: "deleted" }).eq("id", eventId).select("id");
  if (error || !data?.length) {
    if (error) console.error("[admin] delete event failed", error.code);
    redirect(adminResultPath("delete-failed", form));
  }
  revalidatePath("/");
  for (const path of COUNTRY_PATHS) revalidatePath(path);
  revalidatePath("/admin");
  redirect(adminResultPath("deleted", form));
}

export async function adminResolveReportAction(reportId: string, form?: FormData): Promise<void> {
  if (!UUID.test(reportId)) redirect(adminResultPath("resolve-failed", form));
  const client = await requireAdmin();
  if (!client) redirect(adminResultPath("forbidden", form));
  // reports.status only allows 'open' | 'resolved' (202611040001_initial_events.sql).
  const { data, error } = await client.from("reports").update({ status: "resolved" }).eq("id", reportId).select("id");
  if (error || !data?.length) {
    if (error) console.error("[admin] resolve report failed", error.code);
    redirect(adminResultPath("resolve-failed", form));
  }
  revalidatePath("/admin");
  redirect(adminResultPath("resolved", form));
}

// Comments (202612010001_hearts_comments.sql): hide or restore one; the database checks is_admin too.
export async function adminCommentStatusAction(commentId: string, status: "visible" | "hidden", form?: FormData): Promise<void> {
  if (!UUID.test(commentId) || (status !== "visible" && status !== "hidden")) redirect(adminResultPath("comment-failed", form));
  const client = await requireAdmin();
  if (!client) redirect(adminResultPath("forbidden", form));
  const { data, error } = await client.rpc("admin_set_comment_status", { p_id: commentId, p_status: status });
  if (error || !data) {
    if (error) console.error("[admin] comment status failed", error.code);
    redirect(adminResultPath("comment-failed", form));
  }
  revalidatePath("/admin");
  redirect(adminResultPath(status === "hidden" ? "comment-hidden" : "comment-restored", form));
}

// LukeMap Church requests (202612070001_churches.sql): approve (the church is created or
// updated, verified) or reject with a reason the requester sees; hide or show a church.
export async function adminChurchRequestAction(requestId: string, approve: boolean, form: FormData): Promise<void> {
  if (!UUID.test(requestId)) redirect(adminResultPath("church-failed", form));
  const client = await requireAdmin();
  if (!client) redirect(adminResultPath("forbidden", form));
  const reason = String(form.get("reason") ?? "").trim().slice(0, 300);
  const { error } = await client.rpc("admin_review_church_request", { p_request: requestId, p_approve: approve, p_reason: reason || null });
  if (error) {
    console.error("[admin] church request failed", error.code);
    redirect(adminResultPath("church-failed", form));
  }
  updateTag("churches");
  revalidatePath("/admin");
  redirect(adminResultPath(approve ? "church-approved" : "church-rejected", form));
}

export async function adminChurchStatusAction(churchId: string, status: "published" | "hidden", form?: FormData): Promise<void> {
  if (!UUID.test(churchId) || (status !== "published" && status !== "hidden")) redirect(adminResultPath("church-failed", form));
  const client = await requireAdmin();
  if (!client) redirect(adminResultPath("forbidden", form));
  const { error } = await client.rpc("admin_set_church_status", { p_church: churchId, p_status: status });
  if (error) {
    console.error("[admin] church status failed", error.code);
    redirect(adminResultPath("church-failed", form));
  }
  updateTag("churches");
  revalidatePath("/admin");
  redirect(adminResultPath(status === "hidden" ? "church-hidden" : "church-shown", form));
}

// 루크 커뮤니티 shop: which stored Coupang result an item shows ("" goes back to the first).
export async function adminPinShopProductAction(form: FormData): Promise<void> {
  const key = String(form.get("key") ?? ""), product = String(form.get("product") ?? "");
  if (!isItemId(key) || !/^[0-9]{0,20}$/.test(product)) redirect(adminResultPath("shop-failed", form));
  const client = await requireAdmin();
  if (!client) redirect(adminResultPath("forbidden", form));
  const { data, error } = await client.rpc("admin_pin_shop_product", { p_item_key: key, p_product_id: product || null });
  if (error || !data) {
    if (error) console.error("[admin] shop pin failed", error.code);
    redirect(adminResultPath("shop-failed", form));
  }
  updateTag("shop");
  revalidatePath("/admin");
  redirect(adminResultPath("shop-pinned", form));
}

// Only an enabled collector can accept a manual run.
export async function adminRefreshShopAction(form: FormData): Promise<void> {
  const client = await requireAdmin();
  if (!client) redirect(adminResultPath("forbidden", form));
  const requestId = form.get("shopRequest");
  if (process.env.NEXT_PUBLIC_CF_WORKER === "1" || typeof requestId !== "string" || !/^[a-f0-9-]{36}$/i.test(requestId)) {
    redirect(adminResultPath("shop-unavailable", form));
  }
  const drafts = form.get("queue") === "hidden";
  const requested = form.get("shopTheme");
  const draftTheme = drafts ? readShopTheme(requested) : null;
  // An invalid theme must never fall back to collecting the whole queue.
  if (drafts && requested !== null && requested !== "" && !draftTheme) {
    redirect(adminResultPath("shop-theme-invalid", form));
  }
  const result = await refreshShop(new Date(), { manual: true, client, requestId, drafts, draftTheme });
  if (!result.ok) {
    if (result.reason === "duplicate" || result.reason === "busy") redirect(adminResultPath("shop-busy", form));
    redirect(adminResultPath(result.reason === "no-coupang-keys" ? "shop-no-keys" : "shop-refresh-failed", form));
  }
  if (!drafts) updateTag("shop");
  revalidatePath("/admin");
  const code = result.stopped ? "shop-refresh-stopped"
    : result.budget === 0 ? "shop-budget"
    : result.searched === 0 ? (drafts ? "shop-drafts-none" : "shop-refresh-none")
    : result.failed ? "shop-refresh-partial" : drafts ? "shop-drafts-refreshed" : "shop-refreshed";
  redirect(adminResultPath(code, form, result.stopped ?? undefined));
}

// Selection and publication are one DB operation; stale or unlinked results are rejected.
export async function adminPublishShopItemAction(form: FormData): Promise<void> {
  const key = String(form.get("key") ?? ""), product = String(form.get("product") ?? "");
  if (!isItemId(key) || !/^[0-9]{1,20}$/.test(product)) redirect(adminResultPath("shop-publish-failed", form));
  const client = await requireAdmin();
  if (!client) redirect(adminResultPath("forbidden", form));
  const { data, error } = await client.rpc("admin_publish_shop_item", { p_item_key: key, p_product_id: product });
  if (error || !data) redirect(adminResultPath("shop-publish-failed", form));
  updateTag("shop");
  revalidatePath("/admin");
  redirect(adminResultPath("shop-published", form));
}

// AI or human suggestions are imported only into the private queue.
export async function adminImportShopDraftsAction(form: FormData): Promise<void> {
  const client = await requireAdmin();
  if (!client) redirect(adminResultPath("forbidden", form));
  const batch = parseDraftBatch(form.get("drafts"));
  if (!batch) redirect(adminResultPath("shop-batch-invalid", form));
  const [byName, byKeyword, last] = await Promise.all([
    client.from("shop_items").select("name,keyword").in("name", batch.map((row) => row.name)),
    client.from("shop_items").select("name,keyword").in("keyword", batch.map((row) => row.keyword)),
    client.from("shop_items").select("sort").order("sort", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (byName.error || byKeyword.error || last.error) redirect(adminResultPath("shop-item-failed", form));
  const existing = [...(byName.data ?? []), ...(byKeyword.data ?? [])];
  const names = new Set(existing.map((row) => draftKey(row.name)));
  const keywords = new Set(existing.map((row) => draftKey(row.keyword)));
  const fresh = batch.filter((row) => !names.has(draftKey(row.name)) && !keywords.has(draftKey(row.keyword)));
  if (!fresh.length) redirect(adminResultPath("shop-batch-duplicate", form));
  const records = fresh.map((row, i) => ({
    ...row, id: "idea-" + createHash("sha256").update(draftKey(row.keyword)).digest("hex").slice(0, 24),
    status: "hidden", featured: false, season: null, coupang_link: null, sort: (last.data?.sort ?? 0) + i + 1,
  }));
  const { data, error } = await client.from("shop_items").upsert(records, { onConflict: "id", ignoreDuplicates: true }).select("id");
  if (error) redirect(adminResultPath("shop-item-failed", form));
  revalidatePath("/admin");
  redirect(adminResultPath(data?.length ? "shop-batch-saved" : "shop-batch-duplicate", form));
}

// New picks are always drafts. Editing can hide a pick but never publish one.
export async function adminSaveShopItemAction(form: FormData): Promise<void> {
  const item = itemInput(form, () => `item-${Date.now().toString(36)}`);
  if (!item) redirect(adminResultPath("shop-item-invalid", form));
  const client = await requireAdmin();
  if (!client) redirect(adminResultPath("forbidden", form));
  const isNew = form.get("new") === "1";
  let error;
  if (isNew) {
    const { data: last } = await client.from("shop_items").select("sort").order("sort", { ascending: false }).limit(1).maybeSingle();
    ({ error } = await client.from("shop_items").insert({ ...item, status: "hidden", sort: (last?.sort ?? 0) + 1 }));
  } else {
    const { id, status, ...fields } = item;
    const visibility = status === "hidden" ? { status } : {};
    const { data, error: updateError } = await client.from("shop_items").update({ ...fields, ...visibility, updated_at: new Date().toISOString() }).eq("id", id).select("id");
    error = updateError ?? (data?.length ? null : { code: "0 rows" });
  }
  if (error) {
    console.error("[admin] shop item save failed", error.code);
    redirect(adminResultPath(error.code === "23505" ? "shop-item-exists" : "shop-item-failed", form));
  }
  updateTag("shop");
  revalidatePath("/admin");
  redirect(adminResultPath("shop-item-saved", form));
}

// 루크 커뮤니티 shop: remove a pick and its stored Coupang results.
export async function adminDeleteShopItemAction(form: FormData): Promise<void> {
  const id = String(form.get("id") ?? "");
  if (!isItemId(id)) redirect(adminResultPath("shop-item-failed", form));
  const client = await requireAdmin();
  if (!client) redirect(adminResultPath("forbidden", form));
  const { data, error } = await client.from("shop_items").delete().eq("id", id).select("id");
  if (error || !data?.length) {
    if (error) console.error("[admin] shop item delete failed", error.code);
    redirect(adminResultPath("shop-item-failed", form));
  }
  await client.from("shop_products").delete().eq("item_key", id);
  updateTag("shop");
  revalidatePath("/admin");
  redirect(adminResultPath("shop-item-deleted", form));
}

// 룩픽 블로그: bring the posts marked 발행 in Notion over now ("전부 다시 읽기" re-reads every post).
export async function adminSyncBlogAction(form: FormData): Promise<void> {
  const client = await requireAdmin();
  if (!client) redirect(adminResultPath("forbidden", form));
  const result = await syncBlog({ force: form.get("force") === "1" });
  if (!result.ok) {
    console.error("[admin] blog sync failed", result.reason, result.detail?.slice(0, 120));
    redirect(adminResultPath(result.reason === "no-notion" ? "blog-no-notion" : result.reason === "notion-denied" ? "blog-notion-denied" : "blog-sync-failed", form));
  }
  updateTag("blog");
  revalidatePath("/admin");
  redirect(adminResultPath(result.left ? "blog-synced-more" : "blog-synced", form));
}
