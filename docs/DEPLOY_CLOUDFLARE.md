# 루크맵 Cloudflare 시험 배포

시험 주소는 https://lukemap-stage.dowoon-app.workers.dev 이다. 현재 운영 주소 https://lukearound.com 과 예약 작업은 Vercel에서 유지한다. 이 저장소의 Wrangler 설정은 시험용이며 DNS 연결이나 예약 트리거가 없다. Git 연결 없이 Wrangler로 직접 배포한다.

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
3. 운영 도메인 변경 전에 루트와 www의 기존 레코드 유형, 값, 프록시 상태를 기록한다. 승인 후 두 웹 주소만 전환하고 Google 인증 TXT, 네임서버 및 다른 서비스는 유지한다. 장애 시 Worker 연결을 해제하고 기존 웹 레코드와 프록시 상태를 복원한다. Vercel은 복구 검증까지 보존한다.
4. 웹 전환 후 별도로 예약 작업을 인계한다. worker/schedules.mjs의 네 UTC 식은 기존 아홉 실행 시각과 대응한다. Vercel 실행 종료와 스케줄 중단, 중복 실행 방지, 작업별 시간 한도를 확인한다. 그 뒤에만 운영 Worker에서 CRON_SECRET, LUKEMAP_STAGE=production, CRON_OWNER=cloudflare 및 트리거를 적용한다. 복구할 때는 Cloudflare 쪽을 먼저 중단한다.
5. 룩픽 여섯 슬롯의 실제 갱신 결과, 블로그 동기화, 날씨 저장, 통계 집계까지 확인한 뒤 Vercel 유지 범위를 결정한다. AdSense 설정은 별도 작업으로 진행한다.
