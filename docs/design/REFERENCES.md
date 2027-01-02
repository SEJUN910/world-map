# LukeMap — 디자인 자료 수집 및 채택 검토

조사일: 2027-01-02 KST. 아래는 검색 결과의 재인용이 아니라 공식 저장소의 실제 파일을 GitHub API로 열고, 릴리스/커밋/라이선스를 대조한 목록이다. 날짜는 **저장소 스냅샷 커밋일(UTC)** 또는 릴리스일이며 개별 SKILL.md의 최종 수정일이라고 단정하지 않는다. GitHub 릴리스와 main이 다르면 구분한다. 스킬·CLI·훅은 설치 또는 실행하지 않았다. 본 문서는 원문 복제가 아닌 위치/버전/판단의 기록이다.

## 채택 우선순위

| 우선순위 | 출처 / 버전 | 채택할 부분 | 비고 |
|---|---|---|---|
| 필수 | Anthropic frontend-design, 2026-12-22 main 스냅샷 | 주제에 맞는 독자적 아트디렉션, 불필요한 카드·영문 라벨·번호·그라데이션 검토 | Apache-2.0 (개별 스킬 LICENSE.txt) |
| 필수 | OpenAI Frontend prompt instructions (공식 웹, GPT-5.5용으로 표기) | 실제 작업 화면 우선, 시각 자료와 계층, 화면 렌더 후 검증 | 공개 문서; 링크 참조 |
| 필수 | Google DESIGN.md 0.5.0 (npm 및 12-09 소스 검증) | 사람이 읽는 규칙과 YAML 토큰을 한 문서에 보존, lint/diff/export | 포맷 alpha; 저장소 Apache-2.0. npm 메타데이터 license 없음 표시, 재배포 전 확인 |
| 필수 | Vercel Web Interface Guidelines 1.1.0, 12-11 main | 접근성, 조작, 폼, 상태, 성능, 발견 사항 파일:줄 기록 | 원본 guidelines 저장소 MIT. wrapper README의 MIT 표기와 달리 root LICENSE 파일 404; wrapper 전체 복제 보류 |
| 추천 | Impeccable skill 4.13.24 beta (01-01 릴리스) | 시각 판단과 browser/detector 증거 분리, critique/distill/polish | Apache-2.0. beta 및 외부 엔진/자동 훅, 전체 설치 보류 |
| 추천 | Taste Skill 2.6.0 (12-17 릴리스) | 제품 맥락별 레이아웃, 실제 또는 권리 확인 이미지, 담백한 카피, 실브라우저 비교 | MIT. SKILL.md에 실행 훅 포함; 텍스트만 참조 |
| 보조 | UI/UX Pro Max 2.15.0 안정 릴리스(08-13), main 2027-01-02 | 접근성·상호작용·레이아웃 검색 자료, 색상/폰트 후보 비교 | MIT. main이 릴리스보다 새로움; 실제 스타일이나 폰트의 권리를 자동 보증하지 않음 |
| 보조 | Google Stitch extract-design-md, 12-22 main | 기존 CSS/컴포넌트에서 실제 토큰과 관례를 추출 | Apache-2.0. Stitch MCP 실행 불필요 |
| 보조 | OpenAI Build Web Apps 0.1.2, 12-23 main | 새로운 화면의 시각 레퍼런스와 실제 구현 비교, QA | 플러그인 메타데이터 MIT 표시; 독립 LICENSE 파일 확인 안 됨 |

## 원본 파일 인덱스 (고정 버전)

