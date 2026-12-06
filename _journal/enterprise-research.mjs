const sources = {
  tossEngineering: 'https://toss.tech/article/payments-legacy-6',
  tossTransactions: 'https://docs.tosspayments.com/reference#transaction-객체',
  stripePayouts: 'https://docs.stripe.com/reports/payout-reconciliation',
  delightRoom: 'https://medium.com/delightroom/배포가-두렵지-않은-팀-만들기-argo-rollouts로-카나리-배포-자동화하기-c60a23a46da3',
  socar: 'https://tech.socar.kr/data/2023/01/24/build-fms-data-pipeline-2',
  karrot: 'https://medium.com/daangn/dbt와-airflow-도입하며-마주한-7가지-문제들-61250a9904ab',
};

export function enterpriseResearch() {
  return `<section id="research" class="enterprise-research" aria-labelledby="research-heading">
    <h2 id="research-heading">다음 프로젝트로 정산 예외 검토를 고른 이유</h2>
    <p>PR 검토에서는 개발자가 바꾸려는 코드를 읽는다. 이번 과제의 출발점은 이미 발생한 거래다. 주문 한 건이 두 번 부분 취소됐는데 PG 정산표에는 한 번만 보인다면, 운영자는 어느 거래를 다시 확인해야 할까? 국내 팀이 공개한 운영 사례 가운데 입력과 결과를 직접 재현할 수 있는 세 업무를 비교했다.</p>
    <div class="research-candidates">
      <article class="research-candidate">
        <h3>정산 운영팀은 어떤 거래에서 차이가 났는지 찾아야 한다</h3>
        <p>토스페이먼츠 정산 플랫폼팀은 거래별로 결과를 저장하고 계산 당시의 계약 조건을 함께 보관하도록 바꿨다. 덕분에 합계에서 시작해 문제가 된 거래를 좁히고 실패한 건만 다시 처리할 수 있었다. 같은 결제에서도 승인과 각 부분 취소에는 별도의 거래 키가 생긴다. <a href="${sources.tossEngineering}">토스페이먼츠 정산 개편기 · 2025.12.11</a> · <a href="${sources.tossTransactions}">토스페이먼츠 거래 객체 · 2026.12.06 확인</a></p>
        <p>Stripe의 자동 지급 대사 보고서는 지급 묶음을 결제·환불·수수료로 나눠 확인하게 한다. 보고 기간은 지급이 Stripe 잔액에 반영된 날짜로 고른다. 같은 날짜의 은행 입금액만 보면 묶음의 구성 거래를 놓칠 수 있다. <a href="${sources.stripePayouts}">Stripe 지급 대사 보고서 · 2026.12.06 확인</a></p>
        <dl><dt>개인 구현의 입력과 난점</dt><dd>합성 주문 거래와 모의 PG 정산표 두 벌. 한 주문의 두 취소와 같은 거래의 중복 행을 구별해야 한다.</dd><dt>완료 조건</dt><dd>불일치 행에서 양쪽 근거와 차액을 읽고, 수정본으로 같은 기간을 다시 비교하면 해소한 예외만 사라진다.</dd></dl>
      </article>
      <article class="research-candidate">
        <h3>배포 담당자는 새 버전에 트래픽을 더 보내도 될지 판단한다</h3>
        <p>딜라이트룸은 새 버전으로 트래픽을 나눠 보내고 Argo Rollouts가 Datadog 지표를 확인하도록 했다. 공개한 설정은 HTTP 5xx 응답 비율을 판정에 쓴다. 요청이 없는 구간도 통과하도록 설정했으며, 글에서는 개발 환경의 적은 트래픽 때문에 임계값 검증이 어려웠다고 설명한다. <a href="${sources.delightRoom}">딜라이트룸 카나리 배포 자동화 · 2025.12.17</a></p>
        <dl><dt>개인 구현의 입력과 난점</dt><dd>두 버전의 작은 API에 같은 종류의 합성 요청을 보내고 시간대별 요청 수와 오류 수를 남긴다. 적은 표본과 공통 의존 서비스 장애를 새 버전의 결함으로 오인하기 쉽다.</dd><dt>완료 조건</dt><dd>정상 구간은 다음 단계로 진행하고, 새 버전만 악화되면 이전 버전으로 돌린다. 표본이 부족하거나 양쪽이 함께 악화되면 보류 근거를 남긴다.</dd></dl>
      </article>
      <article class="research-candidate">
        <h3>데이터팀은 어느 날짜의 집계부터 다시 돌릴지 정한다</h3>
        <p>쏘카 FMS 팀은 Redshift 집계와 MySQL 데이터 마트가 일치하는지 확인하고 연료량 범위 같은 규칙을 따로 검사했다. 실패 결과는 데이터베이스에 남기고 Slack으로 알렸다. 당근은 백필할 모델과 날짜 범위를 받아 날짜별 실행과 실패를 확인하는 반자동 파이프라인을 만들었다. <a href="${sources.socar}">쏘카 데이터 품질 검사 · 2023.01.24</a> · <a href="${sources.karrot}">당근의 모델별 백필 · 2024.01.29</a></p>
        <dl><dt>개인 구현의 입력과 난점</dt><dd>합성 운행 기록과 날짜별 집계 테이블을 로컬 DB에 둔다. 원천 기록 오류인지 집계에서 빠진 행인지 먼저 밝혀야 재처리할 범위가 정해진다.</dd><dt>완료 조건</dt><dd>집계 누락이면 승인받은 날짜만 다시 계산해 차이를 없앤다. 원천 값이 잘못됐다면 해당 기록을 표시하고, 같은 날짜를 두 번 실행해도 집계 행 수가 늘지 않아야 한다.</dd></dl>
      </article>
    </div>
    <p class="research-verdict"><strong>정산을 먼저 구현한 이유는 답을 검산할 수 있기 때문이다.</strong> 별도 계정이나 트래픽 수집 없이 두 원장의 정수 금액을 직접 더해 결과를 확인할 수 있다. 취소 거래 한 건을 빼거나 같은 줄을 다시 넣었을 때 누가 어떤 차이를 확인해야 하는지도 즉시 보인다. 배포 과제에는 관측할 요청량이, 데이터 복구 과제에는 시간별 원천과 집계의 기준이 먼저 필요하다.</p>
  </section>
  <section id="roadmap" class="enterprise-research" aria-labelledby="roadmap-heading">
    <h2 id="roadmap-heading">데모 다음에 무엇을 검증할까?</h2>
    <p>현재 작업대는 합성 거래 원장과 정산 명세를 거래별로 비교하고, 명세 합계를 모의 입금액과 한 번 더 대조한다. 담당자가 차이를 확인하고 정정 명세를 받아 다시 실행하는 과정은 브라우저 한 세션 안에서 재현된다. 새로고침하면 처음 자료로 돌아간다.</p>
    <ol class="research-roadmap">
      <li><h3>같은 자료를 다시 넣어도 같은 결론이 나오는가</h3><p>다음 구현은 입력 파일의 버전, 개별 거래, 적용한 규칙과 결과를 함께 저장한다. 동일한 파일을 두 번 제출하거나 처리 중간에 재시작해도 거래가 중복되지 않아야 한다. 수정본을 제출하면 운영자는 이전 결과와 새 결과를 대조할 수 있어야 한다.</p></li>
      <li><h3>누가 어떤 근거로 예외를 닫았는가</h3><p>운영자에게는 검토 기록을 남길 권한을, 조회자에게는 근거를 열람할 권한을 부여한다. 완료 기준은 조회자가 예외를 닫을 수 없고, 운영자의 판단에는 입력 버전과 이유가 남는 것이다.</p></li>
      <li><h3>설명 초안이 실제 차이를 가리키는가</h3><p>앞선 검증을 통과한 뒤 읽기 전용 AI가 예외 행과 규칙 설명을 받아 담당자용 문장을 초안으로 쓸 수 있다. 근거 행과 금액을 인용하는지 검사하고 모델이 멈춰도 같은 금액 대조와 수동 검토를 끝낼 수 있어야 한다.</p></li>
    </ol>
  </section>`;
}
