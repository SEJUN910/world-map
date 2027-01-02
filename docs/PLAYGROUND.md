# LukeMap Play — 가벼운 검색·놀이에서 지도 탐험으로

2027-01-01 · 개발 브랜치 `feat/acquisition-playground` · 운영 반영 전 검토용.

## 제품 가설

기존 지도와 교회사 본문은 깊이 있는 탐험에 적합하지만 방문 시작점으로는 부담스러울 수 있다. 가입 없이 30–60초에 해볼 수 있는 작은 도구를 영어·한국어·번체중문으로 제공하고, 결과를 실제 행사·성경 여정·교회사 장소로 연결한다. 게임만 소비하는 트래픽이 아니라 지도까지 이어지는 탐색을 목표로 한다.

### 외부 사례와 적용 결정

| 사례 / 기술 | 참고할 장점 | 루크맵 적용 |
|---|---|---|
| [Timeanddate 달력](https://www.timeanddate.com/holidays/) | 날짜·나라라는 분명한 검색 의도 | 월/일을 선택하면 다음 해당 날짜의 실제 공개 행사 검색; 출생 연도·이름 입력 없음 |
| [Wheel of Names](https://wheelofnames.com/) | 즉시 뽑기, 결과 확인, 다시 시도 | 주말 행사 풀에서 무작위 선택과 다시 뽑기. 외부 휠/광고 임베드 없이 로컬 UI |
| [Worldle FAQ](https://worldle.teuteuf.fr/faq/) | 오늘의 도전, 짧은 정답 피드백, 스포일러 없는 공유 | 5문제 KST 날짜별 퀴즈, 정답마다 관련 축제·성경 지도 링크. 브랜드/자산/문제 복제 없음 |
| [OpenBible geocoding](https://openbible.info/geo/) | 본문·지명의 관계와 위치 신뢰도 | 외부 API 없이 기존 출처 표시 성경 여정과 본문 관련 지명 활용. 불확실한 위치를 정답으로 만들지 않음 |
| [Library of Congress Today in History](https://www.loc.gov/research-centers/main/researcher-resources/today-in-history/) | 날짜별 역사 이야기와 출처 | 기존 국가별 교회사 데이터의 명시된 날짜와 원 출처를 재사용. 날짜가 없는 서술에 임의 날짜를 붙이지 않음 |
| [Natural Earth 이용 약관](https://www.naturalearthdata.com/about/terms-of-use/) | 공개 도형 활용 | 기존 지도 자산 유지. 놀이터는 HTML/CSS/SVG 위주로 지도 라이브러리를 추가하지 않음 |
| [Google 검색 기본 가이드](https://developers.google.com/search/docs/essentials), [크롤링 가능한 링크](https://developers.google.com/search/docs/crawling-indexing/links-crawlable) | 서버 HTML의 설명, 정상 링크 | 언어별 canonical/hreflang, 사이트맵 항목, 실제 지도 링크. 점수·검색 날짜의 얇은 URL을 생성하지 않음 |
| [Web Share API](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share) | 기기 공유판과 사용자 동작 | 공유 지원 시 네이티브, 대체 클립보드 또는 직접 복사. 생일 및 퀴즈 답안 숨김 |
| [Cloudflare Workers 요금](https://developers.cloudflare.com/workers/platform/pricing/), [한도](https://developers.cloudflare.com/workers/platform/limits/) | SSR 호출·CPU 한도 | 초기 화면 자동 DB 조회 없음; 사용자 동작 시 제한된 공개 행사 검색 및 5분 공유 캐시; 추가 유료 라이브러리/API 없음. 운영에서 CPU 확인 필요 |

외부 사례는 상호작용 방식의 참고용이며 타 서비스의 자료, 그래픽, 문제, 데이터베이스를 복제하지 않는다.

## 구현

- `/play`: 여행 추천을 앞에 두고, 나머지 여섯 도구(신규 5페이지, 기존 지도 다트)와 국가 행사 지도 바로가기, 검색용 한·영·중 설명을 제공한다.
- `/play/birthday-festivals`: 현재 기준으로 다음 월/일에 해당하는 날짜만 계산하고, 공개·정상 개최 상태·확정 일정에 해당하는 DB 행사 검색. 연속 행사 기간과 분리된 일정 확인, 최대 60 후보 제한을 명시. 실제 운영·예약은 출처 확인.
- `/play/weekend-pick`: 선택 국가에서 해당 주말 행사 뽑기, 재뽑기, 지도와 출처 연결. 빈 결과와 서버 실패를 구별.
- `/play/country-quiz`, `/play/bible-quiz`: 날짜 기준 결정적 5문제, 즉시 해설, 지도 이동, 공유, 다시 도전. 데이터·답변의 전송/저장 없이 기기 내부 계산.
- `/play/today-in-history`: 기존 교회사 데이터에서 날짜가 검증된 18개 기록을 12개월에 걸쳐 제공. 정확한 일자에 없으면 같은 달 참고라는 명확한 안내와 관련 연표 출처. 현재 큐레이션 범위이며 전 세계 역사 사건의 전수 데이터가 아님.
- 홈 메뉴/모바일 도크/서비스 링크, 축제 및 성경 가이드 인덱스, 교회 홈 링크. 각 게임은 해당 지도·행사에 직접 연결.
- 조회 집계: `/play`와 각 게임 경로, `/festivals`를 신규 허용. 익명 기존 분석 인프라의 제한된 filter 신호(play)로 start/share/지도 이동/festival/church 행동만 세션 단위 집계. 날짜, 답, 점수, 외부 URL, 생년 등은 수집하지 않음. 공유 시도와 실제 성공은 구분하지 않으므로 대시보드에서 시도 지표로 해석. DNT/GPC 및 봇 배제 기존 정책 유지.

## 출시 순서 및 측정

1. 이 브랜치의 단위·타입·Next/Cloudflare 빌드, 모바일 실제 브라우저 동작 및 sitemap metadata 검사.
2. 운영 DB의 기존 analytics check constraint 이름과 동일한지 확인한 후 **별도 승인 시** 마이그레이션 `20270101083515_play_acquisition_analytics.sql` 적용 (권한/RLS/보관/기존 기록 변경 없음). 앱 먼저 배포하면 신규 분석 경로 기록이 실패할 수 있으므로 DB 먼저, 이후 Cloudflare 운영 배포. 이 브랜치 자체는 운영을 수정하지 않는다.
3. 2주 초기 관측: 각 페이지 진입·시작·공유 시도·지도 이동 세션, 기존 축제/교회 페이지뷰, GSC 검색어 및 검색 클릭. 절대 방문량이 낮으면 비율과 표본 수를 같이 표시.
4. 목표는 각 게임의 검색 유입·지도 이동률을 기준으로 개선할 페이지를 결정하는 것. 결과가 아직 없는 상태에서 트래픽이나 수익을 보장하지 않는다. 검색 쿼리 확장과 페이지 추가는 관측 이후 결정.

## 검증 기록

- 단위 228개, 타입 검사, Next.js production build 통과.
- 합성 DB만 사용하는 로컬 HTTP smoke: 신규 6개 경로 × 3언어의 200 응답·canonical·hreflang, 사이트맵 확인. 실제 Next 서버 액션을 호출하여 생일 1/1, 주말 1/2–3 검색 결과와 유효하지 않은 2/30 거부를 확인.
- Cloudflare offline fixture smoke: 기존 235 + 신규 22 검증(다국어 18, 허브 링크 3, 초기 event pool 요청 없음 1). 실제 운영 접근 없이 검사.
- 제약: 현재 실행 환경의 GUI 브라우저가 로컬 port 연결을 거부하고 Chromium 바이너리 다운로드도 403으로 차단되어, 실제 브라우저 클릭과 시각적 모바일 QA는 수행되지 않았다. 운영 배포 또는 리뷰 환경에서 모바일·키보드·공유 기능을 추가 확인한다.


## 후속 시장 검토 및 여행 취향 추천 (2027-01-01)

일반 퀴즈는 보조 도구로 유지하고, 여행을 결정할 사람에게 직접적인 효용을 제공하는 `/play/trip-finder`를 추가한다. [JetPunk의 일별 집계](https://www.jetpunk.com/top-quizzes-by-day/2026-10-22) 및 [WorldGuessr 사례](https://www.google.com/ads/publisher/stories/worldguessr/)는 지리 놀이 수요를 보여주나 축제 지도 전환을 입증하지 않는다. [대한민국 명소 발굴 100X100](https://www.korea.kr/news/policyNewsView.do?newsId=148970283)에서는 4만 145명이 명소 선정 투표에 참여했다(여행 취향 테스트 이용자 수는 아님). 기존 공개 행사 DB와 연결된 취향 테스트를 우선한다.

- 5단계: 목적지/기간, 관심사(최대 두 가지), 동행, 입장료 조건, 이동수단. 한국은 광역권부터 선택 가능. 국내외 기존 지원 국가를 고르고 여행지 현지 날짜를 적용.
- 공개·확정·예정 행사 중 기간/지역이 겹치는 것만 조회한다. 최장 31일씩 검색, 카테고리별 최대 250개 후보, 총 4회 병렬 읽기, 공개 후보 캐시 5분. 상위 3건은 제목·분류·태그 및 무료 여부에 따른 결정적 점수로 정렬. 엄격한 무료 선택은 명시된 무료값만 통과. 취향 불일치 대안, 후보 상한 도달, 데이터 없음, 실패를 구분한다.
- 실제 행사 제목·일정·장소·등록 요금·공식 안내/출처·지도 연결과 선택 기간에 겹치는 등록 일정을 표시한다. 기간형 행사는 겹치는 범위만 표시하고, 특정 운영일로 추천하지 않는다. 단일 날짜·명시적으로 분리된 일정은 해당 등록 날짜를 표시한다. 각 결과에서 휴관·운영일·예약 확인을 안내한다. 기존 길찾기 링크와 Google Maps 공식 URL의 travelmode를 활용해 실제 이동 경로를 볼 수 있게 한다(운임·거리·시간·예약/주차 가능 여부를 추정하지 않음). 교통비·숙박비 등 총 여행비는 포함하지 않는다.
- 가입, 위치 권한, 별도 AI API, 새로운 상품/행사 작성 없음. 검색 조건과 선택 응답은 집계하지 않는다. 세션 단위 start, 추천 결과 표시 complete, 지도 이동, 길찾기 클릭과 공유 시도만 고정 값으로 기록(DNT/GPC 기존 적용). 운영 DB 마이그레이션은 배포 전 별도 적용.
- 검색 유입 및 재방문은 출시 후 데이터로 검증한다. 일단 행동 지표를 관측해 여행 추천 기능의 검색·실사용 가치를 판단하며, 일반 퀴즈 문제은행 확장은 보류한다.

- 검증: 235개 단위/회귀 테스트, Next production build, Cloudflare offline 260개 검증. 별도 테스트용 데이터와 실제 Chromium 모바일 390px에서 5단계 입력, 무료/지역/일정 필터, 결과와 길찾기 링크, 선택 행사 지도 이동, 공유 링크 복사, 수정·빈 결과·영어 키보드/번체중문 렌더를 확인했다. 운영 데이터 쓰기 및 실제 유료 교통 안내 조회는 하지 않았다.

### Travel finder UI revision (2027-01-02)
- Dedicated Play-only masthead keeps the map/home entry, saved events, account and language available without floating over questions. The globe home and other site chrome are unchanged.
- Play hub initially foregrounded the travel finder and kept six other discovery cards. Two-column mobile questions, compact subsequent headings, and normal-flow buttons avoid repeated long scrolling. Custom dates and very small/accessibility viewports may still scroll.
- Ranked cards show registered image/credit, category, place, date overlap or listed dates, admission and map/organizer/directions first. The full schedule, address and route checklist expand on demand. An explicitly labeled placeholder replaces missing or failed media; never generate a fake photo. Media is requested only for the top three published IDs and failure is non-blocking. Existing public poster route serves the original image.
- No change to ranking, analytics payloads, publication policy, home route or database schema.


### Design-system application (2027-01-02, second revision)
- Replaced the decorative billboard and repeated promotional card deck with one travel action, three functional country map links and topic-grouped directory rows. The map outlines are derived from the existing Natural Earth country geometries in public/assets (not extra network assets; separately fitted, not a shared scale).
- Rebuilt the travel finder as a compact task form. Progress is localized within the focus target, the visual bar is decorative, form groups have accessible names, selected date windows are shown as query dates, and the interest cap has visible feedback. Removed repeated emoji, English kicker, decorative map graphic and unsupported one-minute estimate.
- More useful result hierarchy: registered image/credit or compact missing-image text, title/place, date/fee, official source, directions and secondary visit details. No change to ranking, query bounds, analytics, home page, production data, or the operating-date caveats.

### Situation-based travel quiz (2027-01-02, user feedback)
- Luke preferred a playful A/B or multiple-choice experience rather than first choosing country, region and dates in a formal template. The main entry is now 5 situational questions (4,4,4,3,3 answers). Each explicit button click moves to the next question; the last answer requests the result. Back/edit preserves responses. The default search context is visibly South Korea / this weekend and can be changed via an optional region/date panel before answering or from results. Invalid custom dates block requests and reopen the panel.
- First two questions select one interest each (six different interest categories plus spontaneous preference), then companion, admission preference, transport. `src/lib/trip-quiz.ts` maps each answer to the same strictly validated `TripInput` shape; all 576 answer combinations pass schema checks. No arbitrary personality scoring, psychological typing or MBTI claims. The result heading describes the primary chosen interest, while the same ranked public scheduled-event results and uncertainty notes remain. No user answers or types transmitted to analytics; no change to the existing event query/ranking or privacy policy.
- Atlas design: existing local Pretendard Variable font, scoped charcoal and green theme, real Natural Earth regional overview derived from `public/assets/world.json` (longitude 110–146, latitude 18–46; equirectangular display), labeled country navigation. Quiz questions/answers use readable paper-like rows, not form cards. Actual briefing caveats are shown with results rather than repeated after every question. The homepage, church and other Play route styles retain their existing theme.

### Replayable situation bank (2027-01-02, latest)
- Keep the 5-question conversational onboarding (4,4,4,3,3 choices). `src/lib/trip-quiz-bank.ts` contains 25 short situations across the same five slots, each localized to ko/en/zh-TW. Each visit draws one from each slot, yielding 5^5 = 3,125 prompt decks and the same 576 validated preference combinations per deck; this is not 1.8 million unique itineraries. The initial deck is selected on the dynamic server page and retained on the client, preventing SSR/hydration changes. In-app replay excludes the prior scenario in every slot and resets answers without dropping the region/date context; Back and Edit preserve the active deck and previous responses.
- Use both selected interests to present 16 distinct mood headings (9 pairs, 6 single interests, spontaneous). Actual result selection remains based on the public, scheduled, confirmed-date catalog and strictly validated preferences. Equal-score candidates are diversified by uncovered selected interest, then new region, then category; a lower relevant score cannot outrank a higher score on novelty alone. No additional external API, database schema, device identifier, or persisted answers/decks. Analytics remain private, bounded fixed signals.

### Messenger-friendly result and retire old game UI (2027-01-02)
- User-triggered share: Web Share API opens the device share sheet when supported (KakaoTalk or other installed chat/social apps are selected by the user), with explicit copy-link fallback. Native Kakao SDK is not required or added: https://developers.kakao.com/docs/ko/tool/common documents OG previews, https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share describes native sharing, and https://ogp.me/ defines metadata. No chat is sent automatically. The shared URL contains only an allowlisted mood and optionally the first recommended **public event ID**, never the original test answers, search area or dates, companion, budget, transport, or user/session identifier. Mood-only sharing is available. Shared result routes are noindex, omitted from sitemap, and never recognized by analyticsPath. The existing fixed share attempt signal is unchanged; it does not establish delivered messages or shared-link conversions.
- The 48 static 1200×630 JPGs are generated reproducibly from `src/lib/trip-share.ts` with `node scripts/generate-trip-share-cards.mjs` (dev-only Python Pillow and OFL Noto Sans CJK font collection; no runtime package or paid API). Shared event cards prefer the existing registered event poster as OG preview and include mood artwork as alternate preview; no photo is invented. Recipient pages revalidate public/scheduled/confirmed/non-ended event identifiers with the existing read-only public client; an unavailable event falls back to mood only. The destination card is downloadable with the public title and venue rendered onto the mood template, using same-origin artwork only. Source photo credit is visible in the webpage when provided. The recipient can open the event, browse region or country, or take their own test.
- Old map darts `/dart` now permanently redirects to localized `/play`, and is no longer in navigation/sitemap. Old swipe/random poster feed is removed from the map's desktop/mobile controls and ignores old swipe deep-link state. Preserve historical analytics categories and underlying old code/API for backward compatibility, not visible game entry points. Existing `/play/weekend-pick` is the one simple random discovery game: country, one draw, real scheduled event card, redraw, explore map/official information/other events. No new random feed, paid API or backend migration.

## Search and organic share experiment (2027-01-02)
- Two curated, translated and server-rendered editorial routes: `/play/travel-ideas` (next 30 days of real South Korean event listings) and `/play/family-weekend` (this weekend, strict family/children title/tag matches only). Each includes distinct practical planning guidance, visible date windows, linked event records and organizer/source URLs, quiz CTA, metadata, canonical, reciprocal hreflang, breadcrumbs, sitemap and real-list ItemList. Missing or failed data is explicitly distinguished. No synthetic opening hours, child suitability, rankings or travel time; no mass-generated keyword combinations. Data uses the existing bounded, five-minute cached public trip pool. Do not confuse sampled listings with a comprehensive calendar.
- The quiz stays a single-question experience; it has distinct social artwork. Share messages ask the receiving friend to compare moods. The public share page opens the same quiz with one allowlisted public mood slug (`with`), and the results show both labels rather than personality scores or a compatibility percentage. The comparison query is noindex with the plain canonical, and no raw choices or friend IDs are included in analytics or subsequent share links.
- Launch experiment: first real use by friends/family; share a result and invite comparison; Instagram/Threads story with the saved card + clickable link where supported; one useful Naver blog post about a real weekend trip linking to the guide, not copied SEO posts or repetitive comments. Do not auto-send, mass-message, offer incentives or make unsupported popularity claims. After deployment, use Search Console and Naver Search Advisor for impressions and clicks of these exact pages; existing anonymous trip starts, successful nonempty recommendations and share attempts are directional signals only, not receipt/viral conversion. Separate referral attribution would require explicitly scoped aggregate instrumentation; not added in this PR.
- References: [Google crawlable links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable), [Google spam policies](https://developers.google.com/search/docs/essentials/spam-policies), [Naver content guidance](https://searchadvisor.naver.com/guide/content-basic), [Kakao share SDK](https://developers.kakao.com/docs/ko/tutorial/js-share). Native OS share/clipboard remains the no-key baseline; a dedicated KakaoTalk button requires app/JS key and domain registration.

## Travel discovery navigation (2027-01-02)
The previously mixed "Playground" landing confused the owner. Keep the canonical `/play` address for continuity but present it as **여행 발견** (Discover trips). Lead with the travel style test, then the two editorial outing guides and two lightweight travel tools. Remove the redundant miniature map and Bible/history/country quizzes from this travel directory; keep their direct pages and sitemap URLs. Bible quiz/today-in-history are linked from church guides, country quiz from festival guides. The home globe retains map/date/church features: the mobile dock heading and desktop corner directly link to the five-question test; the footer/menu and festival guide link to the travel discovery directory. Existing shares and analytics keys remain stable. No new DB changes or API calls.

## 룩콕 (LookKok) · travel discovery identity
Owner chose 룩콕 to sit alongside 룩픽. Keep the existing canonical `/play` and `/play/trip-finder` addresses and descriptive search metadata, but replace the visible generic test name with 룩콕. Home and map navigation use a compact custom green pin/star mark, localized brand and a short explanatory subtitle. One map entry only: desktop beside account tools, phone beside scrollable category chips, not a toast, overlay or pop-up. Handoff forwards supported country and broad Korean travel zone only, never coordinates, typed searches, selected event, or personal location. Direct/ordinary route stays default Korea and upcoming weekend; context variants are noindex with the original canonical. Retain previous v1 static share images and generate 48 branded v2 images for cache-separated OG and download, from the same design and title catalog.

## Explicit travel dates (owner feedback, 2027-01-02)
A hidden default weekend confused the user. The five taste questions now update preference-only state (no period/from/to). Completion goes to a separate centered date step, showing explicit real date ranges for the remaining weekend, next 7 days, next 30 days, or direct calendar selection. No recommend action is called before all five answers and a valid chosen date range. Freeze the displayed dates into the existing bounded exact-range API, preventing a midnight recalculation from silently changing the user's choice. Country/region stays visible and editable, without a hidden date option in that control. Back, retry and condition edits require explicit date selection; date changes do not rerun preference questions. Result header states "선택한 여행 날짜"; individual recommendations display the registered full event schedule, not a computed overlapping interval. Source schedule filtering remains rigorous, and actual opening days, closures and reservations remain organizer-confirmed only. No new DB or analytics data; existing success signal still means a nonempty recommendation.
