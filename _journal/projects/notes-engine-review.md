# Note Pilot 편집 동작 근거표

2026년 12월 6일 공개 원격 저장소 `lowshot31/note-pilot`의 기본 브랜치, 태그, 최신 릴리스를 확인했다. 기본 브랜치 `main`과 최신 정식 릴리스 태그 `0.1.8`은 모두 `86929491ab3fba6dcd35c2ae194959c4e6f6358a`를 가리킨다. 이전 태그는 `0.1.7`이다. 아래의 코드·테스트 경로는 모두 0.1.8 기준이다. [릴리스](https://github.com/lowshot31/note-pilot/releases/tag/0.1.8) · [리비전](https://github.com/lowshot31/note-pilot/tree/86929491ab3fba6dcd35c2ae194959c4e6f6358a)

## 조사 범위

공개 트리에서 설계 문서는 `docs/ARCHITECTURE{,.ko,.ja}.md`, 배포 문서는 `docs/RELEASE{,.ko,.ja}.md`를 확인했다. 별도 ADR 디렉터리는 보이지 않는다. 아키텍처 문서의 설계 목표, 볼트 액션, 검토 모달, 데이터 흐름, 알려진 트레이드오프를 한국어판에서 읽었다. 배포 가이드에서 Obsidian이 실제로 설치하는 `main.js`를 확인한 뒤 해당 파일의 패널·명령 진입점과 `lib`의 동작을 대조했다.

## 주장과 반영 위치

| 주장 | 설계·코드·테스트 | 확인 상태 | 사이트 반영 |
| --- | --- | --- | --- |
| 패널은 현재 노트 또는 선택 구절과 질문을 사용하고, 이어 묻는 경우 최근 메시지 최대 여섯 개를 질문에 포함한다. | `docs/ARCHITECTURE.ko.md`의 컨텍스트 빌더, `main.js`의 buildPromptFromMarkdownView·buildQuestionWithHistory·askWithCurrentNote, `lib/context-builder.js`, `tests/context-builder.test.js` | 실제 패널과 명령의 선택 조건 대조. 선택 영역 명령에서 공백만 선택하면 모델 요청 전에 중단한다. | 흐름, 작동 방식 |
| 공급자별 응답을 답변 텍스트로 읽은 뒤에 파일 작업을 찾는다. | `docs/ARCHITECTURE.ko.md`의 모델 API 레이어, `lib/llm-client.js`, `main.js`의 askModelWithPrompt·askWithCurrentNote | 공개 구현 열람. 공급자 호출·로그인·사용자 데이터 전송은 수행하지 않았다. | 흐름, 코드 근거 |
| JSON 예시, 일반 답변, 지원하는 파일 변경 제안을 서로 구분한다. | `lib/vault-actions.js`의 parseVaultActionJson·isVaultActionPayload·extractVaultActionJsonFromModelAnswer, `tests/vault-actions.test.js` | 여러 작업이면 모두가 지원되는 작업이고 경로가 있어야 판별을 통과한다. 상대 경로 자체는 실제 실행 때 다시 검사한다. | 작동 방식, 예시 1 |
| 패널의 쓰기 의도에 맞춘 평문 대체 제안은 취소할 수 있다. | `main.js`의 askWithCurrentNote·reviewAndApplyAppendFallbackFromAnswer, `lib/vault-actions.js`의 hasVaultWriteIntent·buildAppendCurrentNoteActionJson | 패널에서만 이 호출 순서를 확인했다. 승인하지 않으면 모델 답변은 채팅에 남고 해당 파일 쓰기는 수행되지 않는다. | 예시 1·2 |
| 저장 위치 버튼은 원 경로의 파일 이름을 선택한 기준 폴더로 옮긴다. | `main.js`의 buildPathBaseOptions·rewriteActionPathsForBase·PromptPreviewModal.updateActionJson·reviewAndApplyVaultActionsFromAnswer, `lib/vault-actions.js`의 type 별칭 처리 | 현재 폴더 선택 시 중간 디렉터리는 유지되지 않는다. 실제 적용은 검토 창이 돌려준 JSON을 다시 파싱한다. | 예시 3, 기술 선택 |
| 여러 작업을 기다리며 순서대로 수행하므로 앞선 변경이 남을 수 있다. | `main.js`와 `lib/vault-actions.js`의 executeVaultActions·executeVaultAction, `tests/vault-actions.test.js`의 순차 처리 테스트 | 성공 경로는 원본 테스트. 후행 작업이 없는 파일을 참조하는 경우는 아래의 별도 모의 실험에서 확인했다. | 예시 4, 기술 선택, 개선 실험 |
| 별도 질문 명령은 답변 표시 파일을 생성한다. | `main.js`의 askModelAboutMarkdownView·reviewAndApplyVaultActionsFromAnswer·showModelAnswer | 변경 제안의 취소 후에도 이 호출자는 답변용 노트를 생성할 수 있다. 채팅 패널과 명령 팔레트의 결과를 구분했다. | 작동 방식 |
| 검토 요약의 갱신과 묶음 사전 점검을 개선할 수 있다. | `main.js`의 PromptPreviewModal.onOpen·updateActionJson, executeVaultActions | 개선 제안. 위치 버튼은 요약을 다시 그리고 수동 JSON 입력에는 같은 갱신 경로가 없다. 사전 시뮬레이션과 변경 중 요약 갱신을 구현한 것으로 기술하지 않았다. | 개선 실험 |

## 실행으로 확인한 범위

공개 리비전의 `tests/context-builder.test.js`와 `tests/vault-actions.test.js`를 Node에서 실행해 문맥 구성 6개와 파일 처리 20개가 모두 통과했다. 실제 Obsidian 대신 메모리 파일 목록을 사용한다. 공급자 요청과 개인 노트 읽기는 실행하지 않았다.

본문의 네 사례는 고정 커밋에서 읽은 실제 함수로 한 번 더 확인했다. `main.js`의 두 검토 메서드와 위치 변경 함수, `lib/vault-actions.js`의 파싱·실행기를 사용했다. 검토 창 응답은 명시된 승인·취소 값으로 대체하고, 패널이 정식 작업을 찾지 못했을 때만 대체 제안을 호출하는 순서를 그대로 적용했다. 이 실험은 화면을 클릭한 GUI 검사와 구분한다.

| 같은 초기 상태에서의 가상 입력 | 확인된 메모리 저장소·패널 결과 |
| --- | --- |
| 일반 설명 요청과 평문 답변 | 검토 호출 0회. 채팅의 문장은 보존되고 기존 회의 노트는 그대로였다. |
| 같은 평문 답변, “현재 노트에 추가해줘”, 검토 취소 | append_note와 기존 경로가 검토에 전달됐다. 취소 후 기존 노트의 내용은 그대로였다. |
| type을 쓴 새 노트 제안, “현재 폴더” 선택 후 승인 | `프로젝트/봄/결정.md`에 예시의 Markdown 두 줄을 저장했다. 원래 제안한 `초안/결정.md`는 생성되지 않았다. |
| 새 결정 노트 생성 → 없는 점검표에 추가 → 새 공유 노트 생성 | 두 번째 단계에서 대상 파일 없음 오류가 발생했다. 첫 노트는 남았고 마지막 노트는 생성되지 않았다. |
