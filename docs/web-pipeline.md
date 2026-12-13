---
tags: [wiki, web-design, pipeline]
parent: "[[Wiki/Wiki MOC]]"
created: 2026-12-06
cssclasses: [blog-reader]
---

# 웹 제작 파이프라인 — Obsidian에서 블로그까지

> 기존 디자인 스킬을 필요한 작업에만 연결하고, Markdown 본문을 검수한 뒤 정적 블로그로 생성한다.

## 이번에 바로잡은 문제

스킬 파일이 설치되지 않은 문제가 아니었다. 루트 지침은 Hallmark와 웹디자인 기본 구성을 가리키고 있었지만, 첫 구현에서 기존 `/lab/`의 실제 화면과 토큰을 대조하지 않았고 시각 검수 전에 게시했다. GitHub 학습 내용을 본문으로 옮기는 대신 링크 색인에 치우친 것도 잘못이었다.

추가로 자동 실행을 시험한 결과, 전역 Codex CLI는 설정된 모델을 지원하지 않아 400 오류를 냈다. 프로젝트에 공식 CLI 0.174.0을 고정한 뒤 제목 번역 배치가 실행되는 것을 확인했다. 기존 사용자 설정이나 전역 설치를 덮어쓰지 않았다.

## 구조

```mermaid
flowchart TD
    A[사용자 과업과 실제 레퍼런스] --> B[DESIGN.md와 필요한 스킬 선택]
    B --> C[JS 컨텍스트 패키지]
    C --> D[작성 또는 읽기 전용 스킬 검토]
    E[Obsidian 학습 Markdown] --> F[명시 목록 동기화와 충돌 검사]
    F --> G[Marked와 Shiki 정적 빌드]
    D --> G
    G --> H[내용·번역·예제 검사]
    H --> I[실제 브라우저 검수]
    I --> J[Git 커밋과 Pages 게시]
```

`SKILL.md`는 실행 파일이 아니라 모델이 따르는 지침이다. JS가 지침을 읽기만 했다고 스킬을 실행했다고 표시하지 않는다. `review` 명령은 선택한 스킬 원문을 공식 Codex CLI에 전달해 실제 읽기 전용 검토를 실행한다. `build`와 `check`는 모델 없이 실행되는 일반 코드다.

## 시작 명령

작업 폴더: `C:/resume/projects/lowshot31.github.io`

```powershell
npm ci
node tools/web-pipeline.mjs doctor
node tools/web-pipeline.mjs context --mode=design --session=my-web-task
```

출력된 `.pipeline/context-my-web-task.md`를 현재 작업의 에이전트가 읽는다. 여기에는 이 블로그의 지침, 사용자가 지정한 디자인, 웹 기본 구성, 선택한 스킬의 전체 원문이 들어간다. 37개 전체 스킬을 매번 넣지 않는다. 디자인 스킬 외의 설치 항목까지 포함해 `doctor`가 37개 원본과 3,191개 파일의 무결성을 확인했다.

| 작업 | 모드 | 연결할 스킬 |
| --- | --- | --- |
| 새 웹 디자인·큰 개편 | design | Hallmark |
| 전환·진입·스크롤 모션 | motion | better-motion, better-accessibility |
| 키보드·라벨·초점 | accessibility | better-accessibility |
| 조작부 세부 조정 | polish | better-ui, better-motion, better-accessibility |
| 구조도 | diagram | diagram-design |

다른 프로젝트에서는 `--skills-root`로 설치된 스킬 원본 위치를 지정할 수 있다. 이 블로그의 디자인 계약을 다른 제품에 그대로 강제하지 말고 해당 프로젝트의 `DESIGN.md`를 먼저 작성한다.

## 같은 대화에서 변경분만 받기

```powershell
node tools/web-pipeline.mjs context --mode=motion --session=my-web-task
node tools/web-pipeline.mjs context --mode=motion --session=my-web-task --delta
```

파일 해시가 바뀌지 않은 지침은 두 번째 출력에서 경로와 변경 없음 표시로 대체한다. 실제 시험에서 선택 원문의 합계는 36,308바이트였고, 첫 패키지는 36,901바이트, 변경이 없는 재요청 패키지는 580바이트였다. 이는 **전달 텍스트의 바이트 측정**이다. 토큰 또는 요금이 같은 비율로 감소했다고 주장하지 않는다.

`--delta`는 같은 대화가 앞선 원문을 보유할 때만 사용한다. 새 대화, 문맥 유실, 새 CLI 실행에서는 전체 패키지를 전달해야 한다. `review`는 항상 전체 선택 지침을 전달한다.

## 실제 스킬 검토 실행

```powershell
node tools/web-pipeline.mjs review --mode=motion
```

JS가 공식 CLI를 읽기 전용 샌드박스로 실행하고 JSON 결과를 받는다. 결과는 `.pipeline/review.json`, 사용량은 `.pipeline/review-receipt.json`에 저장한다. 입력·캐시·출력 토큰은 CLI가 반환한 값만 기록한다. 검토가 실패하면 종료 코드를 반환한다. 자동 커밋이나 자동 게시를 하지 않는다.

