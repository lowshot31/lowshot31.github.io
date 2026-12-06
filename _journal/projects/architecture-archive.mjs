const revision = 'e4bb6764d8ce485aa0cdd5d4f7e246df00561798';
const source = (label, path) => ({
  label,
  url: 'https://github.com/lowshot31/dev-archive/blob/' + revision + '/' + path.split('/').map(encodeURIComponent).join('/'),
});
const crm = 'Pre_Dev/force-app/main/default/';
const shop = 'Global_in/Sell_Buy/src/main/java/com/sell_buy/sell_buy/api/';

export const archiveArchitecture = {
  'pre-dairy': {
    title: '영업 리드는 여러 명에게 공유하고 배송 대리점은 한 곳을 지정한다',
    technology: [
      { name: 'SOQL의 DISTANCE 정렬',
        reason: '문의 위치와 업종이 정해지면 Salesforce가 같은 업종의 배정 기준을 찾고, 문의 좌표에서 가까운 순서로 세 건까지 돌려준다. Apex는 이미 추려진 후보만 받는다.',
        alternative: '모든 좌표를 읽어 Apex에서 거리를 계산하면 조회 결과와 정렬 대상이 커진다. 현재 방식도 여러 리드가 한꺼번에 들어오면 리드마다 SOQL을 호출하므로, 대량 등록 시에는 트랜잭션의 쿼리 제한을 검토해야 한다.',
        basis: '구현 해석', ref: source('트리거의 업종 필터·거리 정렬·조회 상한', crm + 'triggers/LeadDistanceSharingTrigger.trigger') },
      { name: 'Salesforce 표준 LeadShare',
        reason: '기존 영업 담당자가 리드를 소유한 채 주변 담당자도 편집할 수 있어야 한다. 트리거는 리드와 대상 사용자를 연결하는 표준 공유 레코드를 만들고 접근 수준을 Edit로 지정한다.',
        alternative: '리드 소유자를 교체하면 책임자 자체가 바뀐다. 공유 행을 추가하는 방식에서는 책임자를 유지할 수 있지만, 담당자나 위치가 달라졌을 때 기존 공유 권한을 회수할 기준도 필요하다. 이 트리거에는 추가 로직만 보인다.',
        basis: '구현 해석', ref: source('공유 대상·접근 수준·추가 처리', crm + 'triggers/LeadDistanceSharingTrigger.trigger') },
    ],
    layers: [
      [['lead', '영업 리드', '위치와 업종을 가진 문의'], ['account', '고객사 Account', '배송 배정 대상인 거래처']],
      [['shareRule', '리드 공유 트리거', '업종이 같은 담당자를 거리순 조회'], ['assignRule', '대리점 배정 서비스', '가동 중인 대리점을 거리순 조회']],
      [['share', 'LeadShare', '담당자별 리드 편집 권한'], ['delivery', '고객사 배송 대리점', 'Account에 저장한 대리점 참조']],
    ],
    edges: [
      ['lead', 'shareRule', '생성·갱신 시 좌표와 업종 전달'],
      ['account', 'assignRule', '고객사 유형과 청구지 좌표 전달'],
      ['shareRule', 'share', '소유자를 뺀 후보에 공유 레코드 생성'],
      ['assignRule', 'delivery', '가장 가까운 가용 대리점 ID 저장'],
    ],
    decisions: [
      ['지도상 가까운 후보와 권한을 받을 사람을 따로 고른다', 'Lead 트리거는 같은 업종의 후보 세 건을 거리순으로 먼저 읽은 뒤 소유자를 제외한다. 따라서 실제 공유 대상은 세 명보다 적을 수 있다. 권한은 LeadShare에 담당자별로 남는다.'],
      ['배송 책임은 고객사 한 건에 귀속한다', '대리점 배정 서비스는 후보 중 가동 가능한 한 곳을 골라 고객사의 배송 대리점 필드를 갱신한다. 후보가 없으면 해당 고객사의 배정 필드를 갱신하지 않는다. 당시 Salesforce 조직에서 규칙을 다시 실행한 결과는 확인하지 않았다.'],
    ],
    records: [
      ['Assignment_Master__c.Manager__c', '거리·업종으로 찾은 배정 기준이 어느 담당자를 가리키는지 나타낸다.'],
      ['LeadShare.LeadId · UserOrGroupId', '리드와 편집 권한을 받을 담당자를 연결한다. 한 리드에 여러 공유 행이 생길 수 있다.'],
      ['Account.Delivery_Agent__c', '고객사 레코드에 배정한 배송 대리점의 Account ID 하나를 기록한다.'],
    ],
    refs: [source('원본 ERD · 객체 관계와 포털 확장 계획', 'Pre_Dev/.salesforce/ERD_Analysis.md'), source('위치·업종에 따른 공유 트리거', crm + 'triggers/LeadDistanceSharingTrigger.trigger'), source('고객사별 배송 대리점 지정', crm + 'classes/AccountAssignmentService.cls'), source('CRM 팀 프로젝트 개요', 'Pre_Dev/.salesforce/Project_Overview.md')],
  },
  'crypto-cs-ai': {
    title: '에이전트가 읽는 근거와 상담원이 이어받을 상태를 분리한다',
    technology: [
      { name: 'n8n 채팅 트리거와 Webhook',
        reason: '고객이 문의한 때와 직원이 Slack에서 조치한 때는 서로 다르다. 설계 문서는 채팅 트리거로 시작하는 문의 처리와, 버튼 클릭을 받는 Webhook으로 시작하는 상태 갱신을 두 흐름으로 나눈다.',
        alternative: '문의 요청 하나에서 직원 응답까지 기다리는 방식은 대기가 길어질수록 연결 관리가 필요하다. 독립된 Webhook은 나중에 호출할 수 있는 대신, 들어온 클릭을 원래 케이스와 연결할 식별자가 필요하다.',
        basis: '설계 문서', ref: source('문의 처리와 Slack 버튼을 나눈 두 파이프라인', 'crypto-cs-ai/docs/아키텍처-데이터-흐름.md') },
      { name: 'PostgreSQL 고유 제약과 트리거',
        reason: '사람이 인수한 건은 상태가 바뀌어도 같은 번호로 찾아야 한다. 테이블은 케이스 번호에 고유 제약을 두고, 번호가 없는 행에 삽입 시점의 식별자를 붙인다. 갱신 시각도 데이터베이스 트리거에서 바꾼다.',
        alternative: '각 n8n 노드에서 번호와 갱신 시각을 직접 만들면 새 쓰기 경로마다 같은 규칙을 넣어야 한다. DB가 이를 맡으면 일관성을 관리할 곳은 줄지만, 번호 형식이나 시간 기록 변경에는 테이블·트리거 변경도 필요하다.',
        basis: '구현 해석', ref: source('cases 테이블과 생성·갱신 트리거', 'crypto-cs-ai/scripts/init_cases_db.sql') },
    ],
    layers: [
      [['input', '채팅 입력 정리', '개인정보 마스킹·거래 식별자 추출'], ['tools', 'FAQ·온체인 도구', '안내 문서 검색과 거래 상태 조회']],
      [['agent', '상담 에이전트', '문의와 도구 응답으로 결과 작성']],
      [['route', '이관 분기', '결과를 파싱해 이관용 데이터 구성']],
      [['db', 'PostgreSQL 케이스', '번호·담당자·상태 저장'], ['slack', 'Slack 상담 알림', '사람에게 문의와 조치 전달']],
    ],
    edges: [
      ['input', 'agent', '정리한 문의 전달'],
      ['tools', 'agent', '필요한 조회 결과 제공'],
      ['agent', 'route', '답변과 이관 판단 전달'],
      ['route', 'db', '이관 건을 케이스로 기록'],
      ['route', 'slack', '상담 채널로 알림 요청'],
    ],
    decisions: [
      ['참고 지식과 개별 상담 기록은 수명이 다르다', '안내 문서는 별도 적재 흐름에서 임베딩해 Qdrant 검색에 사용한다. 상담원이 인수할 건은 PostgreSQL에 케이스 번호와 현재 상태, Slack 메시지 참조를 남긴다. 같은 안내 자료를 여러 문의가 공유해도 담당자와 처리 상태는 케이스마다 달라질 수 있다.'],
      ['이관 판정 이후 두 출력을 따로 확인해야 한다', '공개 그래프에서는 이관 데이터가 DB 쓰기와 Slack 알림으로 갈라진다. 일반 응답 분기는 후속 연결이 비어 있고 일부 Slack 동작에는 그래프에 없는 노드 참조가 남아 있다. 테스트 매트릭스 32개는 기대 결과를 적은 항목이다.'],
    ],
    refs: [source('상담 흐름과 구성요소', 'crypto-cs-ai/docs/아키텍처-데이터-흐름.md'), source('케이스 상태와 메시지 참조를 담는 테이블', 'crypto-cs-ai/scripts/init_cases_db.sql'), source('문의·이관 시나리오', 'crypto-cs-ai/docs/테스트-케이스-매트릭스.md')],
  },
  'sell-buy': {
    title: '운송장으로 배송 이력을 조회하고 마지막 상태를 주문에 반영한다',
    technology: [
      { name: 'Spring @Scheduled 정기 조회',
        reason: '배송사는 웹앱과 독립적으로 상태를 갱신한다. Spring 서비스에 한 시간 주기를 선언하면 구매자가 주문 화면을 열지 않아도 미완료 주문의 배송 이력을 확인할 수 있다.',
        alternative: '화면을 열 때마다 택배사에 문의하면 응답 지연이 화면에 전해지고 조회가 없는 주문은 갱신되지 않는다. 정기 조회 쪽은 다음 실행까지 반영이 늦어질 수 있고, 현재 구현은 매 주기 전체 주문을 불러온 뒤 완료 건을 제외한다.',
        basis: '구현 해석', ref: source('예약 주기·전체 주문 조회·미완료 필터', shop + 'service/impl/OrderServiceImpl.java') },
      { name: 'Jackson JsonNode로 배송 이력 읽기',
        reason: '주문에 반영할 정보는 배송 조회 응답 가운데 마지막 이벤트의 상태다. 서비스는 ObjectMapper로 JSON 트리를 읽고 진행 이력 배열의 마지막 항목에서 상태 문구를 꺼낸다.',
        alternative: '외부 응답 전용 클래스를 정의하면 필드 유형과 필수 값을 한 곳에 정리할 수 있다. 트리 방식은 읽을 경로를 바로 표현할 수 있지만, 필드 누락과 빈 배열을 호출부가 처리해야 한다. 현재 코드는 마지막 항목을 읽기 전에 배열이 비었는지 검사하지 않는다.',
        basis: '구현 해석', ref: source('배송 응답 파싱과 마지막 이벤트 선택', shop + 'service/impl/OrderServiceImpl.java') },
    ],
    layers: [
      [['schedule', 'Spring 예약 작업', '미완료 거래와 배송 레코드 확인'], ['delivery', 'Delivery 저장소', '주문 ID·운송사·운송장 보관']],
      [['tracker', '배송 추적 API', '운송장별 진행 이력 응답']],
      [['parse', '주문 상태 갱신 서비스', '이력에서 마지막 이벤트 선택']],
      [['order', 'Order 저장소', '운송 상태와 거래 상태 보관']],
    ],
    edges: [
      ['schedule', 'tracker', '배송 정보가 있는 미완료 건 조회'],
      ['delivery', 'tracker', '조회 요청에 운송사·운송장 사용'],
      ['tracker', 'parse', '시간순 배송 이력 반환'],
      ['parse', 'order', '최신 운송 상태와 거래 완료 여부 저장'],
    ],
    decisions: [
      ['배송 조회의 입력과 결과를 다른 레코드에 둔다', '판매자가 운송장을 입력하면 주문 ID, 운송사, 운송장 번호를 Delivery로 저장한다. 예약 작업은 주문에 연결된 이 값을 사용한다. 배송사의 진행 내역 중 마지막 상태를 읽어 Order의 운송 상태를 갱신하고, 배달 완료일 때 거래 상태도 완료로 바꾼다.'],
      ['조회 주기가 화면의 갱신 시점을 정한다', '서비스에는 한 시간 간격으로 주문 목록을 읽도록 선언한 메서드가 있다. 택배사에 새 이벤트가 등록돼도 웹앱에는 다음 조회와 저장 뒤에 나타나는 구조다. 공개 코드만으로 외부 배송 API의 현재 응답이나 실제 반영 지연은 측정할 수 없다.'],
    ],
    refs: [source('판매자가 운송장을 입력하는 주문 API', shop + 'controller/OrderController.java'), source('예약 조회·응답 해석·상태 저장', shop + 'service/impl/OrderServiceImpl.java')],
  },
  'cloud-log-lab': {
    title: '예약 메시지로 합성 로그 생성을 시작하고 두 수집 경로를 관찰한다',
    technology: [
      { name: 'Cloud Run Job과 예약 트리거',
        reason: '합성 로그 생성은 한 배치를 만들면 끝나는 프로그램이다. Terraform에는 Cloud Scheduler가 메시지를 발행하고 Pub/Sub 구독이 컨테이너 작업의 실행을 요청하도록 정의돼 있다. 배치 크기는 Python 생성기에서 바꾼다.',
        alternative: '주기를 확인하는 프로세스를 서버에 계속 띄우면 메시지 전달 단계를 줄일 수 있지만 그 프로세스의 생존과 재시작을 관리해야 한다. Job 구성은 토픽·구독·실행 권한 사이의 연결을 별도로 유지해야 한다.',
        basis: '구현 해석', ref: source('예약 메시지와 Job의 Terraform 정의', 'multicloud-devsecops/terraform/gcp/main.tf'), code: source('한 배치 실행 후 끝나는 생성기', 'multicloud-devsecops/src/log_generator/log_generator.py') },
      { name: 'Datadog Logs API에 직접 전송',
        reason: '생성 직후 이벤트가 수집기에 접수되는지 확인하기 위해 Python이 로그를 출력하고 각 건을 Datadog으로 보낸다. 수집기의 접수 응답까지 같은 실행 안에서 집계할 수 있다.',
        alternative: '설계 문서가 비교한 다른 경로는 Cloud Logging에서 로그를 받아 별도 포워더가 전송하는 방식이다. 직접 전송은 파이프라인이 짧지만 네트워크 실패의 영향을 받으며, 외부 요청이 끝날 때까지 생성 작업도 실행 중이어야 한다.',
        basis: '설계 문서', ref: source('직접 전송과 로그 포워더의 장단점', 'multicloud-devsecops/docs/NEXT_STEPS_DATADOG.md'), code: source('Datadog 응답 집계 구현', 'multicloud-devsecops/src/log_generator/log_generator.py') },
    ],
    layers: [
      [['scheduler', 'Cloud Scheduler', '실행 시각을 관리']],
      [['pubsub', 'Pub/Sub 토픽과 구독', '예약 메시지를 푸시 요청으로 전달']],
      [['job', 'Cloud Run Job', '한 번의 실행에서 합성 이벤트 생성']],
      [['stdout', '표준 출력', '각 이벤트를 JSON으로 출력'], ['datadog', 'Datadog Logs API', '로그 접수 여부 응답']],
    ],
    edges: [
      ['scheduler', 'pubsub', '예약된 시각에 트리거 메시지 발행'],
      ['pubsub', 'job', '푸시 구독에서 Job 실행 요청'],
      ['job', 'stdout', '생성한 각 이벤트 출력'],
      ['job', 'datadog', '이벤트별 수집 요청 전송'],
    ],
    decisions: [
      ['실행 예약과 생성기를 분리한다', 'Terraform은 예약 주기, 메시지 토픽, 푸시 구독, Job을 별도 리소스로 선언한다. 발행할 권한과 Job을 호출할 권한도 각각 정의한다. 로그의 필드와 생성 건수는 실행되는 Python 프로그램에서 정한다.'],
      ['출력한 건수와 접수된 건수를 따로 읽는다', '프로그램은 실행당 100건의 합성 이벤트를 만들고 각 건을 JSON으로 출력한 다음 Datadog에 보낸다. 202 응답을 집계하면 접수된 요청 수를 셀 수 있다. 수집 화면에서 검색 가능한지까지 확인하려면 후속 조회가 필요하며 이번 검토에서는 배포나 조회를 수행하지 않았다.'],
    ],
    refs: [source('스케줄러와 푸시 구독, 실행 권한', 'multicloud-devsecops/terraform/gcp/main.tf'), source('생성·출력·전송·접수 집계', 'multicloud-devsecops/src/log_generator/log_generator.py')],
  },
  'gstack-antigravity': {
    title: '일곱 개의 명령 문서와 공통 규칙을 서로 다른 설치 경로로 보낸다',
    technology: [
      { name: '명령마다 하나의 Markdown 워크플로',
        reason: '대상 환경인 Antigravity는 정해진 형식의 워크플로 문서를 명령으로 인식한다. 회고처럼 반복하는 절차를 한 파일에 담아 두면 해당 명령만 독립적으로 읽고 고칠 수 있다.',
        alternative: '매번 대화에 절차를 붙여 넣는 방식은 설치가 필요 없지만 수정된 지침을 다음 대화에도 직접 전달해야 한다. 파일 방식은 재사용하기 쉽지만, 저장소에서 문서를 바꾼 뒤 설치 위치의 사본도 갱신해야 한다.',
        basis: '설계 문서', ref: source('Antigravity 워크플로의 파일 형식과 인식 방식', 'gstack-antigravity/README.md'), code: source('Git 이력으로 회고하는 명령 문서', 'gstack-antigravity/workflows/retro.md') },
      { name: 'PowerShell 설치 스크립트',
        reason: '명령 문서와 공통 규칙의 설치 위치가 달라진다. 설치기는 대상 디렉터리를 먼저 확인하고, 규칙 설치 여부와 기존 파일의 백업을 같은 순서로 처리한다.',
        alternative: 'README의 수동 복사는 필요한 파일만 옮기기 쉽지만 복사 경로와 백업 여부를 매번 결정해야 한다. 스크립트는 이를 반복할 수 있게 하는 대신 워크플로 디렉터리가 미리 있어야 하며, 같은 이름의 워크플로 파일은 별도 백업 없이 교체한다.',
        basis: '구현 해석', ref: source('수동 복사와 자동 설치 안내', 'gstack-antigravity/README.md'), code: source('설치 전 경로 확인과 파일 복사 정책', 'gstack-antigravity/install.ps1') },
    ],
    layers: [
      [['commands', '명령별 Markdown', '원본에서 고른 일곱 가지 개발 절차'], ['rules', '공통 규칙 파일', '여러 작업에 적용할 지침']],
      [['installer', 'PowerShell 설치기', '대상 경로와 설치 옵션 확인']],
      [['global', '워크플로 디렉터리', '명령별 문서를 개별 파일로 보관'], ['custom', '사용자 규칙 디렉터리', '선택한 공통 규칙과 이전 백업 보관']],
    ],
    edges: [
      ['commands', 'installer', '워크플로 파일 목록 읽기'],
      ['rules', 'installer', '공통 규칙 설치 여부 확인'],
      ['installer', 'global', '명령 문서 복사'],
      ['installer', 'custom', '기존 규칙 백업 후 새 규칙 복사'],
    ],
    decisions: [
      ['명령 문서가 작업의 실행 순서를 소유한다', '예를 들어 회고 문서에는 Git에서 변경량과 자주 수정된 파일을 읽고, 회고를 요약해 다음 할 일을 정리하는 과정이 담겨 있다. 설치기의 책임은 해당 Markdown을 Antigravity가 인식하는 위치에 두는 데까지다.'],
      ['공통 규칙을 설치할 때만 기존 사용자 설정을 백업한다', '워크플로는 파일별로 복사하며 같은 이름이면 덮어쓴다. 공통 규칙은 설치를 건너뛸 수 있고, 설치 시 기존 파일이 있으면 시각을 붙인 백업본을 만든다. 공개 이식본의 이 동작을 코드로 확인했으며 실제 사용자 설정을 변경하거나 명령을 실행하지 않았다.'],
    ],
    refs: [source('설치 경로·규칙 선택·백업 구현', 'gstack-antigravity/install.ps1'), source('회고 명령의 입력과 결과', 'gstack-antigravity/workflows/retro.md'), source('원본 gstack과의 명령 대응 관계', 'gstack-antigravity/README.md')],
  },
};
