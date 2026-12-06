const qwen = 'https://github.com/lowshot31/Qwen3-TTS/blob/8ae96a40c59a8a565092186691af354da4cc376a/';
const simple = 'https://github.com/lowshot31/SimpleFuncs/blob/1d1dea0185574198d0ee2514c651f3909375c353/';
const store = 'https://github.com/lowshot31/dev-archive/blob/e4bb6764d8ce485aa0cdd5d4f7e246df00561798/Global_in/project_crawling/';

export const otherArchitecture = {
  'qwen-tts-api': {
    title: '한 번 등록한 보이스가 두 가지 WAV 응답으로 이어진다',
    technology: [
      {
        name: 'FastAPI StreamingResponse와 문장 분할',
        reason: '긴 안내문은 문장 묶음 하나가 합성될 때마다 오디오를 보낼 수 있다. 생성 함수는 WAV 헤더를 먼저 내보내고, 각 묶음은 작업 스레드에서 합성해 바이트로 전달한다.',
        alternative: '함께 제공하는 일괄 합성 경로를 쓰면 완성된 WAV를 한 번에 다루기 쉽다. 대신 마지막 문장까지 합성해야 첫 오디오를 전달할 수 있다.',
        basis: '구현 해석',
        ref: {label: 'FastAPI가 일괄·스트리밍 경로를 선택하는 부분', url: qwen + 'api/routes.py'},
        code: {label: '문장 묶음별 합성과 WAV 전송', url: qwen + 'api/tts_service.py'},
      },
      {
        name: '보이스 ID별 메모리 캐시',
        reason: '같은 보이스로 안내 문구만 바뀌면 참조 음성에서 만든 프롬프트를 다시 쓸 수 있다. VoiceManager는 보이스를 삭제할 때 캐시도 지운다. 프로세스를 재시작한 뒤에는 첫 요청에서 다시 준비한다.',
        alternative: '매번 등록 파일을 읽어 프롬프트를 생성하면 캐시 메모리를 쓰지 않고 삭제 처리도 단순해진다. 같은 목소리를 반복해서 부를 때 준비 작업까지 매번 반복된다.',
        basis: '구현 해석',
        ref: {label: 'VoiceManager의 프롬프트 조회·생성·삭제', url: qwen + 'api/voice_manager.py'},
      },
    ],
    layers: [
      [['register', '보이스 등록', 'FastAPI 등록 경로']],
      [['files', '보이스 저장소', '음성 파일과 JSON 목록'], ['request', '합성 요청', '보이스 ID·문장·응답 방식']],
      [['prompt', 'VoiceManager', 'ID별 프롬프트 조회·준비']],
      [['batch', '일괄 합성', '생성 결과를 WAV로 인코딩'], ['stream', '분할 합성', 'WAV 헤더 뒤에 음성 조각 전송']],
    ],
    edges: [
      ['register', 'files', '참조 음성·등록 정보 저장'],
      ['files', 'prompt', '캐시가 비면 등록 자료 읽기'],
      ['request', 'prompt', '요청한 보이스 ID 조회'],
      ['prompt', 'batch', '전체 텍스트에 프롬프트 적용'],
      ['prompt', 'stream', '문장 묶음마다 프롬프트 적용'],
    ],
    decisions: [
      ['디스크와 메모리에 다른 것을 남긴다', 'VoiceManager는 등록 자료를 디스크에 두고, 모델에 전달할 프롬프트는 보이스 ID별로 메모리에 보관한다. 다음 요청은 준비된 프롬프트를 재사용할 수 있다. 프로세스를 다시 열면 등록 정보는 남고 프롬프트는 첫 요청에서 다시 준비한다.'],
      ['첫 문장이 준비되면 먼저 보낸다', '포크가 추가한 TTSService는 Qwen 모델에 합성을 맡긴다. 스트리밍 경로는 WAV 헤더를 먼저 보내고, 작업 스레드에서 한 묶음을 합성할 때마다 오디오 바이트를 내보낸다. 따라서 첫 헤더를 받은 시점과 실제 소리가 준비된 시점은 다를 수 있다.'],
    ],
    refs: [
      { label: 'FastAPI · 등록과 두 생성 경로', url: qwen + 'api/routes.py' },
      { label: 'VoiceManager · 파일·메타데이터와 캐시', url: qwen + 'api/voice_manager.py' },
      { label: 'TTSService · 분할·모델 호출·WAV 출력', url: qwen + 'api/tts_service.py' },
    ],
  },
  'convenience-promotions': {
    title: '세 편의점 스크립트는 각자 상품을 읽을 시점을 결정한다',
    technology: [
      {
        name: 'Selenium과 Chrome으로 동적 목록 펼치기',
        reason: 'CU 스크립트는 화면에서 더보기 버튼을 눌러 목록이 늘어나게 한 뒤 상품 행을 읽는다. 실제 브라우저에서 동작하므로 페이지 안의 버튼과 스크립트를 그대로 이용할 수 있다.',
        alternative: '목록의 첫 HTML만 HTTP로 받으면 브라우저 실행 비용은 줄어든다. 더보기 뒤의 상품까지 모으려면 후속 데이터를 보내 주는 요청을 따로 찾아 처리해야 한다.',
        basis: '구현 해석',
        ref: {label: 'CU의 더보기 반복과 상품 행 읽기', url: store + 'cu.py'},
        code: {label: '공용 Chrome 시작 옵션', url: store + 'drivers.py'},
      },
      {
        name: '편의점별 페이지 이동 처리',
        reason: 'GS25에서는 마지막 페이지 이동 요소에서 총 페이지 수를 읽는다. 이마트24에서는 현재 묶음에 보이는 페이지 번호 개수를 센다. 각 사이트가 제공하는 종료 단서에 맞춰 별도 함수를 둘 수 있다.',
        alternative: '모든 사이트를 미리 정한 페이지 수만큼 순회하면 코드는 짧아진다. 행사 상품 수가 변하면 뒤쪽 상품을 놓치거나 마지막 페이지 다음까지 불필요하게 요청할 수 있다.',
        basis: '구현 해석',
        ref: {label: 'GS25의 마지막 페이지 확인', url: store + 'gs25.py'},
        code: {label: '이마트24의 페이지 묶음 확인', url: store + 'emart.py'},
      },
    ],
    layers: [
      [['browser', '공통 Chrome 설정', '각 스크립트가 드라이버를 불러옴']],
      [['append', 'CU 목록', '더보기로 현재 목록 확장'], ['paged', 'GS25·이마트24', '현재 페이지부터 처리']],
      [['rows', '상품 행', '사이트별 선택자로 필드 추출']],
      [['output', '콘솔 출력', '상품명·가격·행사·이미지 주소']],
    ],
    edges: [
      ['browser', 'append', 'CU 스크립트에서 열기'],
      ['browser', 'paged', '선택한 편의점 스크립트에서 열기'],
      ['append', 'rows', '더보기가 끝난 뒤 전체 목록'],
      ['paged', 'rows', '다음으로 넘기기 전 현재 목록'],
      ['rows', 'output', '상품 한 건의 필드 출력'],
    ],
    decisions: [
      ['화면이 늘어나는지, 교체되는지 먼저 본다', 'CU는 상품 목록을 끝까지 펼친 뒤 한 번 읽는다. GS25와 이마트24는 페이지가 바뀌면 앞의 상품이 화면에서 사라지므로 먼저 현재 목록을 읽는다. 그림에서 두 갈래가 만나는 곳은 출력할 데이터의 모양이며, 실제 필드 추출 코드는 세 파일에 각각 있다.'],
      ['마지막 페이지를 판단하는 단서가 다르다', 'GS25는 마지막 페이지 이동 요소에서 전체 페이지 수를 얻는다. 이마트24는 현재 묶음에 보이는 페이지 번호 수를 세고 다음 묶음을 확인한다. 출력에는 발견한 상품이 담기지만, 클릭 실패로 일찍 멈췄을 때 전체 상품을 읽었는지 대조할 총건수는 없다.'],
    ],
    refs: [
      { label: '공통 Chrome 드라이버', url: store + 'drivers.py' },
      { label: 'CU · 펼쳐진 목록 읽기', url: store + 'cu.py' },
      { label: 'GS25 · 마지막 페이지 확인', url: store + 'gs25.py' },
      { label: '이마트24 · 페이지 묶음 처리', url: store + 'emart.py' },
    ],
  },
  'category-hierarchy': {
    title: '표 한 행의 세 이름을 부모별 집합으로 옮긴다',
    technology: [
      {
        name: 'pandas와 openpyxl로 분류 열 읽기',
        reason: '대·중·소분류 열을 이름으로 읽고 결측치를 빈 문자열로 맞춘 뒤 앞뒤 공백을 정리한다. 대분류만 있는 행도 어느 단계까지 값이 들어왔는지 같은 규칙으로 판단할 수 있다.',
        alternative: '엑셀을 사람이 CSV로 변환한 뒤 표준 csv 모듈로 읽을 수도 있다. 실행 의존성은 줄지만 표가 갱신될 때마다 파일 변환과 인코딩 확인이 추가된다.',
        basis: '구현 해석',
        ref: {label: '엑셀을 데이터프레임으로 읽는 처리 기록', url: store + 'README.md'},
      },
      {
        name: '중첩 사전과 부모별 소분류 집합',
        reason: '대분류와 중분류를 차례로 찾아 그 부모의 집합에 소분류를 추가한다. 같은 경로의 중복은 한 건으로 묶고 다른 부모 아래의 동명 소분류는 보존할 수 있다. 집합 자체는 표시 순서를 보장하지 않는다.',
        alternative: '소분류 이름을 키로 삼은 단일 사전은 조회가 단순하지만 다른 부모의 동명 항목을 구분할 수 없다. 한 사전을 유지하려면 대·중·소분류 전체를 키에 포함하고 부모만 있는 행도 따로 저장해야 한다.',
        basis: '구현 해석',
        ref: {label: '부모·자식 계층 출력 사례', url: simple + 'category/README.md'},
      },
    ],
    layers: [
      [['table', '분류표', '대분류명·중분류명·소분류명']],
      [['clean', '행 정리', '결측치를 빈 문자열로 바꾸고 공백 제거']],
      [['tree', '메모리 계층', '대분류 → 중분류 → 소분류 집합']],
      [['counts', '단계별 개수', '부모별 집합 크기를 합산'], ['listing', '계층 출력', '순회 번호와 부모 표시']],
    ],
    edges: [
      ['table', 'clean', 'pandas로 읽은 행'],
      ['clean', 'tree', '값이 채워진 깊이까지 등록'],
      ['tree', 'counts', '각 깊이의 노드'],
      ['tree', 'listing', '부모에서 자식 순서로 순회'],
    ],
    decisions: [
      ['빈 소분류도 부모는 보존한다', '대분류와 중분류만 채운 행은 그 두 노드를 먼저 만든다. 나중에 같은 경로에 소분류가 들어오면 기존 부모 아래에 추가한다. 가장 아래는 집합이어서 같은 경로에 반복해서 나타난 소분류 이름은 한 번만 남는다.'],
      ['출력 번호가 뜻하는 범위', '계층을 출력할 때는 순회하면서 붙인 번호로 부모를 가리킨다. 입력 순서가 바뀌어도 유지되는 DB 식별자를 보장하지 않는다. 별도의 Oracle 예제에서 실행하는 쓰기는 테스트 행 한 건이며, 그림은 변환 함수와 출력 함수 사이의 데이터 관계를 보여준다.'],
    ],
    refs: [
      { label: '처리 목적을 기록한 아카이브 문서', url: store + 'README.md' },
      { label: '분류표를 계층으로 처리한 당시 화면', url: simple + 'category/README.md' },
      { label: '입력 분류표', url: simple + 'category/category_table.xlsx' },
    ],
  },
  'jewelry-game': {
    title: '바깥 프레임은 게임을 띄우고, 안쪽 문서는 정답을 판정한다',
    technology: [
      {
        name: 'iframe과 postMessage로 호스트에 신호 전달',
        reason: '게임은 안쪽 문서에서 보석과 정답을 관리하고, 표정과 종료 신호를 부모 프레임에 보낸다. 호스트가 게임판의 DOM을 직접 읽지 않아도 자기 화면을 갱신하고 게임을 닫을 수 있다.',
        alternative: '게임과 호스트를 한 문서에 두면 직접 함수 호출로 연결할 수 있다. 그 경우 게임을 닫을 때 타이머·입력 이벤트·영상 요소를 같은 문서 안에서 정리해야 한다.',
        basis: '구현 해석',
        ref: {label: '호스트의 프레임 생성과 종료·표정 수신', url: simple + 'oneGame/index.html'},
        code: {label: '게임이 부모에게 보내는 메시지', url: simple + 'oneGame/script.js#L25-L72'},
      },
      {
        name: 'HTML 영상의 ended 이벤트로 단계 연결',
        reason: '완료 영상이 끝나면 다음 안내 영상을 재생하고, 안내 영상이 끝나야 문제 화면을 연다. 영상 길이가 달라져도 다음 문제를 여는 기준은 실제 재생 종료로 유지된다.',
        alternative: '영상 길이만큼 setTimeout을 예약하면 재생 이벤트 없이 다음 함수를 부를 수 있다. 재생이 잠시 멈추거나 파일 길이가 바뀌면 예약한 시간과 화면의 끝이 어긋난다.',
        basis: '구현 해석',
        ref: {label: '장면별 영상 종료와 다음 문제 시작', url: simple + 'oneGame/script.js#L1098-L1134'},
      },
    ],
    layers: [
      [['host', '호스트 화면', '시작 버튼으로 게임 문서 열기']],
      [['scene', '게임 문서', '보석·정답 칸·영상·타이머']],
      [['drop', '터치 종료 처리', '겹친 칸과 보석의 색 대조'], ['videos', '영상 이벤트', '각 안내·완료 영상의 종료 감지']],
      [['local', '장면 전환', '단계 목표를 채우면 영상 재생'], ['signal', '호스트 신호', '안쪽에서 표정·종료 메시지 전송']],
    ],
    edges: [
      ['host', 'scene', 'iframe에 게임 페이지 지정'],
      ['scene', 'drop', '옮긴 보석과 현재 단계'],
      ['scene', 'videos', '장면별 영상 요소 연결'],
      ['drop', 'local', '정답 개수가 단계 목표에 도달'],
      ['videos', 'local', '안내 영상이 끝나면 다음 문제 열기'],
      ['videos', 'signal', '마지막 영상 뒤 표정·종료 알림'],
    ],
    decisions: [
      ['입력은 계속 따라가고 판정은 손을 뗄 때 한다', '손을 대면 보석의 모서리와 손가락 사이 거리를 저장한다. 움직일 때는 그 차이만큼 좌표를 보정하고, 손을 떼면 현재 단계의 후보 칸 중 처음 겹친 칸을 찾는다. 색이 맞으면 성공 횟수가 오르고, 틀리면 보석은 원래 위치로 돌아간다.'],
      ['영상 길이가 바뀌어도 다음 장면을 찾는다', '게임 문서는 완료 영상의 종료 이벤트에 다음 단계의 시작 영상을 연결한다. 표정이나 전체 게임 종료는 부모 프레임에 메시지로 전달한다. 호스트는 그 신호를 받아 자기 화면의 클래스를 바꾸거나 iframe을 비운다.'],
    ],
    refs: [
      { label: '호스트 · iframe 생성과 메시지 수신', url: simple + 'oneGame/index.html' },
      { label: '게임 문서 · 보석·영상·스크립트 연결', url: simple + 'oneGame/findJewerly.html' },
      { label: '게임 엔진 · 터치 종료와 단계 전환', url: simple + 'oneGame/script.js#L905-L1135' },
    ],
  },
};
