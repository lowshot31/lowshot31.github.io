# X-Plore 학습 아틀라스

## 편집 범위

- 원본: https://github.com/lvy010/X-Plore/tree/d45d18d05ac57df4050e87bbc1f5eeeb227c27c8
- 확인일: 2026-12-06 (사용자 시간 기준).
- README Map의 82개 분류, URL 등장 1,438건, 고유 URL 929개. 반복 등장 509건. 비어 있는 알고리즘 메모 분류도 보존한다.
- 원문에 줄바꿈된 RAG 링크가 있으므로 목록 행만 세면 한 소속을 빠뜨린다. check-xplore.mjs가 이 회귀를 검사한다.
- 전체 파일 트리, README Map, repo/github_repos_cn.md, Re:Algo, data/link.md 확인. GitHub Agent README 별도 확인. CSDN LangGraph 본문 접근 실패. 외부 기사 929개 본문 정독·실행·생존 확인은 아님.
- 원본 제목·URL·분류는 출처 색인이다. 한국어 분류, 학습 경로, 실습, 완료 기준은 별도 편집. 원저자의 완료 과정이나 사용자의 실제 학습 완료로 표현하지 않는다.
- README 색인의 갱신 표기 2025-12-05와 저장소 전체 상태를 구분한다. repo 인덱스는 제목/본문 집계 불일치가 있어 별도의 통계로 주장하지 않는다.

## 읽는 순서와 디자인

원본 자료를 찾아 다음 공부를 결정하고, 결과물을 만들고, 완료 기준을 체크한다. 8단계가 연결된 지도→단계별 읽기→선택적 심화→전체 색인→분석과 출처 순서다. 기존 블로그 글과 프로젝트는 유지하며 메뉴와 홈 진입점을 추가한다.

- Apple 공식 [Materials](https://developer.apple.com/design/human-interface-guidelines/materials): 공용 탐색, 필터, 진도 조작에 반투명·blur·안쪽 경계광·약한 그림자. 본문·도면·자료 목록은 안정된 표면. 웹 CSS로 해석했으며 Apple의 네이티브 광학 렌더러를 구현했다는 뜻이 아니다.
- lowshot Journal의 정적 빌드와 light/dark/auto 설정을 재사용한다. 새 학습 페이지는 자체 청록·회색 토큰과 시스템 글꼴을 사용한다. AX Workbench의 적갈색은 해당 실험실의 문맥이므로 이 페이지에 복사하지 않는다.
- 가로 지도는 번호가 있는 순서 목록이고 모바일에서는 같은 DOM 순서의 세로 흐름으로 바뀐다. 장식용 3D는 넣지 않는다.
- Hallmark app screen 범위 적용: 검색·선택·진도 도구이므로 홍보 랜딩의 단어 수·6~9섹션·거대 히어로 규칙을 강제하지 않는다. 사용자 지정 글라스 방향을 유지한다.
- 기존 사이트의 공통 헤더는 모바일에서 줄바꿈하도록 보완한다.

## 검사 판정 기준

- 원본 제목 안의 이모지·대시·말줄임은 편집 장식이 아니라 보존 대상인 서지 정보다. sloplint의 관련 항목은 내용 보존 이유로 오탐 판정한다.
- HTTP·SQL·API·LLM·RAG·CSV·JSON은 기술 약어다. 한국어 문장 안의 대문자 약어를 tracked-capitals 장식으로 읽는 항목은 오탐 판정한다.
- 글라스의 얇은 테두리와 흐린 그림자는 사용자가 지정한 재질의 조합으로 유지한다.
- 실제 선수 조건 문구는 제목 아래로 옮겨 장식형 상단 라벨과 구분한다. 간격을 4px 단위로 정리한다.
- 로컬 미리보기는 CUA의 IAB와 Chrome에서 연결 시간 초과. 캡처 스크립트로 우회하지 않는다. 공개 배포 후 CUA 확인 결과는 별도 기록한다.

## 편집 파일

- xplore-catalog.json: 고정 리비전의 원문 제목·URL·소속, 한국어 분류.
- xplore-plan.mjs: 단계·실습·완료 기준·추가 공식 자료.
- xplore-page.mjs: 정적 HTML 생성. study/x-plore/xplore.css, xplore.js: 화면·브라우저 상태.
- 재생성: `node _journal/build.mjs`.
- 검증: `node _journal/check-xplore.mjs [원본 README 스냅샷 경로]`.
- 진도와 담기는 브라우저 localStorage만 사용한다. 기록 내보내기는 Markdown 파일을 만든다. 기기 간 동기화나 복원 업로드 기능은 없다.
