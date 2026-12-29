import { getLocale, getTranslations } from "@/lib/i18n/server";
import { brandName, breadcrumbJsonLd, localizedPath, pageMetadata } from "@/lib/seo";
import { StructuredData } from "./structured-data";

const pages = { about: "루크맵 소개", privacy: "개인정보처리방침", contact: "문의하기" } as const;
type Page = keyof typeof pages;
const email = "sejun910@gmail.com";
const operator = "lukePark";

async function information(page: Page) {
  const [locale, t] = await Promise.all([getLocale(), getTranslations()]);
  const tr = (ko: string, en: string, zh: string) => locale === "ko" ? ko : locale === "en" ? en : zh;
  const description = {
    about: tr("루크맵은 여행할 곳의 축제와 행사를 찾고, 그 땅의 기독교 역사를 읽는 지도입니다.", "LukeMap connects local festivals and events with the history of Christianity in the places you visit.", "LukeMap 讓你在地圖上尋找各地節慶與活動，也能閱讀當地的基督教歷史。"),
    contact: tr("행사 일정 변경, 역사 자료 정정, 서비스 이용과 개인정보에 관한 문의를 받습니다.", "Contact us about event changes, historical corrections, the service or your personal data.", "歡迎提供活動異動、歷史資料更正，或詢問服務與個人資料問題。"),
    privacy: tr("루크맵이 어떤 정보를 왜 처리하는지, 직접 바꾸거나 삭제를 요청하는 방법을 안내합니다.", "What LukeMap processes, why it is used and how to change it or request deletion.", "說明 LukeMap 處理的資料、用途，以及如何更改資料或申請刪除。"),
  }[page];
  return { title: t(pages[page]), path: "/" + page, description, tr, t, locale };
}

export async function infoMetadata(page: Page) {
  const { title, path, description, locale } = await information(page);
  return pageMetadata({ title, path, description, locale });
}

