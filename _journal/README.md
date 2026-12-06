# AX Workbench 개발 블로그

저장소 루트에서 `node _journal/build.mjs`를 실행하면 글 원문으로 정적 HTML을 생성한다. 글은 이 폴더의 `codex-notes.mjs`, `queue-note.mjs`, `orchestra-note.mjs`에서 편집한다. 이미 공개한 글의 `slug`는 해당 글의 주소에 쓰인다.

브라우저 실험실은 이 사이트에서 `/lab/` 경로를 사용한다. 별도 React 프로젝트 `ax-workbench/demos/enterprise-orchestration-react`에서 `npm run build`를 실행한 뒤 생성된 `dist/index.html`을 이 사이트의 `lab/index.html`로 복사한다. 글만 수정했을 때는 정적 HTML만 다시 생성하면 된다.

## 글의 근거

아래 링크는 글을 작성할 때 읽은 리비전으로 고정했다. 테스트 링크는 검증 시나리오와 단언을 읽은 위치다. 이번 조사에서 해당 저장소의 테스트 스위트나 실제 모델은 실행하지 않았다.

| 글과 확인한 동작 | 문서 | 코드와 테스트 | 확인 범위와 다음 실험 |
| --- | --- | --- | --- |
| **두 리뷰어 중 누가 끝났을까** · 생성 호출과 자식의 작업 상태는 따로 기록된다. | [App Server의 항목 표][items] | [자식 생성][spawn] · [이벤트 변환][mapping] · [외부 v2 타입][item-type] · [자식 ID 테스트][spawn-test] | 같은 커밋의 타입과 로컬 CLI 생성 스키마에서 복수형 수신 필드를 대조했다. 실제 자식 위임과 이벤트 수신은 다음 실험이다. |
| **중지 버튼은 언제 ‘중단됨’이 될까** · 추가 지시는 활성 turn을 지정하고 중단 결과는 마지막 알림에서 읽는다. | [turn 이벤트][turn-doc] | [요청 처리][turn-code] · [추가 지시와 메시지 ID 테스트][steer-test] · [중단 및 종료 뒤 요청 테스트][stop-test] | 공개 모의 서버 테스트의 기대 응답을 확인했다. 개인 관제실에서 중단 요청부터 마지막 알림까지 관측하는 실험이 남아 있다. |
| **실패한 검토는 어디서 다시 시작할까** · 기본 대기 규칙과 재시도 범위를 나누고, 영향을 받는 후속 작업만 다시 계산한다. | [그룹별 대기 정책][queue] · [재실행 범위와 출력][retry-doc] | [CLI의 세 가지 재실행 요청][retry-code] · [모의 HTTP 요청과 출력 테스트][retry-test] | GitHub 서비스의 동작 근거는 문서이고 CLI 코드에서는 요청 접수를 확인했다. 브라우저 데모의 선택 재시도는 로컬 상태 전환이다. 실제 작업 기록을 SHA와 연결하는 과정이 남아 있다. |
| **승인 버튼을 누르기 전에 봇이 꺼진다면** · Tutti의 승인 대기는 메모리에 보관되며 중간 위험도 작업에는 15초 타이머가 있다. | [Orchestra 인수 설계][handoff] | [단계 간 결과 전달][tutti-flow] · [수정 창과 처리 시점][tutti-modal] · [위험도 분기와 대기 목록][tutti-wait] · [모의 협업 테스트][tutti-test] | 코드에서 타이머와 의견 제출 순서를 추적했다. 이번에 Discord에서 재현한 실행 기록은 없다. 재시작 뒤 승인 복원과 검토 대상 커밋 대조는 Workbench의 설계안이다. |

## 디자인 출처

- 글을 주제별로 찾을 수 있게 분류하고 홈에서 대표 글의 제목과 질문을 먼저 보여주는 구성은 [GitHub Engineering](https://github.blog/engineering/)을 참고했다.
- 이어 읽을 글은 보관 목록에서 제목과 요약만으로 탐색할 수 있게 구성했다. 대표 소식에서 다른 글로 이어지는 순서는 [Linear Now](https://linear.app/now)를 참고했다.
- 반투명 재질은 공용 탐색에 적용한다. 본문과 코드 출처는 불투명한 읽기 영역에 둔다. [Apple WWDC25 · Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/)

[items]: https://github.com/openai/codex/blob/f221438b691b8f749d98f22077c93ebe01923fbe/codex-rs/app-server/README.md#items
[spawn]: https://github.com/openai/codex/blob/f221438b691b8f749d98f22077c93ebe01923fbe/codex-rs/core/src/tools/handlers/multi_agents/spawn.rs
[mapping]: https://github.com/openai/codex/blob/f221438b691b8f749d98f22077c93ebe01923fbe/codex-rs/app-server-protocol/src/protocol/event_mapping.rs#L75-L131
[item-type]: https://github.com/openai/codex/blob/f221438b691b8f749d98f22077c93ebe01923fbe/codex-rs/app-server-protocol/src/protocol/v2/item.rs#L314-L336
[spawn-test]: https://github.com/openai/codex/blob/f221438b691b8f749d98f22077c93ebe01923fbe/codex-rs/core/src/tools/handlers/multi_agents_tests.rs#L1009-L1033
[turn-doc]: https://github.com/openai/codex/blob/f221438b691b8f749d98f22077c93ebe01923fbe/codex-rs/app-server/README.md#turn-events
[turn-code]: https://github.com/openai/codex/blob/f221438b691b8f749d98f22077c93ebe01923fbe/codex-rs/app-server/src/request_processors/turn_processor.rs
[steer-test]: https://github.com/openai/codex/blob/f221438b691b8f749d98f22077c93ebe01923fbe/codex-rs/app-server/tests/suite/v2/turn_steer.rs#L220-L364
[stop-test]: https://github.com/openai/codex/blob/f221438b691b8f749d98f22077c93ebe01923fbe/codex-rs/app-server/tests/suite/v2/turn_interrupt.rs#L32-L207
[queue]: https://github.com/github/docs/blob/65078419f0c9041fbb2540a2d561b490af7d558c/data/reusables/actions/actions-group-concurrency.md
[retry-doc]: https://github.com/github/docs/blob/65078419f0c9041fbb2540a2d561b490af7d558c/content/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs.md
[retry-code]: https://github.com/cli/cli/blob/a2e5290fb623f189fd78b631d755e295a454ee42/pkg/cmd/run/rerun/rerun.go
[retry-test]: https://github.com/cli/cli/blob/a2e5290fb623f189fd78b631d755e295a454ee42/pkg/cmd/run/rerun/rerun_test.go
[handoff]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/docs/design/orchestra-handoff.md
[tutti-flow]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/orchestra/workflow.py
[tutti-modal]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/orchestra/discord_bot.py#L105-L158
[tutti-wait]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/orchestra/discord_bot.py#L434-L528
[tutti-test]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/tests/test_workflow.py
