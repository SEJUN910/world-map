import Link from "next/link";
import { postPath, type Block } from "@/lib/blog";
import { resolveCards } from "@/lib/blog-cards";
import { adminSyncBlogAction } from "./actions";

// 룩픽 블로그 (202612200004_blog_posts.sql): posts are written in Notion; this tab brings the ones
// marked 발행 over at once (the daily cron does it at 06:40) and lists what is on the site, with
// card lines that found nothing.
type Row = { notion_id: string; slug: string; title: string; topic: string | null; published_on: string | null; has_cover: boolean; blocks: unknown; edited_at: string; synced_at: string };
const KIND = { pick: "추천템", festival: "축제", history: "교회사" } as const;
const when = (value: string) => new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

export async function BlogSection({ rows, failed, notion }: { rows: Row[]; failed: boolean; notion: boolean }) {
  const missing = await Promise.all(rows.map((row) => resolveCards(Array.isArray(row.blocks) ? row.blocks as Block[] : [], "ko").then((answer) => answer.missing).catch(() => [])));
  return <section>
    <h2>룩픽 블로그</h2>
    <p className="adm-muted">
      {failed ? "블로그 표를 불러오지 못했어요. DB 변경(202612200004)이 아직 적용되지 않았을 수 있어요."
        : !notion ? "노션 키가 아직 없어요. Vercel에 NOTION_TOKEN과 NOTION_BLOG_DATABASE_ID를 넣으면 노션 글을 가져와요."
        : `노션 "룩픽 블로그"에서 상태가 발행인 글 ${rows.length}개가 사이트에 있어요. 매일 아침 6시 40분에 새로 가져오고, 아래 버튼으로 바로 가져올 수도 있어요.`}
    </p>
    <div className="adm-pick__row">
      <form action={adminSyncBlogAction}><input type="hidden" name="tab" value="blog" /><button type="submit">노션에서 지금 반영</button></form>
      <form action={adminSyncBlogAction}><input type="hidden" name="tab" value="blog" /><input type="hidden" name="force" value="1" /><button type="submit">전부 다시 읽기</button></form>
    </div>
    {rows.length > 0 && <ul className="adm-blog">
      {rows.map((row, index) => <li key={row.notion_id}>
        <Link href={postPath(row)} target="_blank">{row.title}</Link>
        <span className="adm-sub"> · {[row.topic, row.published_on, row.has_cover ? "커버 있음" : "커버 없음", `노션 수정 ${when(row.edited_at)}`].filter(Boolean).join(" · ")}</span>
        {missing[index].length > 0 && <p className="adm-sub">못 찾은 카드: {missing[index].map((card) => `[[${KIND[card.kind]}:${card.ref}]]`).join(", ")}</p>}
      </li>)}
    </ul>}
    <details className="adm-muted">
      <summary>글 쓰는 법</summary>
      <p>노션 데이터베이스 칸: 제목, 상태(초안/발행), 주제, 요약, 커버, 출처(한 줄에 하나), 발행일, 슬러그(주소, 비우면 제목으로 만들어요).</p>
      <p>본문의 한 줄을 [[추천템:대림절 초 세트]], [[축제:진주남강유등축제]], [[교회사:kr]] 처럼 쓰면 카드로 바뀌어요. 추천템은 이름이나 id, 축제는 대표 축제 id나 이름의 일부, 교회사는 나라 코드나 나라 이름이에요.</p>
    </details>
  </section>;
}
