# 루크맵 Cloudflare 배포

2026-12-24 KST에 https://lukearound.com 웹과 예약 작업을 Cloudflare Workers로 이전했다. 시험 주소는 https://lukemap-stage.dowoon-app.workers.dev 이다. Cloudflare는 Git 연결 없이 Wrangler로 직접 배포한다. Vercel 프로젝트 world-map-imtc의 Cron Jobs는 중지했다. vercel.json의 아홉 항목은 시각 대조와 복구용으로 보존한다. [Vercel 프로젝트의 중지 설정](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs)은 배포나 롤백 후에도 유지된다. 별도의 GitHub Actions 동기화는 변경하지 않았다.

## 현재 운영 단계

### 교회사 검색과 익명 캐시 (2026-12-28)

- 전체 주소 검사는 `npm run test:cf:offline` 성공 후 `node scripts/check-history-cache.mjs`로 실행한다. 로컬 사이트맵의 국가별 URL만 순회한다.
- 국가별 공개 원문과 교회 홈·세계 연표의 한국어, 영어, 번체 주소가 각각 사이트맵에 한 번씩 나온다. 각 항목은 자기 자신과 나머지 번역, 한국어 기본 주소를 연결한다. [Google 다국어 사이트맵 안내](https://developers.google.com/search/docs/specialty/international/localized-versions?hl=ko)를 참고한다. 국가별 수정일은 원문 파일의 날짜를 쓴다. 사이트맵 포함은 검색 색인 완료를 뜻하지 않는다.
- 공개 국가 목록은 빌드할 때 결정한다. 국가별 본문은 `?lang=ko`, `?lang=en`, `?lang=zh-TW`만 허용한다. 추가 매개변수, 지도, 미리보기, 쿠키와 인증 요청은 캐시를 거치지 않는다. 깨끗한 GET으로 만든 익명 HTML만 대상으로 하며 본문·연표·출처·언어·대표 URL·검색 허용 및 빈 사용자 상태를 확인한다. [Workers Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/)에서 데이터센터별로 최대 24시간 보관한다. 빌드마다 키가 바뀌고 브라우저에는 private, no-store로 응답한다. 첫 요청, 다른 데이터센터 또는 캐시 퇴출 후에는 렌더링 비용이 든다. 실행 중에 HTML에 쓰이는 환경변수만 바꾼 경우에는 새 빌드로 교체해야 캐시가 즉시 갱신된다.
- 격리 검사는 `npm run test:cf:offline`을 쓴다. 배포 후 표본 하나를 같은 위치에서 두 번 요청해 본문, 언어, 대표 주소와 X-LukeMap-Cache를 확인한다. 다른 언어나 로그인 응답이 섞이거나 본문이 누락되면 직전 정상 버전으로 롤백한다. 운영에서 588개를 일괄 호출하지 않는다.
- 12월 28일 Vercel에서 기존 호스트가 402 DEPLOYMENT_DISABLED를 반환했다. 한도 해제 후 `https://lukemap.vercel.app/church/malawi?lang=ko`와 `https://lukemap.vercel.app/church/brunei?lang=en`이 경로와 lang을 유지한 채 대표 도메인으로 301 또는 308 이동하고 최종 본문이 200인지 확인한다. Vercel Cron은 계속 중지한다. 기존 호스트의 응답은 새 도메인 Worker에서 바꿀 수 없다. 이후 Search Console에서 표본의 Google 선택 대표 주소를 재확인한다.

### 행사 검색과 크롤러 관리 (2026-12-28)

- `src/lib/crawler-policy.mjs`에서 공개 행사 식별자인 `?event=` 및 `&event=`를 허용한다. 지도 범위, 검색, 정렬 등 중복 주소와 비공개 경로는 계속 제외한다. 이전 작업 기록의 `event`도 단순 필터라는 설명은 잘못됐다.
- GPTBot, ClaudeBot, meta-externalagent, SemrushBot, AhrefsBot은 robots.txt에서 제외하고 Worker에서 렌더링 전에 403으로 응답한다. robots.txt 자체는 읽을 수 있다. User-Agent 기반 분류는 인증 수단이 아니며 Worker 호출은 발생한다. 검색과 공유 미리보기까지 일괄 차단하지 않는다.
- 익명 행사 HTML만 데이터센터별 Cache API에 120초 보관한다. 배포 빌드, 국가 경로, 행사 ID, 언어를 키에 포함한다. 쿠키·로그인·범위 요청·RSC·미리보기는 제외한다. 긴급 비공개 전환은 해당 만료 시간까지 캐시가 남을 수 있다.
- 배포 후 robots.txt의 일반 그룹과 사이트맵 행사 URL을 대조하고, 같은 익명 행사 응답의 `X-LukeMap-Cache`가 MISS에서 HIT로 바뀌는지 확인한다. 쿠키를 보낸 요청에는 해당 헤더가 없어야 한다. 검색 도구의 재수집 요청은 색인 완료와 구분한다.

### 예약 작업

예약 인계 버전은 `lukemap-production`의 `9c01effd-de9e-43d1-bb6b-1c94b34185cd` (git-97d7571)이다. 2026-12-24 16시 25분 KST 배포 시 설정은 LUKEMAP_PHASE=live, CRON_OWNER=cloudflare다. 운영 재배포는 `npm run build:cf:live`, `node scripts/check-worker.mjs live`, `npx wrangler deploy --dry-run --keep-vars --config dist-live/server/wrangler.json` 순으로 검사한 뒤 같은 설정 파일로 진행한다. 배포 후 라우트 2개, 트리거 4개, Secret 8개, 루트와 www를 대조한다. `web`을 배포하면 예약이 사라지고 `production`은 라우트까지 해제한다.

| 작업 | 한국 시간 | 확인할 증거 |
| --- | --- | --- |
| 룩픽 1~12 | 00시 10분부터 22시 10분까지 2시간 간격 | shop_internal.runs에서 source=cron, platform=cloudflare, catch_up, 슬롯별 상태와 저장 수, 빈 결과, 오류 |
| 방문 통계 | 03시 00분 | 실행 결과와 analytics_daily의 최근 집계일 |
| 날씨 | 06시 00분 | 실행 결과와 weather_daily.fetched_at |
| 블로그 | 06시 40분 | 실행 결과와 blog_posts.synced_at. 원본 변경이 없으면 새 저장이 없을 수 있다 |

첫 하루 전체 운영 주기는 12월 25일이다. 모의 시험과 등록 확인만으로 실제 저장 성공을 판단하지 않는다. Worker 예약 이벤트와 DB 결과를 함께 비교한다. [Open-Meteo 약관](https://open-meteo.com/en/terms)에 따라 제휴·광고 운영 시 무료 날씨 API 사용 자격을 검토한다.

### 룩픽 수집

운영 DB에는 shop_full_day(20261224073959), shop_spare_candidates(20261224075458)가 적용됐다. 기존 예약 6개는 오전 슬롯을 유지하고, 오후 6개는 Cloudflare에서만 추가했다. Vercel 설정은 이전 시간표이므로 재가동하지 않는다. 트리거 4개에 하루 작업 총 15회다.

자동 검색은 공개 상품부터 한 번에 최대 8건, 하루 최대 96건이다. 최근 65분의 실행 이력과 상품별 시도 시각으로 호출량을 제한하고 인증·호출 제한 오류에서 중단한다. 약 12시간마다 검색하도록 11시간 45분 이내 시도한 항목은 제외한다. 남은 범위 안에서만 미검색 비공개 후보를 먼저 검색하고, 이후 24시간 지난 비공개 후보를 오래된 순서로 갱신한다. 수집기는 공개 여부를 바꾸지 않는다. hidden_attempted로 비공개 검색 수를 대조한다. 한 키워드당 최대 10개 검색 결과이며 상품 ID가 중복될 수 있다.

비공개 서비스 바인딩 ShopCatchUp은 해당 시각의 10분이 지난 뒤에만 현재 슬롯을 보충할 수 있다. 일반 예약과 같은 날짜·슬롯 키를 사용하므로 재시도 시 중복 검색하지 않는다. 보충 실행은 catch_up=true로 기록한다. 웹에서 /api/cron 경로를 열지 않는다. live 빌드 후 `node scripts/live-cron-local.mjs`로 외부 요청 없이 전체 시간표와 실패 처리를 검사한다.

| 대상 | 설정 | 결과 폴더 | 외부 연결 |
| --- | --- | --- | --- |
| lukemap-stage | wrangler.jsonc | dist | 공개 읽기 전용 workers.dev |
| lukemap-production | wrangler.production.jsonc | dist-production | workers.dev, preview URL, routes, cron 모두 비활성 |
| 웹만 복구할 때 | wrangler.web.jsonc | dist-web | 루트와 www 라우트 2개, 예약 0개 |
| 웹과 예약 운영 중 | wrangler.live.jsonc | dist-live | 두 라우트 유지, 예약 4개 |
| 로컬 모의 시험 | 후보 설정에 오프라인 전용 이름·단계 적용 | dist-offline | 외부 요청 모의 처리, 배포 금지 |

Node 24에서 비밀 파일 없는 독립 작업 폴더를 사용한다. `npm run test:cf:offline`은 가상 공개 변수로 빌드하고 Miniflare에서 인증·지도·쇼핑·블로그·검색·통계를 검사한다. `npm test`는 세션 분할·삭제 및 잘못된 배포 설정에 대한 회귀 검사도 포함한다.

운영 후보 빌드에는 아래 공개 변수 세 개만 사용한다. Vite는 cf-production 모드로 실행한다. 일반적인 wrangler deploy는 직전 빌드의 자동 설정을 선택할 수 있으므로 아래 검사와 대상별 명령을 사용한다.

```sh
npm run build:cf:prod
npm run check:cf:prod
node scripts/smoke-production-local.mjs
npm run typecheck
npm test
```

로컬 검사는 인증 취소, 잘못된 콜백, 익명 관리자 차단, 크론 차단, 대표 주소, 검색 정책을 확인한다. 실제 로그인 성공이나 원격 DB 쓰기를 검사하지 않는다.

웹 전환용 빌드는 `npm run build:cf:web`, 예약 인계용 빌드는 `npm run build:cf:live`다. 세 빌드는 입력 설정 및 생성된 wrangler.json을 검사하고 기존 Wrangler 자동 대상 파일을 복원한다. 기존 후보 배포 명령 `deploy:cf:prod`는 제거했다. 일반 `wrangler deploy`나 설정 파일을 직접 지정한 수동 실행은 저장소의 검사 단계를 우회할 수 있다. 로컬 검사는 원격 연결 상태까지 판단하지 못한다.

승인 후에도 배포 직전 실제 도메인·예약·버전과 승인된 단계가 일치하는지 확인하고, 해당 빌드 폴더의 server/wrangler.json만 사용한다. [keep_vars](https://developers.cloudflare.com/workers/wrangler/configuration/)로 대시보드의 추가 Text 변수를 보존한다. 같은 키를 설정에 정의하면 설정값이 적용된다. 라우트와 예약은 각 단계에 명시한다. 새 빌드에는 코드가 관리하는 LUKEMAP_PHASE가 추가되며 기존 버전의 대시보드에 직접 입력하지 않는다. 초기 후보에는 production, 웹은 web, 인계 후에는 live가 들어간다. 잘못된 단계 또는 실행 주체로 요청하면 503으로 중단한다.

## 운영 설정 인계

Cloudflare 대시보드에서 Workers & Pages → lukemap-production → Settings → Variables and Secrets를 연다. 운영 라우트 2개와 workers.dev 및 Preview URL 비활성 상태를 확인한다. 키 값은 대시보드 보안 입력란에만 입력한다. 시험 Worker, 채팅, Git, 빌드 로그에 넣지 않는다.

| 시점 | 이름 | 용도 |
| --- | --- | --- |
| 웹 전환 전 | ADMIN_USER_ID, ANALYTICS_WRITE_KEY | 관리자 식별, 방문 통계 및 저장 |
| 웹 전환 전 | NOTION_TOKEN, NOTION_BLOG_DATABASE_ID | 블로그 원본 사진 |
| 웹 전환 전 | GEOAPIFY_API_KEY | 주소 검색 |
| 검색 인증 유지 | GOOGLE_SITE_VERIFICATION, NAVER_SITE_VERIFICATION | 기존 공개 메타 태그와 일치 확인 |
| 관리자 수동 수집을 열기 전 | COUPANG_ACCESS_KEY, COUPANG_SECRET_KEY | 쿠팡 상품 검색 |
| 예약 인계 직전 | CRON_SECRET | 내부 예약 요청 인증 |

인증 공급자의 Google Client Secret은 Supabase에 유지한다. GOOGLE_AUTH_ENABLED는 이미 설정했다. /api/cron/* 외부 요청은 live에서도 404다. 예약 핸들러는 Worker 내부에서만 호출한다. 이관 중 두 플랫폼에서 같은 작업을 실행하지 않는다.

## 빌드와 검증

Node 24에서 npm ci로 설치한다. 시험용 작업 폴더에 공개 빌드 변수만 제공한다. NEXT_PUBLIC_SITE_URL은 https://lukearound.com 으로 두고 NEXT_PUBLIC_SUPABASE_URL과 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY는 기존 공개용 값을 사용한다. 서비스 역할 키, 쿠팡, Notion, 통계 쓰기 키와 CRON_SECRET은 시험 환경에 넣지 않는다.

```sh
npm ci
npm run build:vinext
npm run typecheck
node --test scripts/worker.test.mjs scripts/seo.test.mjs
npx wrangler deploy --dry-run --config dist/server/wrangler.json
```

계정과 출력 대상 lukemap-stage를 확인한 뒤 시험 배포에만 다음 명령을 사용한다. 배포 직후에는 이전 버전이 잠시 보일 수 있다.

```sh
npm run deploy:vinext
node scripts/smoke-worker.mjs
```

기존 Next.js 빌드는 npm run build로 검증한다. 두 빌드 도구가 .next/types와 next-env.d.ts를 다시 쓰므로 동시에 실행하지 않는다. npm run typecheck는 Next 라우트 타입을 다시 만든다.

## 시험 주소의 제한

- 공개 페이지와 상품은 익명으로 조회한다. 요청의 쿠키와 인증 헤더를 제거한다. 관리자, 계정, 로그인 콜백, 크론, 통계 쓰기는 403을 반환한다. 검색 로봇의 수집을 막고 페이지에는 noindex를 설정한다. 이 조치는 외부인의 열람을 막는 접근 제어가 아니다.
- 공개 미리보기의 블로그 글은 Supabase에서 표시된다. Notion 파일 URL을 갱신할 NOTION_TOKEN과 NOTION_BLOG_DATABASE_ID가 없어 /images/blog/ 아래 사진 요청은 404로 응답한다. 보호된 운영 후보에서 표지와 본문 사진, 링크 만료 후 재발급을 확인한다.
- 포스터에는 원본 URL을 사용한다. 카드 이미지에 네이티브 sharp가 필요하면 JPEG·PNG 원본 또는 텍스트로 대체한다. 변경 전에 모바일 전송량과 공유 미리보기를 확인한다.
- 사이트맵은 공개 행사 목록에서 지역과 주제별 건수를 함께 계산한다. XML 캐시는 최대 1시간이다. 형식을 바꾸면 worker/index.mjs의 캐시 키도 바꾼다.

## 운영 전환 순서

1. 시험 환경에서 새 배포의 로그, CPU 한도 초과, 요청량, 포스터 및 검색 결과를 점검한다. 별도 테스트 DB와 테스트 계정으로 로그인, 세션 갱신, 관리자 및 쓰기 기능을 확인한다. 현재 공개 미리보기의 쓰기 차단을 풀지 않는다.
2. 별도 운영 Worker는 외부 공개를 막은 상태에서 준비한다. 운영용 비밀값은 Cloudflare Secrets에만 등록한다. OAuth 콜백, CSP, 검색 인증, www 리디렉션과 기존 도메인의 동작을 비교한다. 시험용 LUKEMAP_STAGE 값을 운영 설정으로 재사용하지 않는다.
3. 두 호스트의 CNAME 대상과 TTL Auto를 보존하고 DNS only에서 Proxied로 변경했다. Worker가 두 라우트의 요청을 처리하고 www는 경로와 쿼리를 보존해 대표 HTTPS 주소로 308 응답한다. Google 인증 TXT와 네임서버는 유지한다. 장애 시 먼저 정상 웹 버전으로 복구한다. Vercel 복귀는 기존 대상에서 두 호스트의 정상 응답과 리디렉션을 확인한 뒤에만 두 레코드를 DNS only로 되돌린다. 전파가 끝날 때까지 Worker 라우트를 유지한다.
4. 예약만 중지하는 경우 웹 전용 설정을 배포하고 두 라우트와 트리거 0개를 직접 확인한다. 직전 웹 버전은 abb9e9f4-3050-468d-ae4d-348850359f34였다. 버전 롤백만으로 예약 설정이 바뀐다고 가정하지 않는다. [Cloudflare 변경 전파](https://developers.cloudflare.com/workers/configuration/cron-triggers/)와 실행 중인 작업 종료를 확인한 뒤에만 다른 실행 주체를 켠다. 이전 Vercel 배포에서 402가 발생했으므로 복구 전 정상 응답부터 확인한다.
5. 룩픽 여섯 슬롯의 실제 갱신 결과, 블로그 동기화, 날씨 저장, 통계 집계까지 확인한 뒤 Vercel 유지 범위를 결정한다. AdSense 설정은 별도 작업으로 진행한다.
