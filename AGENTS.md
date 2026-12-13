# lowshot Journal 작업 규칙

사용자가 지정한 디자인 기준은 이 저장소의 `/lab/`이다. 프로젝트 설명은 사용자의 기존 열람실 내용을 보존한다. 다른 기본 테마나 스킬의 취향보다 사용자의 지정이 우선한다.

1. 웹 작업 시작 시 `node tools/web-pipeline.mjs context --mode=design`을 실행하고 출력된 컨텍스트 파일을 읽는다. 모션 작업은 `--mode=motion`, 접근성은 `--mode=accessibility`를 사용한다. 기본 스킬은 기존 AX Workbench의 Hallmark이며 원본을 수정하지 않는다.
2. `DESIGN.md`와 `docs/web-pipeline.md`의 실제 적용 범위를 먼저 읽는다. 기존 화면을 유지하라는 요청이면 내용·탭·예시·코드를 새로 요약하지 않는다.
3. 레퍼런스 URL이 있으면 구현 전에 실제 화면과 소스 토큰을 확인하고 적용 위치를 기록한다. 정적 검사만으로 화면 검수를 통과했다고 쓰지 않는다.
4. 학습 본문은 `content/study/` 아래 Markdown에서 재귀 생성한다. GitHub 내용을 정리해 달라는 요청을 외부 링크 목록으로 대체하지 않는다. X-Plore 본문 집필은 `content/study/xplore-batches/{a,b,c,d}/`에 둔다. 각 글에 원문 ID, URL, 열람 상태와 예제·연습 문제를 기록하고 `coverage.json`은 실제 열람 수만 반영한다. 저장소나 원문에 본문이 없는 항목은 제목만으로 내용을 지어내지 않는다. 원문 해설·제목 번역·자체 실습을 구분한다.
5. 한국어 UI에서 중국어 원문은 접힌 출처 영역에 둔다. 번역 누락·원문 변경은 `node tools/web-pipeline.mjs check`로 확인한다.
6. `build`, `check`, `review`는 별개의 단계다. CLI 스킬 검토는 코드 검토이며 브라우저 실물 검수의 대체물이 아니다. 검수 결과는 `.pipeline/`에 저장한다.
7. `context --delta --session=<같은 대화의 ID>`는 이 대화에서 이미 읽은 지침에만 쓴다. 새 대화와 새 CLI 프로세스에는 전체 선택 지침을 공급한다.
8. Obsidian 동기화는 명시한 manifest의 파일만 처리한다. 기존 수기 노트는 덮어쓰지 않는다. 내보내기·가져오기 충돌 시 멈추고 변경 내용을 보존한다. 블로그 게시에는 별도의 Git 명령을 사용한다.
