const note = 'https://github.com/lowshot31/note-pilot/blob/86929491ab3fba6dcd35c2ae194959c4e6f6358a/';
const gidne = 'https://github.com/lowshot31/gidne/blob/6e4554545de6227b43bdc7a90878591cacc6efe4/';
const tutti = 'https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/';
const voryve = 'https://github.com/lowshot31/quietscroll-music/blob/6ae163b82847a9355f09905c54759946b2d3c81c/';

export const productArchitecture = {
  'note-pilot': {
    title: '두 모델 연결 경로가 Obsidian의 파일 검토 창에서 만난다',
    technology: [
      {
        name: '순수 JavaScript와 Node 내장 테스트 러너',
        reason: 'Obsidian이 배포 파일 main.js를 직접 읽는다. Node에서도 실행할 수 있게 문맥 조립과 파일 처리 함수를 lib에 두면 편집기를 띄우지 않고 공개 테스트를 실행할 수 있다.',
        alternative: '설계 문서에서 고려한 TypeScript 빌드 방식은 한 소스에서 배포 파일을 생성하고 타입 검사도 할 수 있다. 지금 방식은 빌드 단계가 짧은 대신 main.js와 lib에 겹치는 로직을 함께 수정해야 한다.',
        basis: '설계 문서',
        ref: { label: 'JavaScript·TypeScript의 배포 절충', url: note + 'docs/ARCHITECTURE.ko.md#알려진-트레이드오프' },
        code: { label: 'Node 테스트와 릴리스 검사 명령', url: note + 'package.json' },
      },
      {
        name: '제공자별 HTTP 형식을 변환하는 모델 클라이언트',
        reason: 'Anthropic은 시스템 메시지를 별도 필드로 받고, OpenAI 호환 제공자는 메시지 배열로 받는다. 공용 클라이언트가 같은 대화를 제공자에 맞는 본문과 헤더로 변환하므로 편집기 명령은 대화 내용만 전달할 수 있다.',
        alternative: '제공자마다 별도 SDK나 명령을 붙이면 그 제공자의 전용 기능을 노출하기 쉽다. 공용 형식을 택하면 모델을 바꿔도 호출부가 단순하지만, 새 제공자가 다른 응답 형식을 쓰면 변환 코드와 테스트를 추가해야 한다.',
        basis: '설계 문서',
        ref: { label: '모델 API 레이어를 분리한 이유', url: note + 'docs/ARCHITECTURE.ko.md#모델-api-레이어' },
        code: { label: '시스템 메시지·헤더·요청 본문 변환', url: note + 'lib/llm-client.js#L49-L109' },
      },
    ],
    layers: [
      [['editor', 'Obsidian 명령', '편집 중인 노트나 선택 영역에 질문']],
      [['prompt', '프롬프트 구성', '파일 경로·선택한 문맥·질문']],
      [['proxy', '로컬 OAuth 프록시', '구독 연결의 기본 접속 경로'], ['api', '제공자 API', '설정한 호스팅·로컬 모델 주소']],
      [['review', '파일 작업 검토 창', '응답에서 제안을 추리고 사용자가 편집']],
      [['vault', 'Obsidian Vault', '승인한 파일 작업을 순서대로 적용']],
    ],
    edges: [
      ['editor', 'prompt', '명령에 해당하는 텍스트'],
      ['prompt', 'proxy', 'OAuth 모드의 메시지'],
      ['prompt', 'api', 'API 모드의 메시지'],
      ['proxy', 'review', '작업 제안이 담긴 응답'],
      ['api', 'review', '작업 제안이 담긴 응답'],
      ['review', 'vault', '사용자가 확인한 JSON'],
    ],
    decisions: [
      ['같은 질문을 연결 설정에 따라 한 경로로 보낸다', '플러그인은 선택 영역 명령이면 해당 문단을, 노트 명령이면 현재 본문을 사용해 질문을 만든다. 구독 모드의 기본 목적지는 루프백 주소의 openai-oauth 프록시이며 이 요청의 설정에서는 API 키를 비운다. 제공자 모드에서는 설정한 API 주소와 형식을 사용한다. 로컬 프록시 주소는 플러그인이 처음 접속하는 위치를 뜻한다.'],
      ['파일 변경은 Vault에서만 실행한다', '모델은 새 노트 작성이나 기존 노트 교체를 제안한다. 실제 파일에 반영되는 경계는 사용자가 검토 창에서 확인한 뒤다. 이때 편집된 JSON을 다시 읽고 작업을 순차 적용한다. 여러 작업 중 뒤쪽이 실패했을 때 앞선 변경까지 되돌리는 일괄 복구는 이 실행 함수에 없다.'],
    ],
    refs: [
      { label: '설계 문서 · 런타임과 테스트 모듈', url: note + 'docs/ARCHITECTURE.ko.md' },
      { label: '편집기 명령의 문맥 선택과 질문 구성', url: note + 'main.js#L2234-L2257' },
      { label: 'OAuth·API 분기와 제공자별 요청 형식', url: note + 'lib/llm-client.js#L27-L109' },
      { label: '검토 창 · 편집한 제안의 확인과 취소', url: note + 'main.js#L2327-L2358' },
      { label: 'Vault API · 작업의 순차 적용', url: note + 'lib/vault-actions.js' },
    ],
  },
  gidne: {
    title: '시황을 만드는 수집기와 대시보드를 Redis로 연결한다',
    technology: [
      {
        name: 'Astro 레이아웃에 React 대시보드를 연결',
        reason: '공통 레이아웃과 탐색은 HTML로 전달하고, 가격 조회와 위젯 조작에는 브라우저 상태 관리가 필요했다. 실제 주식 홈은 Astro 레이아웃 안에서 DashboardClient 하나에 client:load를 지정한다.',
        alternative: '페이지 전체를 React 앱으로 구성하면 상태 경계가 하나로 통일된다. Astro에서는 정적인 부분을 따로 보낼 수 있지만, 이 홈의 React 대시보드 내부 위젯들은 같은 실행 단위를 공유한다. 개별 위젯마다 따로 내려받는 구성은 아니다.',
        basis: '설계 문서',
        ref: { label: 'Astro·React를 나눈 이유', url: gidne + 'docs/architecture.md#왜-이-구조인가' },
        code: { label: '주식 홈의 실제 client:load 경계', url: gidne + 'src/pages/index.astro' },
      },
      {
        name: 'Redis 다중 키 조회와 수익률 계산 대기열',
        reason: '관심 종목이 늘어도 API 한 번에 기간 수익률을 묶어 돌려줘야 한다. returns 경로는 최대 100개 종목의 키를 MGET 한 번으로 읽고, 계산이 남은 종목은 SADD 한 번으로 수집기에 넘긴다.',
        alternative: '종목마다 Redis를 다시 조회하고 누락된 차트를 즉시 계산하면 첫 응답부터 값을 채울 수 있지만, 외부 요청 수와 대기 시간이 종목 수에 따라 커진다. 현재 일괄 처리의 대가는 계산 전 임시 값이 먼저 돌아온다는 점이다.',
        basis: '구현 해석',
        ref: { label: '등락률 API의 일괄 조회와 대기열 등록', url: gidne + 'src/pages/api/returns.ts' },
        code: { label: '수집기의 기간 수익률 계산 작업', url: gidne + 'scripts/data-pump.ts#L396-L421' },
      },
    ],
    layers: [
      [['alpaca', 'Alpaca', '배정된 주식·암호자산 가격'], ['yahoo', 'Yahoo Finance', 'ETF·지수와 누락 시세 조회']],
      [['pump', '시세 수집기', '두 응답을 한 시황으로 병합']],
      [['redis', 'Redis', '시장 스냅샷과 갱신 시각 보관']],
      [['api', 'Astro API', '저장된 시황을 HTTP로 응답']],
      [['client', 'React 대시보드', '갱신 간격에 맞춰 재조회']],
    ],
    edges: [
      ['alpaca', 'pump', '우선 조회 시세'],
      ['yahoo', 'pump', '배정 종목과 누락분 시세'],
      ['pump', 'redis', '지수·섹터·시황 스냅샷'],
      ['redis', 'api', '전역 캐시 조회 결과'],
      ['api', 'client', '시황과 다음 조회 간격'],
    ],
    decisions: [
      ['대시보드 방문과 시세 수집의 주기를 나눈다', '4월 8일 설계 문서는 백그라운드 수집기와 Redis를 두고 Astro API가 결과를 읽는 구조를 설명한다. 이후 공개 코드에서는 수집기가 Alpaca와 Yahoo에서 받은 시세를 하나의 스냅샷에 저장한다. 전역 캐시가 만료되면 API는 503을 반환하고, 화면의 조회 훅은 15초 뒤 다시 시도한다.'],
      ['관심 종목과 기간 수익률은 다르게 채운다', '개별 시세는 캐시에 없으면 수집 대기열에 넣고 현재 요청에서도 외부 가격을 조회한다. 기간 수익률은 대기열로 넘긴 뒤 임시 0을 반환한다. 후자는 응답을 빨리 마칠 수 있지만, 응답 값만 읽는 화면에서는 아직 계산 중인 종목과 실제 보합인 종목이 같게 보인다.'],
    ],
    refs: [
      { label: '4월 8일 원본 아키텍처 · 수집기와 캐시', url: gidne + 'docs/architecture.md' },
      { label: '수집기 · 공급자별 가격 병합과 저장', url: gidne + 'scripts/data-pump.ts#L63-L119' },
      { label: '전역 캐시 조회와 만료 응답', url: gidne + 'src/pages/api/market-data.ts' },
      { label: '브라우저 · 성공 주기와 오류 재시도', url: gidne + 'src/hooks/useMarketData.ts' },
      { label: '개별 시세의 미스 처리', url: gidne + 'src/pages/api/quotes.ts' },
      { label: '기간 수익률의 대기열 처리', url: gidne + 'src/pages/api/returns.ts' },
    ],
  },
  orchestra: {
    title: 'Discord에서 검토한 기획을 실행 폴더와 GitHub PR에 남긴다',
    technology: [
      {
        name: '역할 설정과 Python 모델 어댑터',
        reason: '같은 기획 순서를 테스트용 모델, Ollama, 외부 모델 API에서도 실행해야 한다. 역할별 설정에는 제공자와 모델 이름이 들어가고, 워크플로는 선택된 어댑터의 generate를 호출한다.',
        alternative: '각 단계가 공급자 API를 직접 부르면 한 모델에 맞춘 실험은 짧아진다. 어댑터를 거치면 동일한 순서를 반복 검증하기 쉽지만, mock에서 문서가 생성됐다는 결과만으로 실제 제공자의 응답 형식이나 품질을 판단할 수 없다.',
        basis: '설계 문서',
        ref: { label: '모델 연동 가이드 · 역할·모드·확장 책임', url: tutti + 'docs/guides/model-provider-integration.md' },
        code: { label: '모의·Ollama·외부 제공자 어댑터 선택', url: tutti + 'orchestra/adapters.py#L132-L247' },
      },
      {
        name: 'GitHub Contents API와 실행별 PR',
        reason: '명세가 바뀌면 텍스트와 프로토타입 중 어느 파일이 달라졌는지 검토할 수 있어야 한다. 연동 코드는 기본 브랜치에서 실행 이름의 브랜치를 만들고 게임 폴더에 선별한 파일을 올린 뒤 PR을 연다.',
        alternative: 'Discord에 완성 파일을 첨부하면 저장소를 연결하지 않고도 결과를 받을 수 있다. PR은 파일별 변경 비교와 병합 기록을 남기지만, 저장소 쓰기 권한이 필요하고 파일을 하나씩 보내므로 업로드 도중 실패하면 일부 파일만 브랜치에 남을 수 있다.',
        basis: '구현 해석',
        ref: { label: '실행 브랜치·파일 업로드·PR 생성 순서', url: tutti + 'orchestra/github_pr.py#L214-L272' },
        code: { label: 'Discord 결과 게시와 GitHub 연결 조건', url: tutti + 'orchestra/discord_bot.py#L513-L598' },
      },
    ],
    layers: [
      [['design', '기획 워크플로', 'Discord에서 받은 아이디어 검토']],
      [['gate', 'Discord 승인 창', '사람의 승인·수정 의견'], ['auto', '자동 진행', '낮은 위험도 또는 중간 위험의 대기 만료']],
      [['final', '최종 기획 단계', '디자이너 수정안과 최종 명세 작성']],
      [['files', '로컬 실행 폴더', '명세·스키마·웹 프로토타입']],
      [['github', 'GitHub 저장소', '게임별 브랜치에 업로드 후 PR 생성']],
    ],
    edges: [
      ['design', 'gate', '중간·높은 위험 검토'],
      ['design', 'auto', '위험도와 대기 상태'],
      ['gate', 'final', '승인 또는 수정 의견'],
      ['auto', 'final', '추가 의견 없이 진행'],
      ['final', 'files', '파일로 남기는 산출물'],
      ['files', 'github', '저장소 연결 시 선별 업로드'],
    ],
    decisions: [
      ['사람의 의견을 두 번째 단계의 입력으로 둔다', '설계 검토에서 초안과 반론을 먼저 모으고, 위험도에 따라 바로 진행하거나 Discord에서 결정을 기다린다. 이후 수정안과 최종 명세를 쓸 때 그 의견을 함께 전달한다. 중간 위험도의 15초 자동 진행은 사용자가 의견 입력 창을 열어도 계속되므로 제출 시점이 실제 분기를 결정한다.'],
      ['산출물 파일과 승인 대기 목록은 수명이 다르다', '명세와 스키마, 진행 정보는 파일로 남고 승인 대기는 봇 프로세스의 메모리에 있다. 봇을 다시 띄워도 파일은 읽을 수 있지만 그 파일만으로 승인 대기가 복원되지는 않는다. 웹 콘솔과 서비스형 워크스페이스는 별도 설계 문서의 확장안이다.'],
    ],
    refs: [
      { label: '기획 엔진과 Discord 역할 구분', url: tutti + 'docs/design/discord-hybrid-design.md' },
      { label: 'Discord · 승인 대기와 분기', url: tutti + 'orchestra/discord_bot.py#L434-L516' },
      { label: '단계 간 전달과 산출물 파일 작성', url: tutti + 'orchestra/workflow.py' },
      { label: 'Discord · 최종 명세·프로토타입과 선택적 PR 연결', url: tutti + 'orchestra/discord_bot.py#L513-L598' },
      { label: '파일 선택 · 실행 브랜치 생성과 PR 생성', url: tutti + 'orchestra/github_pr.py#L214-L272' },
      { label: '확장 설계 · 서비스형 워크스페이스', url: tutti + 'docs/design/saas-workspace-design.md' },
    ],
  },
  voryve: {
    title: 'iOS에서 음악 엔진과 사이트별 영상 세션을 전환한다',
    technology: [
      {
        name: 'Kotlin 공용 코드에서 다운로드 파일의 바이트 검사',
        reason: '오프라인 재생 목록에 잘린 파일이나 HTML 오류 문서가 들어가면 다음 재생 때야 실패가 드러난다. 공용 검사기는 수신 바이트 수를 선언된 길이와 비교하고, 파일 헤더에서 판별한 컨테이너가 요청한 형식과 맞는지 확인한다.',
        alternative: '확장자나 HTTP 성공 응답만 확인하는 방식은 가볍지만 .flac이라는 이름으로 도착한 오류 문서도 통과시킨다. 헤더와 길이 검사는 파일 전체를 디코딩하는 것보다 저렴한 대신, 음악의 원본 품질이나 파일 끝까지의 디코딩 성공까지 보증하지 않는다.',
        basis: '설계 문서',
        ref: { label: '오프라인 저장의 완결성 조건', url: voryve + 'docs/quietscroll-architecture.md#계약' },
        code: { label: '오디오 길이·컨테이너·헤더 판정', url: voryve + 'shared/src/commonMain/kotlin/com/music/laya/data/sources/AudioFileValidation.kt' },
      },
      {
        name: 'Windows x64 배포 단계에서 JAR의 네이티브 파일 선별',
        reason: 'ONNX Runtime과 SQLite JDBC는 여러 운영체제용 바이너리를 함께 배포한다. RC5의 Windows 패키징은 두 JAR에서 다른 플랫폼의 네이티브 항목을 덜어 내고, 클래스·라이선스·Windows DLL이 남았는지 검사한다.',
        alternative: '원본 JAR를 그대로 넣으면 상류 릴리스를 수정하는 단계가 사라진다. 플랫폼별로 추리면 Windows 설치 용량을 줄일 수 있지만, 의존성이 바뀔 때 필요한 DLL의 경로도 다시 확인해야 한다. 이 처리는 모바일 패키지에는 적용되지 않는다.',
        basis: '설계 문서',
        ref: { label: 'RC5의 Windows 패키지 축소 범위', url: voryve + 'docs/rc5-features.md' },
        code: { label: '대상 JAR 선별과 결과 검증', url: voryve + 'tools/trim_windows_bundle.py' },
      },
    ],
    layers: [
      [['mode', '영상 모드 전환', 'SwiftUI에 화면 표시 상태 전달']],
      [['music', '음악 엔진', 'Laya 기반 네이티브 재생'], ['sessions', '영상 세션 모음', '사이트마다 세션을 필요할 때 생성']],
      [['player', 'PlayerSession', 'WKWebView와 재생 명령 관리']],
      [['defaults', 'UserDefaults', '사이트별 책갈피와 재생 설정']],
    ],
    edges: [
      ['mode', 'music', '영상 진입 전 음악 일시정지'],
      ['mode', 'sessions', '필요 시 생성·복귀 시 정지'],
      ['sessions', 'player', '선택한 사이트의 세션'],
      ['player', 'defaults', '책갈피·속도 읽기와 저장'],
    ],
    decisions: [
      ['네이티브 음악 엔진을 유지하고 영상 화면은 늦게 연다', '통합 설계 문서는 앱을 두 개로 운영하는 방안, 기존 앱을 확장하는 방안, Laya 포크에 영상 화면을 붙이는 방안을 비교했다. 포크를 쓰면 플랫폼별 음악 재생과 다운로드를 재사용할 수 있다. 대신 두 재생기가 동시에 소리를 내지 않도록 전환을 관리해야 한다. RC5의 iOS 구현은 영상을 열기 전에 음악을 일시정지하고 음악으로 돌아갈 때 영상 세션을 멈춘다.'],
      ['재생 화면을 닫아도 남겨야 할 값만 따로 둔다', '사이트별 PlayerSession은 웹뷰와 현재 재생 상태를 관리한다. 책갈피와 재생 속도 등은 사이트 이름이 들어간 키로 UserDefaults에 저장한다. 다음 세션에서 설정을 되살릴 수 있고, 화면에서 사라진 웹뷰 전체를 저장하거나 복원할 필요도 줄어든다.'],
    ],
    refs: [
      { label: '통합 설계 원문 · 별도 앱·기존 앱 확장·포크 비교', url: voryve + 'docs/quietscroll-architecture.md' },
      { label: '원작 음악 엔진과 영상 통합의 기여 범위', url: voryve + 'UPSTREAM.md' },
      { label: 'iOS 모드 전환 · 진입·복귀·종료', url: voryve + 'iosApp/iosApp/QuietVideo/QuietScrollVideoMode.swift' },
      { label: '사이트별 세션 생성과 정리', url: voryve + 'iosApp/iosApp/QuietVideo/PlayerScreen.swift#L87-L108' },
      { label: '웹뷰와 사이트별 설정 저장소', url: voryve + 'iosApp/iosApp/QuietVideo/PlayerSession.swift' },
    ],
  },
};