### 1. Anthropic
- [frontend-design/SKILL.md](https://github.com/anthropics/skills/blob/719bc4d770751e89b8937629f83a2f87bcdef070/skills/frontend-design/SKILL.md) — blob `a5333457c414d20d625f307df945842c0952ecc3`
- [개별 LICENSE.txt](https://github.com/anthropics/skills/blob/719bc4d770751e89b8937629f83a2f87bcdef070/skills/frontend-design/LICENSE.txt)
- 핵심: 다른 서비스에도 그대로 붙일 수 있는 화면인지 판단하고, 정보 구조를 장식보다 먼저 설계. 모든 화면에 동일한 개성 연출을 강제하는 것은 피한다.

### 2. OpenAI
- [공식 Frontend prompt instructions](https://developers.openai.com/api/docs/guides/frontend-prompt) ([Markdown](https://developers.openai.com/api/docs/guides/frontend-prompt.md), 모델 타깃 GPT-5.5)
- [GPT-5.4 프론트엔드 디자인 가이드 (2026-03-20)](https://developers.openai.com/blog/designing-delightful-frontends-with-gpt-5-4)
- [frontend-app-builder/SKILL.md](https://github.com/openai/plugins/blob/e9ae26d8afef9899c8e7cf6b3d50b1755d337cf3/plugins/build-web-apps/skills/frontend-app-builder/SKILL.md), [plugin 0.1.2 metadata](https://github.com/openai/plugins/blob/e9ae26d8afef9899c8e7cf6b3d50b1755d337cf3/plugins/build-web-apps/.codex-plugin/plugin.json)
- [design-qa/SKILL.md](https://github.com/openai/plugins/blob/e9ae26d8afef9899c8e7cf6b3d50b1755d337cf3/plugins/product-design/skills/design-qa/SKILL.md)
- 적용: 기존 작업 화면 개선은 기존 디자인 시스템을 먼저 따른다. 새 UI의 참조 화면이 있으면 동일 상태·동일 크기로 비교한다. 실제 결과 없는 코드 자체 검사는 시각 검증으로 부르지 않는다.

### 3. Google DESIGN.md / Stitch
- [DESIGN.md spec (main 0.5.0)](https://github.com/google-labs-code/design.md/blob/326ec860e51fce0241ce4d750df0fe880a374759/docs/spec.md), [package.json](https://github.com/google-labs-code/design.md/blob/326ec860e51fce0241ce4d750df0fe880a374759/packages/cli/package.json), [npm 0.5.0](https://www.npmjs.com/package/%40google/design.md?activeTab=versions), [LICENSE](https://github.com/google-labs-code/design.md/blob/326ec860e51fce0241ce4d750df0fe880a374759/LICENSE)
- [GitHub releases/latest](https://github.com/google-labs-code/design.md/releases/latest)는 조사 시 0.4.0이었으나 최신 main과 npm은 0.5.0을 표시했다.
- [Stitch extract-design-md/SKILL.md](https://github.com/google-labs-code/stitch-skills/blob/5f0a59a4b58fd4e1eac60b95447bfb8005412902/plugins/stitch-design/skills/extract-design-md/SKILL.md), [LICENSE](https://github.com/google-labs-code/stitch-skills/blob/5f0a59a4b58fd4e1eac60b95447bfb8005412902/LICENSE).
- 적용: 현재 CSS 토큰을 그대로 기록하고, 디자인 규칙의 변경을 Git diff에서 검토. 자체 스타일 시스템을 새 패키지로 통째로 교체하지 않는다. 포맷 검사는 별도 승인/검토 후 버전을 고정하여 실행한다.

### 4. Vercel
- [web-design-guidelines/SKILL.md 1.1.0](https://github.com/vercel-labs/agent-skills/blob/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/web-design-guidelines/SKILL.md)
- [번들 rules](https://github.com/vercel-labs/agent-skills/blob/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/web-design-guidelines/references/command.md), [고정된 원본](https://github.com/vercel-labs/web-interface-guidelines/blob/434b7f91364665f2f733b310ec54809bf8f37937/command.md), [원본 MIT LICENSE](https://github.com/vercel-labs/web-interface-guidelines/blob/434b7f91364665f2f733b310ec54809bf8f37937/LICENSE)
- 적용: 독립된 정적 코드 검토로 활용. 원문 rules 스냅샷은 매 실행 시 외부 최신 파일을 받아 실행하는 방식이 아니다. 시각적 취향 판단의 대체물도 아니다.

### 5. Impeccable (2027-01-01)
- [4.13.24 beta release](https://github.com/pbakaus/impeccable/releases/tag/skill-v4.13.24)
- [SKILL.md](https://github.com/pbakaus/impeccable/blob/3218a373c398ad857585bed1bf3c3ea86576fbc1/plugin/skills/impeccable/SKILL.md), [critique](https://github.com/pbakaus/impeccable/blob/3218a373c398ad857585bed1bf3c3ea86576fbc1/plugin/skills/impeccable/reference/critique.md), [critique-rubric](https://github.com/pbakaus/impeccable/blob/3218a373c398ad857585bed1bf3c3ea86576fbc1/plugin/skills/impeccable/reference/critique-rubric.md), [LICENSE](https://github.com/pbakaus/impeccable/blob/3218a373c398ad857585bed1bf3c3ea86576fbc1/LICENSE).
- 적용: 화면 관찰과 기계적인 오류 탐지의 증거를 분리하고, 사용자 작업별 우선순위를 잡는다. beta 엔진 및 스크립트는 설치하지 않았다.

### 6. Taste Skill (2026-12-17)
- [2.6.0 release](https://github.com/Leonxlnx/taste-skill/releases/tag/v2.6.0), [SKILL.md](https://github.com/Leonxlnx/taste-skill/blob/7de35f0ae302b709f3d3e402d637288bd0298632/skills/taste-skill/SKILL.md), [copywriting](https://github.com/Leonxlnx/taste-skill/blob/7de35f0ae302b709f3d3e402d637288bd0298632/skills/taste-skill/references/writing.md), [MIT LICENSE](https://github.com/Leonxlnx/taste-skill/blob/7de35f0ae302b709f3d3e402d637288bd0298632/LICENSE).
- 적용: 모호한 감성 문구를 줄이고 구체적인 장소/행동/조건을 명시. 한국어 문구에 맞게 자체 규칙을 작성한다. 템플릿이나 서드파티 사진을 실제 여행지로 오인시키지 않는다.

### 7. UI/UX Pro Max
- [안정 릴리스 2.15.0](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/releases/tag/v2.15.0), [릴리스 SKILL.md](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/a38d04c3d5c298c851dbe5e6ee1965ee3de42cb5/.claude/skills/ui-ux-pro-max/SKILL.md).
- [2027-01-02 main 최신 SKILL.md](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/4904191fb2b6a56c90d6b8cd10c50462a578dd29/.claude/skills/ui-ux-pro-max/SKILL.md), [MIT LICENSE](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/4904191fb2b6a56c90d6b8cd10c50462a578dd29/LICENSE).
- 적용: 검색 가능한 보조 자료로만 사용. 이미 정해진 브랜드에 새 조합을 무조건 덮어쓰지 않는다.

## 적용의 경계
- 외부 스킬은 참고 자료다. 프로젝트 정책보다 우선하지 않으며, SKILL.md의 명령/훅/툴 호출/외부 업로드를 그대로 실행하지 않는다. 인증·API 키·유료 기능·전역 설치 없음.
- 고정 버전 파일의 내용이나 라이선스가 변경되면 차이를 읽고 필요한 부분만 갱신한다. 별도 허가 및 의존성/라이선스 검토 없이 원본 프로젝트 전체를 vendoring하지 않는다.
- 접근성의 기준은 [WCAG 2.2](https://www.w3.org/TR/WCAG22/)이다. 주 조작 영역 44px는 우리 프로젝트의 권장 목표이며, WCAG AA 2.5.8 최소 24 CSS px(예외 있음)과 구분한다.
- 실제 코드 검증과 디자인 만족도 평가는 별개다. 원본 도구를 설치·실행하거나 효과를 A/B 테스트하지 않았으므로 어떤 스킬도 개선을 보장한다고 단정하지 않는다.
