import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import ts from "typescript";
const compile = (source) => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`;
const blog = await import(compile(await readFile(new URL("../src/lib/blog.ts", import.meta.url), "utf8")));

const rich = (text, extra = {}) => [{ plain_text: text, annotations: {}, ...extra }];
const block = (type, text, more = {}) => ({ id: "11111111-2222-3333-4444-555555555555", type, [type]: { rich_text: rich(text), ...more } });

test("card lines", () => {
  assert.deepEqual(blog.cardFromText("[[추천템:대림절 초 세트]]"), { kind: "pick", ref: "대림절 초 세트" });
  assert.deepEqual(blog.cardFromText(" [[ 축제 ： 진주남강유등축제 ]] "), { kind: "festival", ref: "진주남강유등축제" });
  assert.deepEqual(blog.cardFromText("[[교회사:kr]]"), { kind: "history", ref: "kr" });
  assert.equal(blog.cardFromText("앞에 글 [[추천템:초]]"), null);
  assert.equal(blog.cardFromText("[[모름:초]]"), null);
});

test("Notion blocks become the site's blocks", () => {
  const image = { id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", type: "image", image: { type: "file", file: { url: "https://prod-files-secure.s3.us-west-2.amazonaws.com/x.jpg" }, caption: rich("진주성") } };
  const { blocks, keys } = blog.toBlocks([
    block("heading_1", "첫 소제목"),
    block("paragraph", "굵게", { rich_text: [{ plain_text: "굵게", annotations: { bold: true }, href: "https://example.com" }, { plain_text: " 링크", annotations: {}, href: "javascript:alert(1)" }] }),
    block("paragraph", "[[추천템:대림환]]"),
    block("bulleted_list_item", "하나"),
    { ...block("bulleted_list_item", "둘"), has_children: true, children: [block("numbered_list_item", "안쪽")] },
    block("numbered_list_item", "번호"),
    image,
    { id: "x", type: "divider", divider: {} },
    { id: "y", type: "unsupported", unsupported: {} },
    block("paragraph", ""),
  ]);
  assert.deepEqual(blocks.map((b) => b.k), ["h2", "p", "card", "ul", "ol", "img", "hr"]);
  assert.deepEqual(blocks[1].rt, [{ t: "굵게", b: 1, href: "https://example.com/" }, { t: " 링크" }]);
  assert.equal(blocks[3].items.length, 2);
  assert.equal(blocks[3].items[1].children[0].k, "ol");
  assert.equal(blocks[5].key, "baaaaaaaabbbbccccddddeeeeeeeeeeee");
  assert.deepEqual(keys, ["baaaaaaaabbbbccccddddeeeeeeeeeeee"]);
  assert.match(blocks[5].key, blog.IMAGE_KEY);
  assert.deepEqual(blog.cardsOf(blocks), [{ kind: "pick", ref: "대림환" }]);
});

const page = (props, extra = {}) => ({ id: "12345678-1234-1234-1234-1234567890ab", last_edited_time: "2026-12-21T01:00:00.000Z", properties: props, ...extra });
const title = (text) => ({ type: "title", title: rich(text) });
const text = (value) => ({ type: "rich_text", rich_text: rich(value) });

test("page fields and publishing", () => {
  const published = page({ 제목: title("진주 유등축제와 근처 교회"), 상태: { type: "select", select: { name: "발행" } }, 주제: { type: "select", select: { name: "이번 주 축제" } }, 요약: text("요약"), 발행일: { type: "date", date: { start: "2026-12-21" } }, 슬러그: text(""), 커버: { type: "files", files: [{ type: "external", external: { url: "https://upload.wikimedia.org/a.jpg" } }] } });
  assert.equal(blog.isPublished(published), true);
  assert.equal(blog.isPublished(page({ 상태: { type: "status", status: { name: "초안" } } })), false);
  assert.equal(blog.isPublished({ ...published, archived: true }), false);
  const fields = blog.pageFields(published);
  assert.equal(fields.notionId, "123456781234123412341234567890ab");
  assert.equal(fields.slug, "진주-유등축제와-근처-교회");
  assert.equal(fields.topic, "이번 주 축제");
  assert.equal(fields.publishedOn, "2026-12-21");
  assert.equal(fields.hasCover, true);
  assert.equal(blog.pageFields(page({ 제목: title("A"), 슬러그: text("Advent Wreath!") })).slug, "advent-wreath");
});

test("addresses stay unique and safe", () => {
  assert.equal(blog.slugify("  성탄 / 대림절?  #1 "), "성탄-대림절-1");
  const posts = blog.uniqueSlugs([{ slug: "a", notionId: "1" }, { slug: "a", notionId: "2" }, { slug: "a", notionId: "3" }]);
  assert.deepEqual(posts.map((post) => post.slug), ["a", "a-2", "a-3"]);
  assert.equal(blog.postPath({ slug: "진주-축제" }), "/community/blog/%EC%A7%84%EC%A3%BC-%EC%B6%95%EC%A0%9C");
});
