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

- `/play`: 여섯 개의 카드(신규 5페이지, 기존 지도 다트), 링크와 검색용 한·영·중 설명.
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
