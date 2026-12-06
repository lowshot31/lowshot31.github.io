# 공개 프로젝트 원장

글별 화면과 시연의 버전, 구현 그림의 근거, 이번 디자인에 실제로 적용한 참고 사례는 [시각 자료 검토 기록](visual-review.md)에 정리했다.

2026년 12월 6일 lowshot31의 공개 소유 저장소 19개를 목록화했다. 중복은 프로젝트 단위로 합쳤다. 기본 브랜치, 별도 개발 브랜치, 공개 태그와 릴리스, 해당 디렉터리의 마지막 변경을 대조했다. 복사된 자료는 파일 내용과 Git blob을 비교했다. 과거 목업·배포·테스트 기록은 해당 버전의 근거로 쓴다.

| 공개 저장소 | 반영 |
| --- | --- |
| note-pilot, gidne, Orchestra-Game-Spec | Note Pilot, Gidne, Orchestra / Tutti 각각 한 편. [버전·코드·실행 확인](products-review.md) |
| tutti-game-artifacts, tutti-game-test | Orchestra가 낸 명세와 게임 예제를 Orchestra 글에 연결했다. |
| quietscroll-music, quietscroll-downloads | QuietScroll에서 이어진 Voryve 한 편. 최신 RC5 릴리스 뒤 개발 브랜치의 추가 변경은 기록 문서와 내보내기 도구를 고친 커밋 한 건이다. [최신 브랜치 비교](https://github.com/lowshot31/quietscroll-music/compare/6ae163b82847a9355f09905c54759946b2d3c81c...fdd06fb04e1b9685e99cb9aa4f90dee9f3ef9b48) |
| dev-archive | 하위 프로젝트와 CRM·홈페이지의 관계, 독립 저장소에 이어진 작업을 추적했다. [경로별 조사](archive-review.md) |
| SimpleFuncs | 아카이브와 중복된 수집기·카테고리 변환은 한 편씩, 게임은 별도 한 편으로 작성했다. [파일 단위 비교](more-review.md) |
| Qwen3-TTS | 원본 기본 브랜치 대비 포크에 추가한 FastAPI API를 다뤘다. 음성 모델의 원작자는 Qwen 팀이다. 공개 브랜치는 main 하나였고 별도 태그는 없었다. dev-archive의 연동 문서를 이 작업과 연결했다. [포크의 API 코드](https://github.com/lowshot31/Qwen3-TTS/tree/8ae96a40c59a8a565092186691af354da4cc376a/api) |
| crmrepo, globalT, Portfolio | 각각 기본 출력 예제, 기능 기획 문서, 제목만 있는 README다. 검토한 파일과 브랜치는 [조사 기록](more-review.md)에 있다. |
| claude-code, oh-my-codex, X-Plore, test | 메타데이터에서 기본 브랜치에 원본보다 앞선 커밋이 없었다. claude-code는 GitHub가 저장소를 비활성화해 추가 브랜치와 파일은 확인할 수 없었다. |
| github_test | 원본 대비 추가 변경은 README 커밋 한 건이다. [변경 커밋](https://github.com/lowshot31/github_test/commit/b1c02b0fc54a831f5796fd0b526b9db36330e0f1) |

## 편집과 시각 자료

글 데이터는 `products.mjs`, `archive.mjs`, `more.mjs`, `other.mjs`에 있다. 고유 slug가 고정 주소가 된다. 같은 프로젝트의 새 버전은 기존 글을 갱신한다. 저장소 루트에서 `node _journal/build.mjs`를 실행해 홈, 프로젝트 글, 개발 노트와 실험실 테마를 갱신한다.

각 글의 `#architecture`에는 해당 리비전의 구성요소, 전달 데이터와 설계 결정이 있다. [대표 제품](architecture-products.mjs), [업무 시스템과 자동화](architecture-archive.mjs), [API·데이터 가공·게임](architecture-other.mjs)에서 프로젝트별 설계 근거를 관리한다. 홈의 프로젝트 열람실에서도 같은 설계도와 기술 비교, 동작 예시를 읽을 수 있다.

`reading-products.mjs`, `reading-archive.mjs`, `reading-other.mjs`에 서로 다른 입력의 처리 사례 두 가지와 파일별 한국어 해설을 둔다. 원문의 위치와 버전은 글 안에서 펼쳐 본다. URL은 편집 시의 검증 자료로 사용하며 해설이 빠진 프로젝트는 빌드를 중단한다.

Voryve의 추천·음원 심층 해설은 `voryve-playback.mjs`, 가수별 한도 비교는 `voryve-queue.mjs`에서 관리한다. 가상 입력으로 재현한 규칙, 당시 코드와 테스트, 후속 실험 제안을 구분한다.

Note Pilot의 노트 편집, Orchestra의 기획 검토, Gidne의 Market Pulse 집계는 홈과 상세 글이 같은 기능 해설 데이터를 읽는다. 그림과 조건별 예시, 기술 선택, 개선안의 주장별 출처와 검증 조건은 [Note Pilot](notes-engine-review.md), [Orchestra](orchestra-engine-review.md), [Gidne](gidne-engine-review.md)에 있다. 홈의 공유 주소는 `?project=<slug>&view=feature#projects`, 상세 글의 비교 예시는 `#mechanism-example`이다.

세 프로젝트의 코드 원문은 [분기별 발췌](core-snippets.mjs), Voryve는 [Kotlin 발췌](voryve-snippets.mjs)에 있다. 리비전을 갱신할 때 표시한 시작 행부터 `code` 전체를 원문과 대조하고 해당 분기를 보여주는 예시 연결도 확인한다. 상세 글에서 `#core-code`로 바로 읽을 수 있다.

다음 과제의 후보 비교는 [기업 사례 조사](../enterprise-research.mjs)에, 실행 가능한 합성 원장 실험은 [정산 모듈](../../lab/settlement/settlement.mjs)에 있다. 새 실험은 홈에서 대표 프로젝트 목록과 별도로 소개한다.

새 글에도 `#technology`를 작성한다. 각 선택이 해결하는 요구, 대안과 그 비용, 버전을 고정한 원문을 함께 적는다. 문서가 당시 판단을 설명할 때는 ‘당시 설계 문서’, 코드로 선택의 효과를 해석한 경우에는 ‘코드 기반 검토’로 표시한다. 아키텍처나 기술 검토가 비어 있으면 빌드를 중단한다.

저널의 대표 글과 목록 분리는 [GitHub Engineering](https://github.blog/engineering/), 짧은 소개에서 작업별 글로 이어지는 구성은 [Linear Now](https://linear.app/now)를 참고했다. 반투명 재질은 공용 탐색과 이미지 위 조작에 썼다. [Apple의 재질 가이드](https://developer.apple.com/videos/play/wwdc2025/219/)

Note Pilot의 유리 책, Orchestra의 금속 모빌, Gidne의 아크릴 시세판은 이 블로그용으로 생성한 개념 표지다. 구현 흐름은 해당 글의 공개 소스에 맞춰 HTML로 그렸다. 표지 변경과 스크롤 모션은 동작 줄이기 설정을 따른다.
