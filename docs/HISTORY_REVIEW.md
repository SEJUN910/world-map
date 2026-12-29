# 루크맵 교회사 검수와 광고 준비

## 배포 전 검사

- `npm run history:audit`는 공개 국가, 사건, 인물, 해설 간 연결과 세 언어 필수 항목을 확인한다. 빌드에서도 같은 검사를 수행하며 누락이나 깨진 참조가 있으면 배포용 파일을 만들지 않는다.
- `npm run history:audit -- --write`는 GitHub에서 읽을 수 있는 `docs/history-review.json`을 갱신한다. 역사 원고를 고친 뒤 이 파일의 변경도 함께 검토한다. 위키 단독 출처, 본문 연도 집합 차이, 최근 현황 연도의 경과는 검토 후보로만 취급한다. 자동 검사는 사료의 정확성이나 외부 링크의 응답을 보증하지 않는다.
- 월요일 오전 9시(한국 시간) AI 작업은 공개 저장소의 후보를 읽고 한 번에 최대 3건까지 세 언어 초안과 근거를 제시한다. 운영 파일을 직접 변경하지 않는다. 승인한 문단의 인용 번호와 확인일을 갱신하고 `updated`는 실제 편집일로 기록한다.
- `npm test`, `npm run typecheck`, `npm run test:cf:offline` 이후 `node scripts/check-history-cache.mjs`로 격리된 Worker를 검사한다. 운영 주소로 전수 검사를 하지 않는다.

## AdSense

[사이트 소유권 확인](https://support.google.com/adsense/answer/7584263?hl=ko)에 쓰는 공개 메타 태그와 ads.txt는 광고 노출과 분리했다. 실제 송출 전 다음 조건을 모두 확인한다.

1. Google에서 사이트가 준비됨 상태인지 확인하고 수동 반응형 광고 단위의 식별자를 설정한다. 페이지 전체 자동 광고를 켜지 않는다.
2. 실제 데이터 사용에 맞는 개인정보 고지와 [Google의 동의 관리 요구사항](https://support.google.com/adsense/answer/13554116?hl=ko)을 적용하고 거부·철회 동작을 시험한다.
3. [Google의 CSP 문서](https://support.google.com/adsense/answer/16283098?hl=en-GB)를 참고해 광고가 들어갈 문서에서만 스크립트 정책을 검증한다. 캐시에서 동일한 nonce를 재사용하지 않는다. 현재 보안 정책은 외부 광고 스크립트를 차단한다.
4. 세 조건을 충족한 뒤에만 `src/lib/adsense.ts`의 상태를 반영한다. 교육·번역 해설 5편의 본문 종료 후 한 자리만 사용한다. 심사 중에는 외부 광고 요청도 빈 영역도 생성하지 않는다.
