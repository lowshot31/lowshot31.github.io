const codexRevision = 'https://github.com/openai/codex/blob/f221438b691b8f749d98f22077c93ebe01923fbe/codex-rs';

export const codexNotes = [
  {
    slug: 'parallel-review',
    published: '2026-12-06',
    category: '병렬 검토',
    title: '두 리뷰어 중 누가 끝났을까',
    deck: 'Codex가 일을 맡긴 순간과 리뷰어가 답을 돌려준 순간을 구분해서 읽는다.',
    sections: [
      {
        heading: '한 변경에 두 가지 질문을 던진다면',
        body: [
          'PR 하나를 열고 한 리뷰어에게는 변경이 기존 호출부를 깨뜨리는지, 다른 리뷰어에게는 그 상황을 잡을 테스트가 있는지 묻고 싶다. 먼저 끝난 답부터 읽으려면 어느 리뷰어가 배정됐는지, 누가 실제 답을 냈는지가 화면에 따로 보여야 한다.',
          'Codex 0.137.0에서 부모 에이전트가 자식을 생성하는 경로를 따라갔다. 생성 시작 이벤트에는 호출 ID와 보낸 스레드가 들어간다. 생성이 성공하면 같은 호출 ID를 가진 종료 이벤트에 새 스레드 ID와 그때의 에이전트 상태가 담긴다.',
        ],
      },
      {
        heading: '생성 완료 뒤에도 리뷰는 진행 중이다',
        body: [
          '서버가 이 이벤트를 화면용 항목으로 바꿀 때 호출의 상태는 status에, 자식별 마지막 상태는 agentsStates에 넣는다. 생성 호출은 completed여도 그 자식은 running일 수 있다. Workbench에서는 이 순간에 부모와 자식 사이의 선을 잇고 리뷰 카드는 ‘진행 중’으로 둘 계획이다.',
          '실패도 이 차이를 드러낸다. 새 스레드 ID가 없는 생성 실패는 호출 기록에 남길 수 있다. 그 기록만으로는 트리에 추가할 리뷰어가 누구인지 알 수 없다.',
        ],
      },
      {
        heading: '표의 예제와 실제 타입을 맞춰 봤다',
        body: [
          '이 버전 README의 항목 표에는 collabToolCall과 단수형 receiverThreadId가 나온다. 같은 커밋에서 외부로 내보내는 v2 타입과 로컬 CLI가 생성한 스키마를 확인하면 항목 이름은 collabAgentToolCall이고 받는 쪽은 receiverThreadIds 배열이다. 연결 코드는 이 스키마를 기준으로 작성할 예정이다.',
          '저장소에는 자식 생성 도구가 식별자를 돌려주는 테스트가 있다. Workbench에서 아직 확인할 것은 내 로컬 연결에 실제로 어떤 자식 상태와 결과 문구가 도착하는지다. 지금 데모의 두 리뷰어는 브라우저에서 재생하는 예시다.',
        ],
      },
    ],
    sources: [
      { label: 'Codex 0.137.0 · 프로토콜의 항목 표', url: `${codexRevision}/app-server/README.md#items` },
      { label: '부모가 자식을 생성하는 코드', url: `${codexRevision}/core/src/tools/handlers/multi_agents/spawn.rs#L50-L208` },
      { label: '생성 이벤트가 화면용 항목이 되는 과정', url: `${codexRevision}/app-server-protocol/src/protocol/event_mapping.rs#L75-L131` },
      { label: '협업 호출의 v2 타입', url: `${codexRevision}/app-server-protocol/src/protocol/v2/item.rs#L314-L336` },
      { label: '자식 식별자를 확인하는 테스트', url: `${codexRevision}/core/src/tools/handlers/multi_agents_tests.rs#L1009-L1033` },
    ],
    nextStep: '예제 변경 하나를 부모 Codex에 맡기고 호출 ID, 실제 자식 ID, 마지막 상태가 순서대로 어떻게 들어오는지 기록한다.',
  },
  {
    slug: 'turn-timeline',
    published: '2026-12-06',
    category: '실행 기록',
    title: '중지 버튼은 언제 ‘중단됨’이 될까',
    deck: '같은 작업에 지시를 보태고 실행을 멈출 때, 화면 상태를 바꾸는 기준을 찾았다.',
    sections: [
      {
        heading: '작업 안에서 무슨 일이 있었는지 남기기',
        body: [
          '검사가 오래 걸려 중지 버튼을 눌렀다고 하자. 다음 날 화면에 ‘완료’만 보인다면 테스트가 끝난 건지, 내가 검사를 중단한 건지 알 수 없다. 그래서 타임라인의 단위를 Codex App Server의 구조와 맞춰 보기로 했다.',
          'thread는 대화 전체이고, turn은 한 번의 지시로 시작한 실행이다. 그 안의 메시지나 명령은 각각 item이다. 0.137.0 문서에 따르면 실행 중에는 item 단위로 시작·진행·종료 알림이 오고, 실행 전체의 결말은 turn/completed에 담긴다. 종료 알림의 이름은 성공과 실패, 중단에 모두 같다. 화면의 문구는 그 안의 상태를 읽어 정해야 한다.',
        ],
      },
      {
        heading: '추가 지시는 어느 실행에 도착했나',
        body: [
          '검사 도중 “실패한 테스트부터 봐 줘”라고 덧붙일 때 turn/steer는 현재 실행의 ID를 expectedTurnId로 받는다. 사용자가 화면을 읽는 사이 다른 실행이 시작되면 서버는 ID 불일치를 돌려준다. 일반 실행은 지시를 더 받을 수 있고 전용 리뷰나 수동 문맥 압축 실행에서는 거절한다.',
          '저장소의 모의 서버 테스트는 추가 지시 응답의 turnId가 처음 실행의 ID와 같은지 확인한다. 이어서 입력에 붙인 clientUserMessageId가 사용자 메시지 이벤트에 되돌아오는지도 본다. 이 방식이면 화면에서 보낸 지시와 실제 접수된 메시지를 한 줄에 연결할 수 있다.',
        ],
      },
      {
        heading: '사용자가 누른 때와 서버가 멈춘 때',
        body: [
          'Workbench에서는 클릭 직후 ‘중단 요청 중’을 표시하고, 대상 실행의 turn/completed에서 interrupted를 받았을 때 ‘중단됨’으로 바꿀 계획이다. Codex 테스트도 오래 걸리는 명령을 시작해 중단을 요청한 뒤 마지막 상태를 검사한다. 이미 끝난 실행에 같은 요청을 보내면 오류가 돌아오는 사례도 있다.',
          '이때 멈춘 범위는 해당 실행이다. 별도로 띄운 백그라운드 터미널은 계속 동작할 수 있다. 재접속한 사람이 무슨 일이 있었는지 판단하도록 마지막으로 확인된 이벤트와 그 대상을 함께 남기려 한다.',
        ],
      },
    ],
    sources: [
      { label: 'Codex 0.137.0 · 실행 이벤트', url: `${codexRevision}/app-server/README.md#turn-events` },
      { label: '중단 및 추가 지시의 예제', url: `${codexRevision}/app-server/README.md#example-interrupt-an-active-turn` },
      { label: '추가 지시의 대상과 오류 처리', url: `${codexRevision}/app-server/src/request_processors/turn_processor.rs#L749-L854` },
      { label: '중단 요청 처리 코드', url: `${codexRevision}/app-server/src/request_processors/turn_processor.rs#L1205-L1268` },
      { label: '같은 실행에 지시가 도착하는 테스트', url: `${codexRevision}/app-server/tests/suite/v2/turn_steer.rs#L220-L364` },
      { label: '중단과 중복 요청 테스트', url: `${codexRevision}/app-server/tests/suite/v2/turn_interrupt.rs#L32-L207` },
    ],
    nextStep: '관제실이 시작한 일반 작업 한 건에 추가 지시와 중단을 차례로 보내고, 화면의 기록을 실제 서버 알림과 대조한다.',
  },
];
