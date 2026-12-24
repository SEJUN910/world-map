# 루크맵 Cloudflare 배포

2026-12-24 KST에 https://lukearound.com 웹을 Cloudflare Workers로 전환했다. 시험 주소는 https://lukemap-stage.dowoon-app.workers.dev 이다. Cloudflare는 Git 연결 없이 Wrangler로 직접 배포한다. 예약 9개는 Vercel에 남겨 두었다. 전환 직전 Vercel에서 402 DEPLOYMENT_DISABLED가 발생해 다음 자동 실행의 성공 여부는 별도로 확인해야 한다.

## 현재 운영 단계

웹 전환 버전은 `lukemap-production`의 `abb9e9f4-3050-468d-ae4d-348850359f34` (git-facc0f0)이다. 현재 운영 재배포에는 `npm run build:cf:web`과 `node scripts/check-worker.mjs web`을 사용하고 `dist-web/server/wrangler.json`을 명시한다. `production` 후보 설정은 라우트가 비어 있어 그대로 배포하면 웹 연결이 해제된다. `live`는 예약 인계를 결정한 이후에만 사용한다.

| 대상 | 설정 | 결과 폴더 | 외부 연결 |
| --- | --- | --- | --- |
| lukemap-stage | wrangler.jsonc | dist | 공개 읽기 전용 workers.dev |
| lukemap-production | wrangler.production.jsonc | dist-production | workers.dev, preview URL, routes, cron 모두 비활성 |
| 웹 운영 중 | wrangler.web.jsonc | dist-web | 루트와 www 라우트 2개, 예약 0개 |
| 예약 인계 예정 | wrangler.live.jsonc | dist-live | 두 라우트 유지, 예약 4개 |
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

Cloudflare 대시보드에서 Workers & Pages → lukemap-production → Settings → Variables and Secrets를 연다. 도메인과 외부 URL이 없는지 먼저 확인한다. 키 값은 대시보드 보안 입력란에만 입력한다. 시험 Worker, 채팅, Git, 빌드 로그에 넣지 않는다.

| 시점 | 이름 | 용도 |
| --- | --- | --- |
| 웹 전환 전 | ADMIN_USER_ID, ANALYTICS_WRITE_KEY | 관리자 식별, 방문 통계 및 저장 |
| 웹 전환 전 | NOTION_TOKEN, NOTION_BLOG_DATABASE_ID | 블로그 원본 사진 |
| 웹 전환 전 | GEOAPIFY_API_KEY | 주소 검색 |
| 검색 인증 유지 | GOOGLE_SITE_VERIFICATION, NAVER_SITE_VERIFICATION | 기존 공개 메타 태그와 일치 확인 |
| 관리자 수동 수집을 열기 전 | COUPANG_ACCESS_KEY, COUPANG_SECRET_KEY | 쿠팡 상품 검색 |
| 예약 인계 직전 | CRON_SECRET | 내부 예약 요청 인증 |

인증 공급자의 Google Client Secret은 Supabase에 유지한다. GOOGLE_AUTH_ENABLED는 이미 설정했다. CRON_OWNER가 vercel일 때는 외부에서 이 Worker의 /api/cron/* 를 호출해도 404다. 운영 도메인을 전환하기 전에 Vercel Cron이 실제로 호출하는 호스트가 Vercel 배포를 계속 가리키는지 확인한다. 이관 중 두 플랫폼에서 같은 작업을 실행하지 않는다.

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
4. 웹 전환 후 별도로 예약 작업을 인계한다. worker/schedules.mjs의 네 UTC 식은 기존 아홉 실행 시각과 대응한다. Vercel 실행 종료와 스케줄 중단, 중복 실행 방지, 작업별 시간 한도를 확인한다. 그 뒤에만 운영 Worker에서 CRON_SECRET, LUKEMAP_STAGE=production, CRON_OWNER=cloudflare 및 트리거를 적용한다. 복구할 때는 Cloudflare 쪽을 먼저 중단한다.
5. 룩픽 여섯 슬롯의 실제 갱신 결과, 블로그 동기화, 날씨 저장, 통계 집계까지 확인한 뒤 Vercel 유지 범위를 결정한다. AdSense 설정은 별도 작업으로 진행한다.
