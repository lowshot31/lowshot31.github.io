function repositoryNotes(repository, files) {
  return Object.fromEntries(Object.entries(files).map(([path, note]) => [repository + '/' + path, note]));
}

export const productReading = {
  'note-pilot': {
    title: '같은 문장도 “추가”와 “교체”의 결과가 다르다',
    examples: [
      {
        label: '기존 노트에 추가',
        input: '“월요일 회의”라는 내용이 있는 노트에 “시안 검토”를 append_note로 제안했다.',
        rule: '사용자가 확인하면 기존 내용을 읽어 빈 줄 하나를 사이에 두고 새 내용을 붙인다.',
        result: '노트에는 “월요일 회의”와 “시안 검토”가 두 문단으로 남는다.',
      },
      {
        label: '같은 노트 전체 교체',
        input: '같은 경로와 같은 새 문장을 사용하되 작업 종류가 modify_note다.',
        rule: '검토 창은 교체를 높은 위험도로 표시한다. 사용자가 확인하면 새 내용이 파일 본문 전체가 된다.',
        result: '확인한 경우 “시안 검토”만 남는다. 검토 창을 취소하면 기존 “월요일 회의”가 유지된다.',
      },
    ],
    evidence: {
      'community.obsidian.md/plugins/note-pilot': 'Obsidian에서 사용자가 찾아볼 수 있는 Note Pilot 등록 페이지다. 여기서 플러그인을 식별하고, 실행 방식은 해당 버전의 저장소 코드에서 확인할 수 있다.',
      'obsidianmd/obsidian-releases/community-plugins.json': '공식 커뮤니티 목록에서 id가 note-pilot인 항목에 플러그인 이름과 lowshot31/note-pilot 저장소가 함께 기록돼 있다. 등록 여부를 확인하는 자료다.',
      ...repositoryNotes('lowshot31/note-pilot', {
        'docs/ARCHITECTURE.ko.md': 'Obsidian이 직접 읽는 main.js와 Node 테스트가 읽는 lib의 역할을 설명한다. 같은 로직을 두 곳에 두는 유지비와 TypeScript 빌드로 전환할 때의 이점도 설계자가 적어 뒀다.',
        'main.js': '선택 영역 명령은 편집기에서 고른 문자열이 비었는지 먼저 확인한다. 파일 변경 응답을 받은 뒤에는 검토 창에서 사용자가 고친 JSON을 다시 파싱하고, 확인한 경우에만 실행 함수로 보낸다.',
        'lib/vault-actions.js': '폴더 생성, 노트 생성·추가·교체를 Vault API 호출로 바꾼다. 목록에 여러 작업이 있으면 앞 작업을 기다린 뒤 다음 작업을 수행한다.',
        'tests/vault-actions.test.js': '메모리에 만든 가짜 볼트에 작업을 적용해 본문 변경과 적용 순서를 확인한다. 일반 JSON 예제를 파일 수정 제안으로 오인하지 않는지도 검사한다.',
        'tests/context-builder.test.js': '같은 노트에 본문과 선택 영역을 함께 주었을 때 선택한 텍스트가 프롬프트에 들어가는지 확인한다. 사용자 템플릿 치환과 최근 대화 개수 제한도 별도 사례로 다룬다.',
        'lib/llm-client.js': '구독 모드에서는 로컬 프록시 주소를 쓰고, 제공자 모드에서는 설정한 API 주소를 사용한다. Anthropic용 요청에서는 시스템 메시지를 본문 속 별도 필드로 옮긴다.',
        'package.json': '테스트 명령은 Node 내장 러너로 tests 폴더를 실행하며, verify 명령은 테스트 다음에 릴리스 검사를 호출한다. Obsidian 화면을 띄우는 단계는 이 명령에 없다.',
      }),
    },
  },
  gidne: {
    title: '관심 종목 두 개 중 하나만 계산됐다면',
    examples: [
      {
        label: '기간 수익률이 캐시에 있음',
        input: '가상의 요청에서 A 종목의 주간·월간 캐시 값이 각각 2와 −1이다.',
        rule: 'returns API가 A의 키를 읽으면 저장된 두 수치를 결과 객체로 옮긴다.',
        result: 'A의 응답은 2와 −1이다. 이미 값이 있으므로 이 종목을 계산 대기열에 넣지 않는다.',
      },
      {
        label: '같은 요청에서 한 종목만 누락',
        input: '함께 요청한 B 종목에는 아직 기간 수익률 키가 없다.',
        rule: 'API는 누락된 B를 수집 대기열에 넣고, 현재 응답에는 주간·월간 값으로 각각 0을 채운다.',
        result: 'A의 값은 그대로 오고 B만 0과 0으로 돌아온다. B가 실제로 보합이었는지는 이 응답만으로 판별할 수 없다.',
      },
    ],
    evidence: {
      'lowshot31/dev-archive/gidne/Gidne_Product_Definition.md': '초기 기획서에는 개별 종목 등락률에서 기준 지수 등락률을 빼 상대 강도를 읽겠다는 구상이 있다. 이후 단독 저장소에서 맡은 수집기와 API의 구체적인 동작은 별도 소스에 있다.',
      ...repositoryNotes('lowshot31/gidne', {
        'commit/815c7b1ac2b5961bdd52a455f80ed1b7b39ef24a': '시세 수집에 Alpaca와 Yahoo를 함께 쓰도록 바꾼 변경 이력이다. 날짜와 코드 차이를 함께 볼 수 있어 초기 설계와 나중 구현의 순서를 확인할 수 있다.',
        'docs/architecture.md': 'Astro로 페이지의 공통 틀을 제공하고 실시간 조작은 React에서 맡으며, 백그라운드 수집기가 Redis에 읽기용 결과를 준비하는 이유를 기록했다. 4월 8일 시점의 설계 설명이다.',
        'docs/retro/RETRO_2026-04-08.md': '전역 시황 캐시가 없을 때 어떤 위젯을 계속 보여줄지 돌아본 기록이다. 회고에서 의도한 부분 복구와 실제 초기 오류 화면을 비교할 기준이 된다.',
        'scripts/data-pump.ts': '수집기는 Alpaca에서 가격이 없거나 0인 종목을 Yahoo 조회 대상으로 넘기고 두 결과를 합친다. 같은 프로세스에서 요청 대기열에 들어온 종목의 기간 수익률도 계산한다.',
        'src/pages/api/market-data.ts': '전체 시황 스냅샷을 읽으면 200과 짧은 캐시 정책을 반환하고, 스냅샷이 없다면 503을 보낸다. 가격을 모으는 수집기와 이미 모인 값을 전달하는 API가 갈리는 지점이다.',
        'src/pages/api/quotes.ts': '시세를 요청한 종목 기호의 중복을 없애고 최대 30개 키를 한 번에 읽는다. 빠진 종목은 관찰 목록과 대기열에 넣고 해당 요청에서도 가격을 구해 본다.',
        'src/pages/api/returns.ts': '기간 수익률은 최대 100개 종목을 MGET 한 번으로 조회한다. 누락된 키의 종목은 묶어서 SADD로 대기열에 보내고 그 자리에 임시 0을 반환한다.',
        'src/components/DashboardClient.tsx': '오류가 있으면서 표시할 전역 데이터도 없으면 집계 안내와 수동 새로고침 버튼을 보여준다. 저장한 위젯 배치가 오래된 버전이거나 읽을 수 없는 경우 기본 배치로 되돌리는 로직도 있다.',
        'src/lib/market-pulse.test.ts': '가상의 섹터 등락률·상대 강도·변동성지수를 조합해 점수와 주도 섹터 또는 공포 등급을 확인한다. 시장 예측을 사후 평가하는 테스트는 아니다.',
        'src/hooks/useMarketData.ts': '성공한 응답에서는 서버가 알려준 pollingInterval로 다음 조회를 예약한다. 오류가 나면 15초 뒤 다시 조회하고 오류 상태를 화면에 전달한다.',
        'src/pages/index.astro': '주식 홈은 공통 Astro 레이아웃 안에 React의 DashboardClient를 하나 두고 client:load로 활성화한다. 이 페이지에서 개별 위젯마다 별도 실행 단위를 만들지는 않는다.',
      }),
    },
  },
  orchestra: {
    title: '같은 기획이라도 위험도 판정 한 줄이 다음 단계를 바꾼다',
    examples: [
      {
        label: '위험도를 읽을 수 있는 경우',
        input: 'Discord에서 받은 기획 검토가 “RISK: LOW”로 끝났다고 하자.',
        rule: '파서는 검토 문장 뒤쪽부터 위험도 표시를 찾고, 봇은 낮은 위험으로 분류되면 바로 최종화 경로로 넘긴다.',
        result: '이 경로에서는 사용자가 승인 버튼을 누를 때까지 기다리지 않고 수정안과 최종 명세 작성을 진행한다.',
      },
      {
        label: '위험도 표시가 빠진 경우',
        input: '같은 아이디어인데 검토 응답에 “문제없어 보입니다”만 있고 위험도 표시는 없다.',
        rule: '파서에서 지정 형식을 찾지 못하면 기본값 HIGH를 돌려준다. Discord에서는 사람이 승인하거나 수정 의견을 낼 수 있다.',
        result: '본문의 긍정적인 어조만으로 자동 진행하지 않는다. 사람이 수정 의견을 제출했다면 그 문장이 후속 작성 단계로 전달된다.',
      },
    ],
    evidence: {
      ...repositoryNotes('lowshot31/Orchestra-Game-Spec', {
        'docs/design/orchestra-handoff.md': 'CLI와 Discord가 실행 입구이고 기획 과정의 Markdown·JSON·프로토타입 파일이 작업 결과라는 인수 문서다. 역할 규칙과 진행판이 코드 어디에 있는지도 짚는다.',
        'orchestra/workflow.py': '초안, 기술 검토, 반론, 제품 책임자의 위험도 검토를 순서대로 전달한다. 후속 단계에서는 개입 의견을 받아 최종 명세를 쓰고, 원래 아이디어와 고정 필드를 포함한 스키마를 저장한다.',
        'orchestra/discord_bot.py': '스레드별 대기 상태를 메모리에 두고 승인·피드백 또는 타이머에 따라 다음 단계를 호출한다. 최종화 후 프로토타입을 생성하고 저장소 연결 조건이 맞으면 PR 생성을 요청한다.',
        'orchestra/github_pr.py': '실행 이름으로 브랜치를 준비한 뒤 명세, JSON, 프로토타입을 파일 단위로 올린다. 업로드 작업들이 끝난 다음 기본 브랜치를 대상으로 PR을 연다.',
        'tests/test_workflow.py': '모의 어댑터로 두 단계의 실행을 연결해 파일이 생성되는지, 원래 아이디어와 사람의 의견이 결과에 보존되는지 검사한다. 실제 Discord 승인 버튼과 모델 품질은 이 테스트의 범위 밖이다.',
        'docs/design/discord-hybrid-design.md': '기능·스프린트·작업·실행을 Discord 채널과 스레드에 대응시킨 초기 설계다. 실제 봇 연결 전에 모의 전송으로 어떤 메시지를 어디에 보낼지 확인하는 순서를 제안한다.',
        'docs/design/saas-workspace-design.md': '서비스 이용자의 계정 연결과 특정 Discord 서버에 봇을 설치하는 권한을 구분한다. 여러 고객이 쓰는 워크스페이스로 확대할 때의 설계안이다.',
        'docs/guides/model-provider-integration.md': '역할별 모델 선택은 설정, 요청 형식은 어댑터, 기획 순서는 워크플로가 맡는다고 설명한다. 동일한 실행 흐름에 mock·Ollama·외부 API 모드를 끼우는 방법을 볼 수 있다.',
        'orchestra/adapters.py': '제공자별 어댑터가 공통 generate 메서드를 제공한다. 역할의 설정값을 받아 모의 구현 또는 해당 제공자의 구현을 고르는 팩터리도 이 파일에 있다.',
      }),
      'lowshot31/tutti-game-artifacts/games/dino/final_game_spec.md': '우주 공룡을 타고 자원을 모아 강화하는 아이디어와 아직 정해야 할 적 유형을 적은 생성 명세다. 문서에 나온 기획 항목을 게임에서 실제로 조작할 수 있는지는 프로토타입 코드에서 따로 확인할 수 있다.',
      'lowshot31/tutti-game-artifacts/games/dino/prototype/game.js': '시작 버튼이 60초 타이머를 열고 장애물 요소 하나를 만들어 옆으로 움직인다. 이 스크립트에서 명세에 적힌 자원 수집이나 공룡 강화의 처리 경로는 확인되지 않는다.',
      'lowshot31/tutti-game-test/games/dinogame/prototype/game.js': '다른 연결 시험에서 생성된 스크립트는 장애물에 클릭 이벤트를 붙여 점수를 올린다. 같은 계열의 아이디어여도 저장소마다 생성된 조작이 달랐음을 보여준다.',
    },
  },
  voryve: {
    title: 'FLAC으로 요청한 파일 두 개를 어떻게 판정할까',
    examples: [
      {
        label: '테스트용 헤더와 길이가 맞음',
        input: '유효한 STREAMINFO를 담은 모의 FLAC 헤더와 수신 1,000바이트, 기대 1,000바이트를 검사기에 준다.',
        rule: '선언한 길이와 실제 길이가 같고, 헤더로 판별한 컨테이너가 요청한 FLAC 형식이며 헤더보다 큰 파일인지 확인한다.',
        result: '분류 결과는 FLAC이다. 이는 다운로드 검사를 통과한 예이며 원본 녹음 품질이나 전곡 재생을 측정한 결과는 아니다.',
      },
      {
        label: '같은 헤더지만 전송이 짧음',
        input: '동일한 모의 FLAC 헤더에 수신 900바이트, 기대 1,000바이트를 전달한다.',
        rule: '검사기는 컨테이너 판정에 앞서 수신 길이와 기대 길이를 비교한다.',
        result: '길이가 맞지 않아 검증이 실패한다. 확장자와 앞부분이 FLAC처럼 보여도 이 검사에서 완료 파일로 인정되지 않는다.',
      },
    ],
    evidence: {
      ...repositoryNotes('lowshot31/quietscroll-music', {
        'releases/tag/v1.0.0-rc.5': '하나의 통합 앱으로 공개된 RC5의 배포 단위와 플랫폼별 첨부 파일을 확인하는 페이지다. 실행 파일을 받는 출발점과 소스에서 구현을 읽는 출발점이 연결된다.',
        'compare/6ae163b82847a9355f09905c54759946b2d3c81c...fdd06fb04e1b9685e99cb9aa4f90dee9f3ef9b48': '검토 당시 RC5 이후 개발 브랜치에 추가된 변경을 보여준다. 비교 범위에서 추가된 것은 기록 문서와 내보내기 도구를 고친 커밋 한 건이어서 앱 기능 설명의 기준은 RC5로 잡았다.',
        'docs/images/video-comparison-rc4.jpg': 'RC4에서 기록한 Android 영상 화면의 전후 모습을 나란히 놓은 이미지다. 조작부의 배치 변화를 볼 수 있으며 RC5 시점에 새로 촬영한 화면은 아니다.',
        'UPSTREAM.md': '음악 재생·음원 탐색의 기반인 Laya·BitChord와 QuietScroll 기여자들의 영상 통합 범위를 적었다. 한 앱에서 재사용한 부분과 추가한 부분을 구분할 수 있다.',
        'iosApp/iosApp/QuietVideo/QuietScrollVideoMode.swift': '영상 열기는 음악을 먼저 일시정지하고 세션이 없을 때 생성한다. 음악으로 복귀하면 영상을 멈춰 화면을 숨기고, 세션을 비우는 동작은 별도 종료 함수가 맡는다.',
        'shared/src/commonMain/kotlin/com/music/laya/data/RegionalCharts.kt': '한국 공개 플레이리스트와 다른 국가의 차트 피드에서 곡 목록을 읽어 공통 형태로 만든다. 국가별 결과를 메모리에 두고 3시간 이내의 캐시를 다시 사용한다.',
        'shared/src/jvmTest/kotlin/com/music/laya/data/RegionalChartsTest.kt': '샘플 응답을 파서에 넣어 곡 순서와 중복 처리, 빈 결과를 확인한다. 테스트가 외부 차트의 현재 인기 순위를 검사하는 것은 아니다.',
        'shared/src/commonMain/kotlin/com/music/laya/data/sources/AudioFileValidation.kt': '수신 바이트 수를 먼저 확인하고 앞부분에서 실제 컨테이너를 판별한다. FLAC은 식별 문자열뿐 아니라 필수 STREAMINFO 블록의 구조와 최소 파일 크기도 검사한다.',
        'shared/src/commonTest/kotlin/com/music/laya/data/sources/AudioFileValidationTest.kt': '같은 모의 FLAC 헤더에 정상·부족·초과 길이를 넣어 검사 결과가 달라지는지 확인한다. HTML이나 재생목록을 FLAC이라고 표시한 경우도 실패 사례로 둔다.',
        'docs/verification.md': '버전과 플랫폼별로 빌드·패키지 확인과 실제 재생 조작 기록을 구별해 적었다. 어느 플랫폼의 어느 조건에서 수행한 검사인지 확인할 때 사용하는 자료다.',
        'docs/quietscroll-architecture.md': '별도 음악 앱, 기존 앱 확장, Laya 포크에 영상 화면을 결합하는 세 선택을 비교했다. 다운로드는 임시 파일을 검사한 다음 최종 파일과 저장 목록에 반영한다는 조건도 기록했다.',
        'iosApp/iosApp/QuietVideo/PlayerScreen.swift': '영상 화면이 요청한 사이트에 맞는 세션을 찾거나 생성하고, 모아 둔 세션을 일괄 정지하거나 정리하는 메서드를 둔다. 모드 전환기가 어느 세션들에 영향을 주는지 보여준다.',
        'iosApp/iosApp/QuietVideo/PlayerSession.swift': '사이트 세션 하나가 WKWebView와 재생 명령을 관리한다. 책갈피와 재생 속도 등은 사이트 구분이 들어간 UserDefaults 키로 저장해 다음 세션에서도 읽게 한다.',
        'docs/rc5-features.md': 'RC5의 변경을 기능별로 설명하고, PC 패키지 축소가 Windows용 JAR 정리에 적용된 범위를 밝힌다. Android와 iOS 패키지도 같은 방법으로 줄였다는 기록은 아니다.',
        'tools/trim_windows_bundle.py': 'Windows x64용 ONNX·SQLite JAR에서 다른 플랫폼의 네이티브 항목을 골라 제외한다. 패키지를 교체하기 전에 클래스 내용, 라이선스 항목, 필요한 Windows DLL이 남았는지 확인한다.',
      }),
    },
  },
};
