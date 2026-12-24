# 루크맵 인증과 공개 페이지 재검증

## 수집 이력

2026-12-24 운영 Supabase에 `shop_run_history`, `shop_history_admin_policy`를 순서대로 적용했다. 서버에 기록된 버전은 Supabase가 발급한 이력 시각을 따른다. 같은 이름의 SQL 파일을 이 DB에 다시 실행하지 않는다. 새 환경에서는 두 파일을 순서대로 실행한다.

- `shop_internal.runs`는 RLS가 적용된다. 익명 역할에는 테이블 읽기나 관리자 이력 조회 권한이 없다. 영구 계정으로 로그인하고 관리자 역할을 가진 사용자만 이력을 읽을 수 있다. 요청 고유 키는 일반 인증 역할에 공개하지 않는다.
- DB 함수 적용 이후에도 기존 수집기가 이력 함수를 호출하지 않으면 기록이 생기지 않는다. 자동 수집은 배포된 실행 주체가 하나만 남아 있어야 한다. 기존 Vercel 코드와 새 수집기를 중복 실행하지 않는다. 전환 시 첫 자연 실행의 슬롯과 실제 저장 결과를 확인한다.
- 운영 수집기의 배포와 DNS 전환은 이 검사에 포함되지 않는다.

## 비공개 시험 재현

Docker 엔진, Node 24, npm ci가 필요하다. 운영 환경 파일을 두지 않은 작업 폴더에서 실행한다.

```sh
docker pull postgres:17-alpine
docker pull node:24-bookworm-slim
docker pull supabase/gotrue:v2.200.0
npm run test:cf:offline
npm run test:cf:private
npm test
```

`scripts/private-auth.mjs`는 호스트에 포트를 열지 않고 외부 네트워크가 없는 임시 컨테이너 안에서 PostgreSQL과 Supabase Auth를 실행한다. 테스트용 이메일 계정으로 로그인하고 발급받은 세션으로 로컬 Worker의 관리자 권한과 갱신·로그아웃을 검사한다. 앱의 나머지 데이터 API는 모의 응답을 쓴다. 실제 로그인에서 확인한 계정 속성으로 별도의 로컬 DB 이력 조회 권한도 검사한다. 실제 Google 계정과 OAuth 제공자 설정은 시험하지 않는다. Google 콜백 처리는 오프라인 모의 검사 범위다.

## 공개 화면 재사용

`worker/public-pages.mjs`는 매개변수가 없는 /korea, /france, /church/history의 기본 한국어 HTML만 대상으로 한다. 자격 증명, 쿠키, 검색어, 언어 설정, RSC, 조건부 요청, 관리자와 쇼핑 화면은 해당되지 않는다. 첫 렌더링은 사용자 헤더를 전달하지 않는 별도 GET으로 수행한다. 서버가 익명 상태, 빈 저장 목록, 완성된 HTML임을 확인할 수 없으면 보관하지 않는다.

같은 Worker 인스턴스에서 페이지당 최대 1MiB, 최대 45초간 재사용한다. 공개 데이터의 기존 재검증 주기에 추가 지연이 생길 수 있다. 브라우저와 CDN에는 no-store를 유지한다. 시험 요청은 X-LukeMap-Cache 헤더의 MISS와 HIT를 구분한다. 헤더가 없는 응답은 재사용 여부를 단정하지 않는다. 콜드 스타트와 다른 인스턴스에서는 다시 렌더링할 수 있다. CPU 및 오류는 시험 버전별로 확인하고 전체 트래픽의 절감률로 일반화하지 않는다.