실제 모션 검토 1회의 CLI 반환 사용량은 입력 80,927토큰(캐시 입력 40,320 포함), 출력 1,152토큰이었다. 별도 CLI 실행에는 추가 문맥 비용이 있으므로 전체 비용 절감으로 단정하지 않는다. 변경 없는 번역은 캐시하고, 빌드·검사·동기화는 모델 호출 없이 처리하는 부분이 확실한 절감 경로다.

이 검토는 모션과 접근성의 **코드 검토**다. 실제 화면의 대비·모바일 줄바꿈·스크린리더 동작을 확인했다는 뜻이 아니다. 브라우저 실물 검수는 별도로 기록한다.

## 한국어 번역의 변경분 처리

```powershell
node tools/web-pipeline.mjs translate --batch=120 --all
```

원문 제목의 SHA-256과 ID를 캐시한다. 바뀌지 않은 제목은 재번역하지 않는다. 번역 결과의 누락·중복 ID·중국어 잔존을 검사하며, 실패한 배치를 통과로 저장하지 않는다. 제품 이름과 코드 식별자는 유지하고 중국어 고유명사는 한국어 표기를 검토한다. 결과는 `_journal/xplore-korean.json`이다.

`check`는 학습 Markdown의 한국어 제목, 설명, 본문과 출처 링크 표시명까지 확인한다. Obsidian에 표시되는 `source_titles`에는 같은 순서의 `source_ids`에 대응하는 한국어 제목을 저장한다. 원어 제목은 원문 카탈로그와 웹의 접힌 원문 정보에서 찾을 수 있다. 코드 블록의 입력값과 Xianyu 예제에서 한국어 뜻을 병기한 실제 분류 문자열은 보존한다.

`content/study/xplore-batches/{a,b,c,d}/`의 한국어 학습 글에는 실제로 확인한 내용과 독립적으로 작성한 실습을 표시한다. CSDN 본문과 대조한 저자 백업을 읽었다면 고정 리비전과 경로를 남긴다. 짧은 본문에는 확인한 범위 안에서 해설을 쓰고 별도 예제를 덧붙인다. 본문 접근이 불가능해 공식 문서로 보충한 글은 출처 미확인으로 기록한다. 빌드는 929개 원문 ID마다 열람 상태와 내부 본문 연결이 존재하는지 확인한다.

## X-Plore 원문 본문 커버리지

집필은 `content/study/xplore-batches/{a,b,c,d}/coverage.json`의 범위별 기록을 기준으로 이어간다. 원문 완독 수는 실제로 본문을 열어 확인한 자료만 센다. `partial`, `short`, `body_unavailable`, `not_inspected`는 완독 수에 합치지 않는다. 여러 원문을 한 장으로 묶을 때 Markdown frontmatter의 `source_ids`와 출처 목록을 원문 ID와 대조한다. 각 장은 원문 내용을 한국어로 재설명하고, 예제와 연습 문제는 원문 코드 복제를 피하면서 이해를 돕는 재구성임을 표시한다.

집필 후 `npm run review:xplore`로 한국어 교재를 나누어 `gpt-6.2-astra`에 읽기 전용으로 전달한다. 구조화 결과와 사용량은 `.pipeline/xplore-book-review/`에 저장한다. 초기 검토 결과가 있으면 `npm run review:xplore -- --recheck`로 중요 지적 파일과 새 원고를 검토한다. 재검토에서 발견한 문제를 수정한 뒤 `npm run review:xplore -- --confirm`으로 해당 문제의 해소 여부를 확인한다. 필요하면 `--include=글주소,다른글주소`로 대상을 추가한다. 입력과 모델이 일치하는 검토 기록만 다시 사용한다. 이 모델 검토는 교육 내용·예제·출처 표시를 다루며, 편집자의 원문 열람 기록은 배치별 커버리지에서 확인한다.

새 글만 검토할 때는 `npm run review:xplore -- --only=글주소,다른글주소`를 사용한다. 선택 글 검토는 `.pipeline/xplore-book-selected/`에 기록한다.

Obsidian 열람실에는 웹에 사용한 Markdown 원문을 그대로 동기화한다. 학습실만 업데이트할 때는 다음 순서로 실행한다.

```powershell
node tools/web-pipeline.mjs build
node tools/web-pipeline.mjs check
node tools/web-pipeline.mjs sync-out --vault=C:/Tools/memo --study-only
```

게시할 글을 추가하면 `_journal/xplore-curriculum-groups.json`의 주제 한 곳에 글의 `stage`를 넣는다. 그룹의 배열 순서가 해당 주제의 읽기 순서다. 여러 주제를 거치는 추천 경로는 `_journal/xplore-curriculum.mjs`에서 관리한다. 웹 주제별 목록과 Obsidian의 `X-Plore MOC`가 같은 데이터를 사용한다. 누락한 글, 중복 분류, 없는 글로 연결되는 경로는 빌드에서 잡는다.

## Obsidian에서 본문 작성하고 가져오기

