export const queueNote = {
  slug: "retry-the-failed-branch",
  published: "2026-12-06",
  category: "작업 대기열",
  title: "실패한 검토는 어디서 다시 시작할까",
  deck: "PR의 변경 검토는 끝났고 테스트 검토가 멈췄다. GitHub Actions의 동시 실행 규칙과 CLI 코드에서 결과를 다시 쓸 조건을 찾았다.",
  sections: [
    {
      heading: "같은 PR에 요청이 세 번 들어왔다",
      body: [
        "첫 커밋 A를 검토하는 동안 B와 C가 연달아 들어온다고 하자. GitHub Actions에서는 같은 저장소 안에서 동시 실행 그룹을 지정할 수 있다. 기본 대기 정책을 쓰면 A는 계속 실행되고, 대기 중이던 B는 C로 교체된다. 실행 중인 A까지 취소하려면 cancel-in-progress를 켜야 한다.",
        "이 정책은 최신 커밋의 검토 결과만 필요한 상황에 어울린다. 반면 서로 다른 두 수정 요청이 같은 작업 디렉터리에 파일을 써야 한다면 둘 다 처리할 이유가 있다. Workbench의 대기열을 설계할 때는 먼저 요청이 앞선 요청을 대체할 수 있는지 정하고, 대기 사유에는 어느 작업과 쓰기 범위가 겹치는지 표시하려 한다.",
      ],
    },
    {
      heading: "다시 계산할 결과의 경계를 정한다",
      body: [
        "GitHub의 재실행 문서에는 특정 작업을 다시 돌리면 그 결과에 의존하는 후속 작업도 실행된다고 적혀 있다. 재실행 대상에서 빠진 작업은 이전 시도의 출력을 유지한다. 재실행에는 최초 이벤트와 같은 커밋 SHA와 Git 참조가 쓰인다.",
        "변경 검토와 테스트 검토가 독립적이고 마지막 요약이 두 결과를 함께 읽는 경우를 생각해 보자. 같은 커밋에서 테스트 검토만 실패했다면 변경 검토 결과를 보존할 수 있다. 마지막 요약은 새 테스트 결과를 받아 작성해야 한다. 그사이 C로 커밋이 바뀌었다면 기존 결과에는 원래 검토한 SHA를 남겨 두고 C에 대한 검토를 새로 시작하는 편이 맞다.",
      ],
    },
    {
      heading: "버튼을 누른 뒤 무엇을 표시할까",
      body: [
        "GitHub CLI의 rerun.go는 전체 재실행, 실패 작업 재실행, 특정 작업 재실행을 서로 다른 API 경로로 보낸다. 특정 작업을 고르면 작업 ID로 대상을 먼저 조회한다. 요청에 성공했을 때 CLI가 출력하는 메시지는 재실행을 요청했다는 뜻이다. 최종 결과를 확인하는 일은 별도다.",
        "현재 Workbench의 브라우저 데모에서 테스트 검토를 재시도하면 변경 검토의 완료 상태가 유지된다. 이 동작은 타이머로 재현한다. 실제 실행기를 붙이는 단계에서는 어느 커밋의 몇 번째 시도인지 기록하고, 작업 이벤트가 도착한 뒤에 실행 중이나 완료로 표시할 계획이다.",
      ],
    },
  ],
  sources: [
    {
      label: "GitHub Docs · 같은 그룹의 실행과 대기 규칙",
      url: "https://github.com/github/docs/blob/65078419f0c9041fbb2540a2d561b490af7d558c/data/reusables/actions/actions-group-concurrency.md",
    },
    {
      label: "GitHub Docs · 재실행 범위와 이전 시도의 출력",
      url: "https://github.com/github/docs/blob/65078419f0c9041fbb2540a2d561b490af7d558c/content/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs.md",
    },
    {
      label: "GitHub CLI · rerun.go의 요청 처리",
      url: "https://github.com/cli/cli/blob/a2e5290fb623f189fd78b631d755e295a454ee42/pkg/cmd/run/rerun/rerun.go",
    },
  ],
  nextStep: "예제 PR 하나에서 같은 SHA의 재시도와 새 SHA의 검토를 각각 실행해, 화면이 어떤 결과를 재사용했는지 추적한다.",
};