export async function SiteInformation({ page }: { page: Page }) {
  const { title, path, description, t, tr, locale } = await information(page);
  const href = (path: string) => localizedPath(path, locale);
  const mail = <a href={"mailto:" + email + "?subject=" + encodeURIComponent("[LukeMap] " + title)}>{email}</a>;
  const contact = <p>{tr("운영 및 개인정보 문의", "Operator and privacy contact", "營運與隱私聯絡人")} · {operator} · {mail}</p>;
  return <main id="main" className="reader-page">
    <StructuredData value={breadcrumbJsonLd([{ name: brandName(locale), path: "/" }, { name: title, path }], locale)} />
    <header><a href={href("/")}>← {t("루크맵 홈")}</a><h1>{title}</h1><p>{description}</p></header>
    {page === "about" && <>
      <h2>{tr("여행 날짜를 정할 때", "Planning your visit", "安排旅遊日期")}</h2>
      <p>{tr("나라별 일정은 행사 시작 월을 기준으로 묶었습니다. 날짜 발표 전 표시는 예년의 개최 시기를 참고한 것입니다. 출발 전 행사 상세 화면의 공식 안내에서 날짜와 운영 여부를 확인하세요.", "The calendar groups events by starting month. Dates TBA indicates a typical season based on past editions. Check the organizer’s announcement before travelling.", "日曆按開始月份分類。日期未公布表示參考往年舉辦時間，出發前請查閱主辦方的最新公告。")}</p>
      <a href={href("/festivals/korea")}>{t("축제 일정")} →</a>
      <h2>{tr("한 장소의 역사를 읽을 때", "Reading the history of a place", "閱讀地方歷史")}</h2>
      <p>{tr("세계 개신교 연표에서 나라와 시대를 고르면 인물과 사건, 관련 지역을 함께 살펴볼 수 있습니다. 자료 정리와 번역에 AI를 활용하며, 문서 아래에 출처와 정리 날짜를 표시합니다.", "Choose a country and period to explore people, events and places. AI assists with research and translation. Sources and revision dates appear below the historical articles.", "從世界基督新教年表選擇國家與時代，探索人物、事件和地點。我們使用 AI 協助整理與翻譯，並在歷史文章下方列出來源與更新日期。")}</p>
      <a href={href("/church/history")}>{t("세계 개신교 연표")} →</a>
      <h2>{tr("운영과 정정", "Editorial contact", "營運與更正")}</h2>
      <p>{tr("공개 자료와 이용자가 등록한 행사 정보를 함께 제공합니다. 오류를 발견하시면 해당 주소와 확인 가능한 원문을 보내주세요. 룩픽의 일부 상품 링크를 통해 구매하시면 운영자가 수수료를 받을 수 있습니다.", "We use public sources and user submissions. To suggest a correction, send the page link and a supporting source. The operator may earn a commission on purchases through some LookPick links.", "資料來自公開來源與使用者投稿。若有錯誤，請附上頁面連結與佐證。透過部分 LookPick 商品連結購買，營運者可能獲得佣金。")}</p>
      {contact}
    </>}
    {page === "contact" && <>
      <h2>{tr("이메일로 문의하기", "Email us", "電子郵件聯絡")}</h2>
      {contact}
      <p>{tr("주소를 누르면 메일 앱이 열립니다. 메일 앱을 사용하지 않으면 주소를 복사해 주세요.", "Select the address to open your email app or copy it into your webmail.", "點選地址開啟郵件程式，或複製地址到網頁信箱。")}</p>
      <h2>{tr("행사와 역사 자료 정정", "Correct an event or article", "更正活動或文章")}</h2>
      <p>{tr("해당 페이지 주소와 바뀐 내용을 적고, 행사 주최 측 공지나 문헌의 제목·쪽수·링크를 덧붙여 주세요. 예매와 환불은 주최 측으로 문의하세요.", "Include the page URL, the correction and an organizer notice or a source with a title, page number or link. Contact the organizer for bookings and refunds.", "請提供頁面網址、更正內容與主辦方公告，或文獻名稱、頁碼和連結。訂票與退款請聯絡主辦方。")}</p>
      <h2>{tr("계정과 개인정보", "Account and privacy", "帳戶與隱私")}</h2>
      <p>{tr("가능하면 가입 이메일에서 요청 종류와 대상만 알려주세요. 비밀번호, 인증번호, 주민등록번호, 신분증 사본은 보내지 마세요.", "Where possible, write from your account email and identify the request and record. Never send passwords, verification codes, government ID numbers or copies of ID.", "請盡可能用註冊信箱說明請求與相關資料。請勿寄送密碼、驗證碼、身分證號或證件影本。")}</p>
      <a href={href("/privacy")}>{t("개인정보처리방침")} →</a>
    </>}
    {page === "privacy" && <>
      <p>{tr("시행일", "Effective", "生效日期")} · 2026-12-29</p>
      <h2>{tr("로그인과 참여", "Accounts and contributions", "登入與投稿")}</h2>
      <p>{tr("공개 페이지는 로그인 없이 볼 수 있습니다. Google 로그인 시 계정 식별자, 이메일, 이름과 프로필 정보를 인증과 계정 관리에 사용합니다. 관심 행사, 등록한 행사와 사진, 댓글, 수정 요청은 해당 기능 제공과 운영 검토에 사용합니다. 게시한 내용과 사진은 공개될 수 있습니다.", "Public pages are available without signing in. Google sign-in provides an account ID, email, name and profile information for authentication and account management. Saved events, submissions, photos, comments and correction requests support those features and moderation. Published material can be public.", "公開頁面免登入。Google 登入提供帳號識別碼、電子郵件、姓名與個人檔案作驗證和帳戶管理。收藏、投稿、照片、留言與更正請求用於相關功能與審核，發布的內容與照片可能公開。")}</p>
      <h2>{tr("이용 통계와 쿠키", "Usage and cookies", "使用統計與 Cookie")}</h2>
      <p>{tr("로그인 유지와 언어 설정에 쿠키를 씁니다. 이용 통계에는 방문·세션 식별자를 해시한 값, 페이지·행사 조회, 검색어, 필터, 외부 링크 클릭, 유입 도메인, 언어, 국가와 기기 유형이 포함될 수 있습니다. 통계 API는 요청량 제한에 IP의 해시값을 일시 사용합니다. 검색창에 개인정보를 입력하지 마세요.", "Cookies maintain login and language settings. Analytics may include hashed visitor and session IDs, page and event views, searches, filters, outbound clicks, referring domain, language, country and device type. The analytics endpoint temporarily uses a hashed IP to limit requests. Keep personal data out of searches.", "Cookie 用於登入與語言設定。統計可能包含雜湊後的訪客與工作階段識別碼、頁面與活動瀏覽、搜尋詞、篩選、外部連結點擊、來源網域、語言、國家和裝置類別。統計服務會暫用 IP 雜湊值限制請求。請勿搜尋個人資料。")}</p>
      <p>{tr("통계 쿠키의 유효기간은 마지막 갱신부터 방문자 1년, 세션 30분입니다. 브라우저에서 쿠키를 삭제·차단하거나 추적 금지(DNT) 또는 GPC 신호로 루크맵 방문 통계를 거부할 수 있습니다. 쿠키 차단 시 로그인이 제한될 수 있습니다.", "Visitor and session cookies expire one year and 30 minutes after renewal respectively. Clear or block cookies in your browser, or use Do Not Track or GPC to opt out of LukeMap visitor analytics. Blocking cookies can affect sign-in.", "訪客與工作階段 Cookie 分別於更新後一年及 30 分鐘到期。可透過瀏覽器清除或封鎖 Cookie，或以 DNT、GPC 拒絕 LukeMap 訪問統計。封鎖 Cookie 可能影響登入。")}</p>
      <h2>{tr("보관과 삭제", "Retention and deletion", "保存與刪除")}</h2>
      <p>{tr("원본 방문 통계는 기본 90일 보관 후 일별 집계가 성공하면 정리하고 집계 통계는 유지합니다. 계정과 저장 목록은 서비스 이용 기간 동안, 게시물은 게시·관리 목적으로 보관합니다. 이메일 문의의 주소와 내용은 답변과 후속 처리에 사용합니다. 목적이 끝난 정보는 법령상 보존 의무가 있는 경우를 제외하고 삭제합니다.", "Raw visits are normally held for 90 days and cleared after successful daily aggregation. Aggregates remain. Account and saved items are kept during use, and submissions for publication and moderation. We use email addresses and messages for replies and follow-up. Data no longer needed is deleted unless retention is required by law.", "原始訪問紀錄預設保存 90 天，待每日彙整成功後清除，彙整統計保留。帳戶與收藏在使用期間保存，投稿用於發布與管理。來信地址和內容用於回覆與跟進。除依法須保留者外，目的達成後刪除資料。")}</p>
      <h2>{tr("외부 서비스와 광고", "External services and advertising", "外部服務與廣告")}</h2>
      <p>{tr("Cloudflare는 웹 요청과 보안을, Supabase는 인증·데이터·파일 저장을 처리합니다. 주소를 검색하면 검색 내용이 Geoapify로 전달됩니다. 지도와 외부 이미지를 불러오면 제공자에게 IP 등 접속 정보가 전달될 수 있습니다. 일부 처리는 해외 서버에서 이뤄질 수 있습니다.", "Cloudflare handles web traffic and security. Supabase provides authentication, database and file storage. Address searches go to Geoapify. Map and image providers may receive connection data such as your IP. Some processing may occur abroad.", "Cloudflare 處理網路請求與安全，Supabase 提供驗證、資料庫及檔案儲存。地址搜尋會傳給 Geoapify。地圖和圖像提供者可能收到 IP 等連線資訊，部分資料可能在境外處理。")}</p>
      <p>{tr("Google 광고를 게재할 경우 Google 및 제휴 광고 업체는 이 사이트와 다른 사이트의 방문 기록에 기반해 쿠키로 광고를 제공하거나 맞춤화할 수 있습니다.", "When Google ads are served, Google and its advertising partners may use cookies to serve or personalize ads based on visits to this and other sites.", "刊登 Google 廣告時，Google 和廣告夥伴可能使用 Cookie，根據你在本站與其他網站的瀏覽紀錄投放或個人化廣告。")}</p>
      <p><a href="https://policies.google.com/technologies/partner-sites">{tr("Google의 데이터 사용", "How Google uses data", "Google 如何使用資料")}</a> · <a href="https://myadcenter.google.com/">{tr("맞춤 광고 설정", "Ad preferences", "廣告偏好")}</a></p>
      <h2>{tr("권리 행사와 문의", "Your choices and rights", "權利與聯絡方式")}</h2>
      <p>{tr("계정과 게시물은 인증 및 접근 권한으로 보호합니다. 본인 또는 법정대리인은 열람·정정·삭제·처리정지·동의 철회 및 계정 삭제를 이메일로 요청할 수 있습니다. 요청자를 확인한 뒤 처리 결과를 안내합니다.", "Authentication and access controls protect accounts and submissions. You or your legal representative can email us to request access, correction, deletion, restriction, withdrawal of consent or account closure. We verify the requester before responding.", "帳戶和投稿透過驗證及權限控管保護。本人或法定代理人可來信請求查閱、更正、刪除、停止處理、撤回同意或刪除帳戶。確認身分後會告知處理結果。")}</p>
      {contact}
      <a href={href("/contact")}>{t("문의하기")} →</a>
    </>}
  </main>;
}
