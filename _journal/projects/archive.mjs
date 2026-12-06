const base = 'https://github.com/lowshot31/dev-archive/blob/e4bb6764d8ce485aa0cdd5d4f7e246df00561798/';
const source = (label, path) => ({ label, url: base + path.split('/').map(encodeURIComponent).join('/') });
const apex = 'Pre_Dev/force-app/main/default/';
const orders = 'Global_in/Sell_Buy/src/main/java/com/sell_buy/sell_buy/api/';

export const archiveProjects = [
  {
    slug: 'pre-dairy', name: 'Pre Dairy', kind: '팀 프로젝트',
    headline: '견적 문의 한 건이 가까운 담당자에게 닿기까지',
    summary: '유제품 B2B 영업을 다룬 5인 교육 프로젝트. 고객 문의를 받는 웹 폼에서 출발해, Salesforce에서 영업 기회를 공유하고 배송 대리점을 지정하는 두 규칙을 따라간다.',
    stack: ['Salesforce', 'Apex', 'SOQL', 'FastAPI'], accent: 'blue',
    flow: ['견적 문의', '업종·거리 조회', '리드 공유'],
    sections: [
      { heading: '견적과 고객 지원의 입구를 나누다', body: [
        '학교 급식 담당자가 납품 견적을 문의하는 상황과 기존 거래처가 불편을 접수하는 상황은 후속 업무가 다르다. 팀 홈페이지는 견적 폼을 Salesforce Web-to-Lead에, 고객센터 폼을 Web-to-Case에 연결했다. FastAPI는 경로별 Jinja2 화면을 제공하고, 두 폼은 브라우저에서 각각의 Salesforce 접수 주소로 제출된다.',
        '같은 팀 작업의 웹 화면은 Pre_home에, CRM 데이터 구조와 업무 규칙은 Pre_Dev에 남아 있다. 개인 담당 범위는 ERD, 리드 공유, 고객사 Account의 배송 대리점 지정이었다.',
      ] },
      { heading: '거리순 세 후보가 항상 세 명의 공유 대상이 되지는 않는다', body: [
        '리드가 생성되거나 갱신되면 트리거가 위도·경도와 업종을 확인한다. 같은 업종의 배정 기준 레코드를 리드 위치에서 가까운 순서로 세 건 조회한다. 이때까지는 리드 소유자도 후보에 들어갈 수 있다.',
        '조회가 끝나면 소유자를 제외하고 남은 담당자에 편집 권한을 주는 LeadShare를 만든다. 가까운 세 후보 가운데 한 명이 이미 소유자라면 그 사람의 자리를 더 먼 담당자로 채우지 않는다. 코드에서 거리 정렬과 권한 부여의 순서를 읽어야 드러나는 운영 규칙이다.',
      ] },
      { heading: '배송 대리점은 고객사에 한 곳만 기록한다', body: [
        '고객사의 배송 담당을 정할 때는 선택 기준과 결과가 달라진다. AccountAssignmentService는 배송 대리점 유형이 아닌 고객사를 대상으로, 가동 가능한 대리점 가운데 청구지와 가장 가까운 한 곳을 찾는다. 후보가 있으면 그 대리점의 ID를 고객사 레코드에 기록한다.',
      ] },
    ],
    sources: [source('팀 프로젝트 개요', 'Pre_Dev/.salesforce/Project_Overview.md'), source('웹 화면과 신청 폼의 역할', 'Pre_home/README.md'), source('리드 공유 트리거', apex + 'triggers/LeadDistanceSharingTrigger.trigger'), source('배송 대리점 지정 서비스', apex + 'classes/AccountAssignmentService.cls')],
    limit: '공개 Apex와 템플릿으로 처리 흐름을 확인했다. 당시 Salesforce 조직의 공유 결과와 폼 접수는 이번에 재실행하지 않았다.',
  },
  {
    slug: 'crypto-cs-ai', name: 'Crypto CS AI', kind: '개인 프로토타입',
    headline: '입금 문의를 사람이 이어받을 수 있는 케이스로',
    summary: '거래소 고객센터를 가정한 n8n 프로토타입. 문의에서 거래 식별자를 찾고, FAQ와 온체인 조회 도구를 에이전트에 연결한 뒤 상담 이관 내용을 기록한다.',
    stack: ['n8n', 'Ollama', 'Qdrant', 'PostgreSQL'], accent: 'lilac',
    flow: ['문의 정리', '근거 조회', '상담 이관'],
    sections: [
      { heading: '거래 조회와 이용 안내에는 서로 다른 근거가 필요하다', body: [
        '“입금이 왜 아직 안 보이나요?”에 답하려면 거래 식별자와 네트워크가 필요하다. 반면 지원 정책을 묻는 문의에는 안내 문서를 찾는 편이 적합하다. 공개 n8n 그래프는 채팅 입력을 받은 뒤 개인정보 마스킹과 거래 식별자 추출을 거쳐 상담 에이전트로 전달한다.',
        'FAQ 적재용 흐름은 별도로 두었다. 안내 데이터를 임베딩해 Qdrant에 넣고, 상담 쪽에는 그 저장소를 검색하는 도구와 온체인 상태 조회 도구를 연결했다. 지식 자료를 준비하는 작업과 한 고객에게 응답하는 작업의 실행 시점이 다르기 때문이다.',
      ] },
      { heading: '답변 이후의 일도 케이스로 남기다', body: [
        '상담 결과를 파싱한 다음 이관 여부를 판단한다. 이관 분기에서는 Slack 알림에 필요한 내용을 만들고 데이터베이스 쓰기와 알림으로 갈라진다. 케이스 테이블에는 케이스 번호, 상태, 담당자, 네트워크, 거래 식별자와 Slack 메시지 참조를 저장할 자리가 있다. 사람이 인수한 뒤 어느 문의였는지 찾아갈 단서다.',
      ] },
      { heading: '문서의 기대 답변과 실제 연결 상태', body: [
        '테스트 매트릭스는 네트워크 보정, 거래 식별자 검증, Slack 버튼 등 32개 상황의 기대 동작을 정의한다. 공개 그래프를 따라가면 이관하지 않는 일반 응답의 후속 연결이 비어 있고 일부 Slack 동작은 현재 그래프에 없는 노드 이름을 참조한다. 운영 전에는 두 분기에서 각각 최종 응답과 상태 갱신이 도착하는지 확인할 필요가 있다.',
      ] },
    ],
    sources: [source('상담 흐름 설계', 'crypto-cs-ai/docs/아키텍처-데이터-흐름.md'), source('FAQ 지식 자료', 'crypto-cs-ai/docs/faq-knowledge-base.md'), source('케이스 테이블과 식별자 생성', 'crypto-cs-ai/scripts/init_cases_db.sql'), source('32개 기대 동작', 'crypto-cs-ai/docs/테스트-케이스-매트릭스.md')],
    limit: 'n8n 내보내기 파일의 노드와 연결을 정적으로 확인했다. 외부 조회, 실제 고객 문의, Slack 전송 및 32개 시나리오의 실행 통과 여부는 이번 검토 범위 밖이다.',
  },
  {
    slug: 'sell-buy', name: 'Sell & Buy', kind: '웹 애플리케이션',
    headline: '배송사의 마지막 이벤트로 주문 상태를 갱신하다',
    summary: 'Spring 기반 거래 웹앱에서 상품 등록 뒤의 일을 살펴봤다. 판매자가 입력한 운송 정보와 배송사의 최신 상태가 주문 한 건에서 만난다.',
    stack: ['Java', 'Spring Boot', 'JSP'], accent: 'clay',
    flow: ['운송장 등록', '배송 이력 조회', '주문 상태 갱신'],
    sections: [
      { heading: '주문 안에 배송 추적의 출발점을 남긴다', body: [
        'Global_in의 Sell_Buy에는 상품, 주문, 찜, 게시판 처리 코드가 함께 있다. 배송을 따라가려면 먼저 주문 컨트롤러를 보면 된다. 여기서 주문 ID와 함께 운송사 및 운송장 번호를 받아 서비스로 전달한다. 이후의 배송 조회는 그 주문에 기록된 값을 기준으로 동작한다.',
      ] },
      { heading: '배송 이력에서 주문 화면에 쓸 한 줄을 고른다', body: [
        'OrderServiceImpl에는 한 시간 간격으로 주문 상태를 확인하도록 선언한 메서드가 있다. 배송 조회 응답의 진행 이력 배열에서 마지막 항목을 골라 상태 문구를 읽고 기존 주문의 운송 상태와 비교한다. 마지막 상태가 배달 완료에 해당하면 주문 자체의 상태도 거래 완료로 바꿔 저장한다.',
        '운송사의 배송 단계와 서비스의 거래 단계는 따로 보관한다. 운송 중 위치가 변하는 동안 거래는 계속 진행 중이지만, 배달 완료라는 사건에서는 두 값이 함께 바뀐다. 주문 데이터를 따로 읽지 않아도 두 상태가 왜 필요한지 보여주는 사례다.',
      ] },
    ],
    sources: [source('Sell_Buy 프로젝트 설명', 'Global_in/Sell_Buy/README.md'), source('운송장 입력을 받는 주문 컨트롤러', orders + 'controller/OrderController.java'), source('배송 이력 판독과 주문 갱신', orders + 'service/impl/OrderServiceImpl.java')],
    limit: '공개 소스의 주문·배송 경로를 확인했다. 외부 운송장 조회의 현재 가동 여부, 실거래 및 개인별 코드 기여량은 확인하지 않았다.',
  },
  {
    slug: 'coinbot', name: 'CoinBot', kind: '알림 봇 실험',
    headline: '분봉 두 개로 알림 대상을 고르는 법',
    summary: '업비트 시세 조회와 텔레그램 구독을 연결한 Python 봇 실험. 테스트에 넣은 가짜 응답을 따라가면 가격 변화와 데이터 부족을 어떻게 구분하려 했는지 보인다.',
    stack: ['Python', 'asyncio', 'Telegram'], accent: 'gold',
    flow: ['마켓 분류', '분봉 비교', '구독자 알림'],
    sections: [
      { heading: '한 번의 조회 주기에 처리할 목록부터 만든다', body: [
        '거래소에서 가져온 마켓을 표시 통화에 따라 나누고, 조회 대상 목록을 작은 묶음으로 나눈다. 저장소의 테스트에는 마켓 25개를 10개, 10개, 5개로 나누는 예가 있다. 마지막 묶음이 작아도 확인 대상이 빠지면 안 된다는 뜻이다.',
      ] },
      { heading: '가장 작은 예제로 알림 조건을 읽는다', body: [
        '가격 변화를 확인하는 테스트에는 가격이 같은 응답, 가격이 오른 응답, 캔들이 비어 있는 응답을 차례로 넣었다. 기대 결과는 변화율 조건을 넘긴 마켓 하나다. 비어 있는 배열과 변동이 없는 배열을 따로 넣었기 때문에 “조회할 수 없음”과 “조회했지만 알림 없음”을 구별해 볼 수 있다.',
        '본체에는 채팅에서 알림을 시작·중지하는 처리와 감지 결과를 구독자에게 전송하는 루프가 남아 있다. 공개 버전에는 병합 표시가 그대로 남아 Python 구문 분석 단계에서 멈춘다. 모의 입력의 단언은 설계를 설명하는 자료로 읽었다.',
      ] },
    ],
    sources: [source('봇의 용도와 구독 명령', 'coinbot/README.md'), source('마켓 목록·분할·가격 변화를 확인하는 모의 테스트', 'coinbot/test_coinbot.py')],
    limit: '공개 스냅샷의 진입점이 구문 분석에 실패함을 확인했다. 실제 텔레그램 알림을 보내거나 테스트 통과로 집계하지 않았다.',
  },
  {
    slug: 'cloud-log-lab', name: 'MultiCloud DevSecOps', kind: '인프라 실험',
    headline: '합성 주문 로그는 어디까지 전달됐을까',
    summary: 'GCP의 예약 작업과 Datadog 로그 수집을 살펴보는 실험. Python이 만든 이벤트 한 건을 표준 출력에 남기고 외부 수집기의 응답까지 따로 센다.',
    stack: ['Python', 'Terraform', 'Cloud Run', 'Datadog'], accent: 'rose',
    flow: ['이벤트 생성', '구조화 로그 출력', '수집 응답 집계'],
    sections: [
      { heading: '사용자 데이터 없이 관측용 이벤트를 만들기', body: [
        '로그 생성기는 접근, 비즈니스, 보안 이벤트 가운데 하나를 골라 가짜 데이터를 채운다. 예를 들어 주문 이벤트에는 이벤트 종류, 거래 ID, 금액, 통화가 들어간다. 텍스트 한 줄보다 필드가 나뉜 구조가 검색 화면에서 특정 서비스나 이벤트만 골라 보기에 알맞다.',
      ] },
      { heading: '출력 성공과 전송 접수를 분리한다', body: [
        '스크립트는 한 번에 합성 로그 100건을 만든다. 각 건을 JSON으로 출력한 다음 Datadog에 전송하고, HTTP 202 응답을 받은 수와 그 외 응답 수를 따로 센다. 100건은 코드에 정의한 배치 크기이고, 202는 수집기가 요청을 접수했다는 신호다. 최종 대시보드에서 검색되는지를 판정하려면 별도 관측이 필요하다.',
      ] },
      { heading: '주기적으로 실행할 경로를 코드에 남기다', body: [
        'Terraform 정의를 따라가면 Cloud Scheduler에서 Pub/Sub 토픽에 메시지를 게시하고, 푸시 구독으로 Cloud Run Job의 실행을 요청하는 구성이 나온다. Cloud Build 설정은 컨테이너 이미지를 빌드해 레지스트리에 올리는 작업을 맡는다. 어떤 프로그램을 포장하는지와 누가 언제 실행을 요청하는지를 파일별로 확인할 수 있다.',
      ] },
    ],
    sources: [source('프로젝트 개요', 'multicloud-devsecops/README.md'), source('로그 생성과 전송 집계', 'multicloud-devsecops/src/log_generator/log_generator.py'), source('스케줄러·메시지 구독·작업 정의', 'multicloud-devsecops/terraform/gcp/main.tf')],
    limit: 'GCP 구성과 로그 생성 코드의 동작을 검토했다. 이번에 인프라를 배포하거나 Datadog의 수집 결과를 측정하지 않았다.',
  },
  {
    slug: 'gstack-antigravity', name: 'gstack for Antigravity', kind: '오픈소스 이식',
    headline: '주간 회고 절차를 다른 에이전트 환경으로 옮기다',
    summary: 'gstack에서 고른 일곱 가지 개발 절차를 Antigravity용 워크플로 문서로 옮긴 작업. 회고 절차와 설치 스크립트를 통해 무엇을 재사용하고 무엇을 바꿨는지 볼 수 있다.',
    stack: ['Markdown', 'PowerShell', 'Antigravity'], accent: 'lilac',
    flow: ['워크플로 선택', '문서·규칙 설치', 'Git 이력 회고'],
    sections: [
      { heading: '이식하는 단위는 개발자가 반복하는 한 가지 일이다', body: [
        '원본 gstack의 아이디어 검토, 설계 검토, 원인 조사, 코드 리뷰, 배포, 회고, 보안 감사 절차를 대상 환경의 명령별 Markdown으로 구성했다. 예를 들어 회고에는 최근 커밋, 변경량, 자주 바뀐 파일을 살펴보는 순서가 있고, Windows PowerShell과 Bash용 수집 예가 각각 담겨 있다.',
        '그 뒤에는 관찰한 변경을 요약하고 다음 할 일을 정리하는 단계가 온다. 회고에 필요한 자료를 읽는 과정과 해석을 같은 문서에 놓은 덕분에, 다음 주에도 같은 질문으로 돌아올 수 있다.',
      ] },
      { heading: '절차 문서와 공통 규칙의 설치 위치를 나누다', body: [
        'PowerShell 설치기는 Antigravity 워크플로 위치를 확인한 뒤 개별 문서를 복사한다. 공통 규칙은 별도 경로로 옮기며 이 단계를 건너뛸 수도 있다. 규칙 파일이 이미 있으면 시각이 붙은 사본을 만든 뒤 교체한다. 워크플로 파일 복사와 공통 규칙 백업은 서로 다른 단계다.',
      ] },
    ],
    sources: [source('원본 gstack과 포팅한 명령 대응표', 'gstack-antigravity/README.md'), source('회고 워크플로', 'gstack-antigravity/workflows/retro.md'), source('설치 위치와 규칙 백업', 'gstack-antigravity/install.ps1')],
    limit: '검토 대상은 공개 이식본과 설치 스크립트다. 원본 gstack의 개발 기여와 구분하며 이번에 Antigravity 안에서 실행하지 않았다.',
  },
];