```powershell
node tools/web-pipeline.mjs export
node tools/web-pipeline.mjs sync-out --vault=C:/Tools/memo
# Obsidian에서 01. Projects/X-Plore 안의 학습 Markdown을 편집
node tools/web-pipeline.mjs sync-in --vault=C:/Tools/memo
node tools/web-pipeline.mjs build
node tools/web-pipeline.mjs check
```

학습 글은 `content/study/*.md`가 웹 빌드 입력이다. `publish: true`인 명시된 글만 생성한다. Obsidian의 다른 개인 노트나 비공개 파일을 자동 수집하지 않는다. 양쪽 파일이 모두 바뀌었거나 관리 기록이 없는 기존 파일과 충돌하면 동기화를 멈춘다.

동기화 보호는 `npm run check:sync`로 격리된 fixture에서 검사한다. 왕복·양쪽 변경 충돌·frontmatter 위장·CSS 수정 보호·경로 이탈·백업 매핑 등 13개 CLI 검사를 통과했다. 백업의 `manifest.json`은 원래 경로와 백업 파일 및 전후 해시를 담는다. Windows의 junction 생성 검사는 환경 권한이 필요할 수 있다.

기존 프로젝트 13개는 웹 열람실 데이터에서 Markdown으로 내보낸 **읽기용 스냅샷**이다. 설계도는 Mermaid, 탭은 같은 이름의 목차로 변환했다. 이 스냅샷을 수정했다고 기존 프로젝트 데이터 모듈이 자동으로 갱신되지는 않는다. 학습 본문의 왕복 동기화와 구분한다.

## 빌드와 검수

```powershell
node tools/web-pipeline.mjs build
node tools/web-pipeline.mjs check
node tools/web-pipeline.mjs lint
```

`build`는 HTML과 빌드 시 코드 강조를 생성한다. `check`는 번역 완전성, 원문 해시, 본문·내부 링크와 실행 예제를 검사한다. `lint`는 설치된 Hallmark 정적 스크립트의 결과를 `.pipeline/hallmark-lint.json`에 저장한다. 원문 제목·코드의 특성으로 발생한 경고도 숨기지 않고 검토한다.

브라우저에서 데스크톱·390px·320px, 라이트·다크, 실제 본문 이동, 한국어 검색, 진도 저장, 코드 복사, 키보드 초점을 확인한다. 애니메이션은 reduced motion에서도 읽기와 조작을 유지해야 한다. 게시 뒤에는 Pages 실행과 공개 URL의 새 내용을 확인한다.

## 최신 기술 조사와 적용 선택

2026-12-06에 공식 문서를 우선 조사했다.

| 출처 | 확인한 내용 | 이번 적용 |
| --- | --- | --- |
| [Apple Materials](https://developer.apple.com/design/human-interface-guidelines/materials) | Liquid Glass의 탐색·조작 계층 | 헤더·탭·필터에 적용 |
| [Linear 2026 UI refresh](https://linear.app/changelog/2026-03-12-ui-refresh) | 정보 탐색과 집중을 위한 UI 정리 | 시각적 위계의 참고 후보 |
| [Vercel Geist](https://vercel.com/geist/introduction) | 일관된 웹 구성 요소 | 참고 후보, 브랜드 복제 없음 |
| [Chrome View Transitions](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/consistent-cross-document-transitions) | 미지원 브라우저의 기본 탐색 유지 | CSS 페이지 전환 |
| [MDN Scroll-driven animations](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll-driven_animations) | 스크롤 기반 타임라인 | 읽기 진행과 섹션 진입 |
| [Motion animate](https://motion.dev/docs/animate) | mini와 hybrid의 기능 차이 | 조사만 함, 필요한 효과는 WAAPI 사용 |
| [Astro 6](https://astro.build/blog/astro-6/) | 콘텐츠 컬렉션·폰트 등 | 조사만 함, 기존 생성기 유지 |
| [Marked](https://marked.js.org/) | Markdown 파싱 | 18.4.0을 빌드에 사용 |
| [Shiki](https://shiki.style/guide/install) | 빌드 시 코드 토큰 색상 생성 | 4.6.0 사용 |
| [Codex 비대화형 실행](https://learn.chatgpt.com/docs/non-interactive-mode) | CLI의 구조화 출력과 자동 실행 | 읽기 전용 스킬 검토·번역 |

새 라이브러리를 많이 넣는 것을 최신 디자인의 기준으로 삼지 않는다. 실제 적용한 기술, 조사만 한 후보, 검증하지 않은 동작을 구분한다.

## 저장 및 확인 기록

2026-12-06 실제 보관함 `C:/Tools/memo`에 저장했고 sync-in 재실행은 변경 0건이었다. 기존 Retroma 테마와 개인 노트는 보존하고 새 blog-reader 문서에만 CSS를 적용했다. 블로그는 Chrome에서 실제 본문·한국어 검색·진도 유지와 320px/390px를 확인했다. Obsidian 네이티브 앱 연결은 도구 응답 만료로 화면 검수를 마치지 못했다. 스크린리더 실청취와 모든 브라우저 검수 역시 별도 미확인 항목이다.
