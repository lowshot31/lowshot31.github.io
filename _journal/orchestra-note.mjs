const revision = 'c0de4a74a6a71913b8feb3a4e71a124a10103b27'
const repository = 'https://github.com/lowshot31/Orchestra-Game-Spec/blob/' + revision

export const orchestraNote = {
  slug: 'orchestra-approval',
  published: '2026-12-06',
  category: 'Orchestra',
  title: '승인 버튼을 누르기 전에 봇이 꺼진다면',
  deck: '게임 기획 봇 Tutti의 Discord 승인 흐름을 따라가며, 다음 관제실에서 무엇을 저장해야 할지 짚어봤다.',
  sections: [
    {
      heading: '사람이 개입할 자리를 어디에 둘까',
      body: [
        'Tutti에 게임 아이디어를 보내면 디자이너 역할이 초안을 쓰고 기술 검토 역할이 의견을 낸다. 디자이너가 그 의견에 답하면 제품 책임자 역할이 세 글을 읽고 위험도를 매긴다. 여기까지가 첫 단계다. 사람이 방향을 고칠 자리는 초안과 반론을 모두 읽을 수 있고 최종 명세는 아직 쓰지 않은 이 순간이다.',
        'Discord 봇은 위험도가 낮으면 곧바로 다음 단계로 넘어간다. 중간이면 15초 뒤에도 대기 목록에 남은 작업을 진행한다. 높으면 스레드에 승인과 수정 버튼을 띄운다. 위험도를 읽을 수 없을 때도 높은 위험으로 처리한다. 수정을 선택해 의견을 제출하면 디자이너가 수정안을 쓸 때와 작성자가 최종 명세를 만들 때 그 의견을 함께 받는다.',
      ],
    },
    {
      heading: '피드백 창을 열어 놓은 15초',
      body: [
        '중간 위험 작업에서 수정 버튼을 누르고 의견을 쓰는 장면을 떠올려 보자. 코드에서 버튼이 하는 일은 입력 창을 여는 것까지다. 대기 목록에서 작업을 꺼내는 시점은 의견을 제출하거나 승인을 확정할 때다. 의견을 다 쓰기 전에 15초가 지나면 자동 진행 쪽이 먼저 작업을 가져갈 수 있다.',
        '봇은 검토 결과와 다음 단계에 필요한 정보를 메모리의 pending_stages에 보관한다. 초안은 파일에 남지만, 건네받은 실행 상태는 봇을 재시작하면 사라진다. 공개 테스트는 모의 어댑터로 검토 결과를 다음 함수에 전달하고 수정 의견이 최종 문서에 담기는지 확인한다. 프로세스를 재시작한 뒤 같은 승인 요청을 되살리는 검증은 이 테스트의 범위 밖이다.',
      ],
    },
    {
      heading: '다음 관제실에서 먼저 확인할 것',
      body: [
        'AX Workbench에서는 검토자가 어느 커밋의 어떤 변경을 보고 결정했는지 남기는 방식부터 실험할 계획이다. 승인 대기 중 새 커밋이 올라오면 화면에 기존 검토 대상과 새 대상을 함께 표시하고, 사람이 새 변경을 검토할 수 있게 한다.',
        '첫 복구 실험은 작게 잡을 수 있다. 승인 요청을 띄운 뒤 관제실을 종료하고 다시 연다. 같은 작업과 검토 대상이 보이는지, 그사이 외부 작업이 끝났다면 최신 상태가 표시되는지 확인한다. 이때 남긴 기록으로 다음 번에 다시 실행할 단계도 정할 수 있다.',
      ],
    },
  ],
  sources: [
    { label: 'Orchestra 인수 문서 · 기획에서 명세까지', url: repository + '/docs/design/orchestra-handoff.md' },
    { label: 'workflow.py · 역할별 입력과 결과 전달', url: repository + '/orchestra/workflow.py' },
    { label: 'discord_bot.py · 수정 창과 대기 상태', url: repository + '/orchestra/discord_bot.py#L105-L158' },
    { label: 'discord_bot.py · 위험도 분기와 최종 처리', url: repository + '/orchestra/discord_bot.py#L434-L528' },
    { label: 'test_workflow.py · 모의 실행의 검증 범위', url: repository + '/tests/test_workflow.py' },
  ],
  nextStep: '승인 대기 중 관제실을 재시작한 뒤, 같은 작업·커밋·요청의 현재 상태를 다시 읽는 실험.',
}
