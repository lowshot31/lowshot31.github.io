const codex = 'https://github.com/openai/codex/blob/f221438b691b8f749d98f22077c93ebe01923fbe/codex-rs/';
const docs = 'https://github.com/github/docs/blob/65078419f0c9041fbb2540a2d561b490af7d558c/';
const cli = 'https://github.com/cli/cli/blob/a2e5290fb623f189fd78b631d755e295a454ee42/';
const orchestra = 'https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/';

export const noteEvidence = {
  [codex + 'app-server/README.md#items']: {
    id: 'items-table',
    text: '문서의 항목 표는 협업 호출을 collabToolCall로 부르고 수신자를 단수형 receiverThreadId로 적는다. 아래 v2 타입 해설과 맞춰 보면 같은 커밋에서도 문서 예시와 실제 필드 이름이 어긋난 지점을 찾을 수 있다.',
  },
  [codex + 'core/src/tools/handlers/multi_agents/spawn.rs#L50-L208']: {
    id: 'spawn-events', section: 1,
    text: '자식 생성을 시작하고 끝낼 때 같은 호출 ID로 이벤트를 보낸다. 생성에 성공하면 종료 이벤트에 새 스레드 ID와 그 시점의 상태를 담고, 부모에게 돌려줄 응답에도 자식 ID를 적는다.',
  },
  [codex + 'app-server-protocol/src/protocol/event_mapping.rs#L75-L131']: {
    id: 'spawn-status', section: 2,
    text: '생성 시작 시점에는 수신자 목록이 비어 있다. 종료 이벤트에서는 호출 자체의 성공·실패를 판단한 뒤, 새 스레드 ID가 있으면 그 ID를 키로 자식의 현재 상태를 따로 기록한다.',
  },
  [codex + 'app-server-protocol/src/protocol/v2/item.rs#L314-L336']: {
    id: 'collab-type', section: 3,
    text: 'v2 타입은 협업 호출의 상태, 수신 스레드 ID 목록, 대상별 마지막 상태를 각각 담는다. 리뷰어가 둘이라면 화면은 수신자 목록을 순회하고 각 ID로 상태를 찾아 표시할 수 있다.',
  },
  [codex + 'core/src/tools/handlers/multi_agents_tests.rs#L1009-L1033']: {
    id: 'spawn-test',
    text: '테스트는 작업 이름 없이 자식 생성을 요청한 뒤 응답의 agent_id가 문자열인지, 별칭이 있는지 검사한다. 자식이 검토 결과를 돌려주는 단계는 이 테스트에서 실행하지 않는다.',
  },

  [codex + 'app-server/README.md#turn-events']: {
    id: 'turn-events', section: 1,
    text: '문서는 실행 한 건을 turn/started부터 turn/completed까지로 정의한다. 마지막 이벤트의 상태에는 완료·중단·실패가 모두 올 수 있고, 중간에 일어난 메시지와 도구 호출은 개별 항목 이벤트로 전달된다.',
  },
  [codex + 'app-server/README.md#example-interrupt-an-active-turn']: {
    id: 'interrupt-example',
    text: '중단 예제는 스레드 ID와 실행 ID를 보내고 종료 알림에서 interrupted를 확인한다. 따로 띄운 백그라운드 터미널을 정리하려면 해당 스레드에 별도의 정리 요청을 보내야 한다.',
  },
  [codex + 'app-server/src/request_processors/turn_processor.rs#L749-L854']: {
    id: 'steer-target', section: 2,
    text: '서버는 추가 지시가 가리키는 expectedTurnId를 확인한다. 실행이 이미 끝났거나 ID가 바뀐 경우와, 대상이 전용 리뷰나 문맥 압축 실행이라 입력을 받을 수 없는 경우를 각각 다른 오류로 돌려준다.',
  },
  [codex + 'app-server/src/request_processors/turn_processor.rs#L1205-L1268']: {
    id: 'interrupt-handler', section: 3,
    text: '실행 ID가 있는 중단 요청은 대상이 현재 실행과 맞는지 먼저 검사한다. 서버는 요청을 대기 목록에 기록하고, 정상적으로 중단 명령을 보낸 경우 실제 중단 이벤트가 도착할 때까지 응답을 보류한다.',
  },
  [codex + 'app-server/tests/suite/v2/turn_steer.rs#L220-L364']: {
    id: 'steer-test',
    text: '모의 서버에서 실행 중에 보낸 추가 지시의 응답 ID를 처음 실행 ID와 대조한다. 메시지 이벤트에도 클라이언트가 붙인 ID가 돌아오는지 검사해, 화면의 입력과 서버가 받은 메시지를 연결할 근거를 제공한다.',
  },
  [codex + 'app-server/tests/suite/v2/turn_interrupt.rs#L32-L207']: {
    id: 'interrupt-test',
    text: '한 테스트는 오래 걸리는 명령을 도중에 멈추고 종료 이벤트의 상태가 interrupted인지 검사한다. 다른 테스트는 정상 종료한 실행에 뒤늦게 중단을 요청하고 서버가 오류를 돌려주는지 확인한다.',
  },

  [docs + 'data/reusables/actions/actions-group-concurrency.md']: {
    id: 'concurrency', section: 1,
    text: '같은 저장소와 동시 실행 그룹에서 기본 대기 정책을 쓰면 새 작업이 앞서 대기 중인 작업을 교체한다. 이미 실행 중인 작업도 취소할지는 cancel-in-progress로 따로 지정한다.',
  },
  [docs + 'content/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs.md']: {
    id: 'rerun-outputs', section: 2,
    text: '최초 실행과 같은 커밋 SHA와 Git 참조로 재실행한다. 특정 작업을 고르면 그 출력에 의존하는 후속 작업까지 다시 돌리고, 대상에 들지 않은 작업은 직전 시도의 출력을 후속 작업에 제공한다.',
  },
  [cli + 'pkg/cmd/run/rerun/rerun.go']: {
    id: 'rerun-request', section: 3,
    text: 'CLI는 전체 실행, 실패한 작업 묶음, ID로 고른 개별 작업에 서로 다른 재실행 요청을 보낸다. 요청 성공 직후 출력하는 문구는 접수를 뜻하며 이 명령은 새 시도의 종료까지 기다리지 않는다.',
  },

  [orchestra + 'docs/design/orchestra-handoff.md']: {
    id: 'orchestra-handoff',
    text: '인수 문서는 Discord에서 실행을 시작하면 스레드에 역할별 메시지를 올리고 승인이나 수정 의견을 받는 흐름을 설명한다. 명세·진행 기록 등 파일로 남는 산출물과 이후 팀 작업 공간에 추가하려던 기능도 구분해 둔다.',
  },
  [orchestra + 'orchestra/workflow.py']: {
    id: 'review-stage', section: 1,
    text: '첫 함수는 초안, 기술 검토, 디자이너의 반론을 모아 위험도를 판정한다. 다음 함수는 이 검토 상태를 이어받고, 사람이 적은 의견이 있으면 수정안 생성과 최종 명세 작성 양쪽에 전달한다.',
  },
  [orchestra + 'orchestra/discord_bot.py#L105-L158']: {
    id: 'feedback-modal', section: 2,
    text: '수정 버튼을 누르면 입력 창이 열리고 제출할 때 최종 처리 함수에 의견이 전달된다. 봇이 초기화될 때 pending_stages는 빈 딕셔너리로 만들어지므로, 입력 창을 열었다는 동작만으로는 대기 상태를 보존할 수 없다.',
  },
  [orchestra + 'orchestra/discord_bot.py#L434-L528']: {
    id: 'approval-race',
    text: '낮은 위험은 바로 진행하고 중간 위험은 15초 뒤에도 대기 목록에 실행 키가 있는지 확인한다. 최종 처리를 먼저 시작한 쪽이 키를 꺼내므로, 중간 위험 작업에서 의견을 쓰는 도중 자동 승인이 앞설 수 있다.',
  },
  [orchestra + 'tests/test_workflow.py']: {
    id: 'approval-test', section: 3,
    text: '모의 어댑터로 사람의 수정 의견이 메시지와 최종 명세 파일에 들어가는지 검사한다. 검토와 마무리를 나눠 호출하는 테스트도 같은 프로세스에서 두 함수를 이어 실행하므로 재시작 후 승인 복구는 별도 검증이 필요하다.',
  },
};
