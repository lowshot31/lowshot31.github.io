# lowshot31.github.io

[lowshot Journal](https://lowshot31.github.io/)은 lowshot31의 공개 프로젝트를 최신 구현 단위로 묶은 개발 블로그입니다. [프로젝트 목록](https://lowshot31.github.io/#projects)에서 이름이나 기술로 검색하고, 프로젝트별 흐름·구현 결정·검토 범위와 원본 커밋을 확인할 수 있습니다. [개발 노트](https://lowshot31.github.io/#notes)에는 AX Workbench 설계 글과 PR 검토 시뮬레이터가 있습니다.

빌드는 저장소 루트에서 `npm ci` 후 `npm run build`로 실행합니다. [공개 저장소 조사 및 중복 선정 기준](_journal/projects/README.md)과 [기존 개발 노트 안내](_journal/README.md)에 편집 위치와 근거를 기록했습니다.

[X-Plore 학습 아틀라스](https://lowshot31.github.io/study/x-plore/)는 원본의 929개 자료를 82개 분류로 탐색하고, 8단계 실습 로드맵과 4개 심화 경로로 이어가는 학습 페이지입니다. 검색·담기·진도 저장·Markdown 내보내기를 제공하며 진도는 각 브라우저에만 저장됩니다. [조사 범위와 디자인·검증 기록](_journal/xplore-review.md)에 원본 리비전과 편집 기준을 남겼습니다. `node _journal/check-xplore.mjs`로 색인과 단계 연결을 검사합니다.

학습 본문 10편은 `content/study/*.md`에서 생성합니다. 저장소 구조 분석과 자체 실습을 구분했으며, 929개 자료의 한국어 제목 번역과 외부 기사 본문 번역은 별개입니다. 디자인은 기존 `/lab/`의 색상·글라스·타이포그래피를 따릅니다.

[웹 제작 파이프라인](docs/web-pipeline.md)에 선택한 기존 스킬의 실제 CLI 실행, 변경분 컨텍스트, 본문 검증, Obsidian 양방향 학습 노트 동기화와 기존 프로젝트 13개의 읽기용 내보내기를 정리했습니다. 일반 빌드·검사·동기화는 모델을 호출하지 않습니다.
