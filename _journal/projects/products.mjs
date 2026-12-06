const github = (repo, revision, path) => `https://github.com/lowshot31/${repo}/blob/${revision}/${path}`;
const note = path => github('note-pilot', '86929491ab3fba6dcd35c2ae194959c4e6f6358a', path);
const community = 'https://community.obsidian.md/plugins/note-pilot';
const gidne = path => github('gidne', '6e4554545de6227b43bdc7a90878591cacc6efe4', path);
const tutti = path => github('Orchestra-Game-Spec', 'c0de4a74a6a71913b8feb3a4e71a124a10103b27', path);

export const productProjects = [
  {
    slug: 'note-pilot',
    community,
    name: 'Note Pilot',
    story: {
      heading: '회의 메모에서 다음 할 일만 새 노트로 꺼내기',
      body: [
        'Obsidian에 회의를 기록해 두면 결정 사항과 할 일이 한 문서에 섞여 있다. Note Pilot은 글을 읽는 자리에서 필요한 부분을 지정하고, 답을 어느 파일에 어떤 형태로 남길지 정할 수 있게 만든 데스크톱 플러그인이다. 문장을 다듬고 싶을 때는 답을 읽고 끝낼 수 있고, 후속 업무가 생기면 같은 패널에서 파일 작업까지 이어갈 수 있다.',
        '위 화면은 “금요일에 분류 기준을 검토한다”는 메모를 다룬 예다. 예시 제안은 회의/다음 할 일.md에 새 문서를 만들도록 되어 있다. 검토 창에서 노트 생성이라는 작업 종류와 경로를 확인하고, JSON 편집을 열면 쓸 내용을 고칠 수 있다. 이 장면은 실제 플러그인에 준비한 제안을 넣어 촬영했다.',
      ],
    },
    kind: 'Obsidian 플러그인',
    headline: 'AI의 답변을 내 노트에 쓰기까지',
    summary: 'Obsidian에서 선택한 문단을 모델에 보내고, 모델이 제안한 파일 경로와 변경 내용을 편집한 뒤 적용하는 데스크톱 플러그인.',
    accent: 'lilac',
    stack: ['JavaScript', 'Obsidian Vault API', 'Node.js Test Runner'],
    flow: ['노트·문단 선택', '쓰기 제안 검토', 'Vault에 적용'],
    sections: [
      {
        heading: '긴 노트에서 한 문단만 묻고 싶을 때',
        body: [
          '회의 노트에서 결정 사항 한 문단을 골라 “이 내용을 할 일로 정리해 줘”라고 묻는 상황을 생각해 보자. Note Pilot의 선택 영역 명령은 편집기에서 선택한 문자열을 읽고, 선택이 비어 있으면 먼저 텍스트를 선택하도록 안내한다. 기본 템플릿은 현재 파일의 경로와 선택한 본문을 함께 넣는다.',
          '현재 노트 전체를 묻는 명령도 있다. 이 경로에서는 편집기 본문을 사용한다. 따라서 무엇을 보낼지는 노트가 열려 있다는 사실보다 사용자가 고른 명령이 결정한다. 질문은 같은 템플릿 뒤에 덧붙인다.',
        ],
      },
      {
        heading: '“추가”와 “덮어쓰기”를 쓰기 전에 보여준다',
        body: [
          '답변에 파일 작업이 있을 때 플러그인은 JSON에서 작업 종류와 경로를 추린다. 지원하는 작업은 노트 생성, 폴더 생성, 기존 노트에 추가, 기존 노트 교체다. 일반 JSON 예제가 답변에 들어 있어도 지원되는 작업 형식인지 확인한다.',
          '검토 창에는 대상 경로와 첫 내용 줄이 보인다. 기존 노트를 통째로 교체하는 제안은 높은 위험도로 표시한다. 사용자가 JSON을 고쳐 확인하면 수정된 제안을 다시 읽어 Vault API로 순서대로 적용한다. 취소하면 이 경로의 파일 쓰기는 일어나지 않는다.',
        ],
      },
      {
        heading: 'Obsidian을 띄우지 않고 어디까지 확인할 수 있을까',
        body: [
          'Obsidian이 직접 읽는 main.js에 UI와 실행 코드가 들어 있고, 핵심 동작은 lib 폴더에도 있다. 이 구조 덕분에 Node에서 메모리로 흉내 낸 볼트를 만들어 새 노트를 쓰고 기존 내용 뒤에 문단을 붙여 볼 수 있다. 동시에 런타임과 테스트용 코드 사본을 함께 관리해야 한다.',
          '이 글을 준비하면서 고정한 공개 리비전의 파일 작업 테스트 20개와 문맥 구성 테스트 6개를 실행해 모두 통과하는 것을 확인했다. 검증 대상은 파일 처리와 프롬프트 구성이다. 공식 Obsidian 커뮤니티 목록에서도 note-pilot이 이 저장소를 가리키는 것을 확인했다.',
        ],
      },
    ],
    sources: [
      { label: 'Note Pilot · Obsidian 공식 커뮤니티 페이지', url: community },
      { label: '한국어 아키텍처 문서 · UI와 파일 쓰기의 경계', url: note('docs/ARCHITECTURE.ko.md') },
      { label: '플러그인 실행 코드 · 문맥 선택', url: note('main.js#L2234-L2256') },
      { label: '검토 창 · 승인한 JSON을 다시 읽어 적용', url: note('main.js#L2327-L2357') },
      { label: 'Vault 작업의 파싱·요약·실행', url: note('lib/vault-actions.js') },
      { label: '모의 Vault를 사용하는 파일 작업 테스트', url: note('tests/vault-actions.test.js') },
      { label: '선택 영역과 본문 템플릿 테스트', url: note('tests/context-builder.test.js') },
      { label: 'Obsidian 공식 커뮤니티 플러그인 목록', url: 'https://github.com/obsidianmd/obsidian-releases/blob/fc5522127a6810f7f7ba424835a517ab551216b5/community-plugins.json' },
    ],
    limit: '파일 작업·문맥 구성은 Node 단위 테스트 두 파일로 확인했다. 화면은 별도의 예시 볼트에 0.1.8을 설치해 촬영했다. 로컬 예시 제안이 검토 창에 표시되는 지점까지 확인했고, 모델 응답 품질은 측정하지 않았다.',
  },
  {
    slug: 'gidne',
    name: 'Gidne',
    story: {
      heading: '시황을 훑은 뒤 관심 종목 하나를 자세히 읽기',
      body: [
        'Gidne는 시장 전체와 개별 종목을 오가며 보는 사람을 위한 대시보드다. 화면 위쪽의 시장 심리 점수와 지수로 장의 분위기를 먼저 읽고, 아래쪽 차트와 종목 목록으로 내려가 어떤 움직임이 있었는지 살펴본다. 여러 위젯이 같은 시세를 참고하므로 한 번 수집한 값을 여럿이 읽는 구조가 필요했다.',
        '가령 관심 목록에 새 종목을 넣은 시점에 현재가를 찾았더라도 주간 수익률은 아직 집계 전일 수 있다. 현재가 API는 외부 조회를 시도하고, 기간 수익률 API는 계산을 대기열에 맡긴다. 두 칸이 같은 시점에 채워지리라 기대하면 화면을 잘못 읽기 쉽다. 이 글에서는 각 숫자가 어느 경로를 거쳐 도착하는지 따로 따라간다.',
      ],
    },
    kind: '시장 데이터 대시보드',
    headline: '시세를 모으는 시간과 읽는 시간을 나누다',
    summary: '주식·지수·섹터 흐름을 한 화면에 모으는 대시보드. 데이터 수집기와 Astro API, React 화면이 캐시를 통해 어떻게 연결되는지 살펴봤다.',
    accent: 'blue',
    stack: ['TypeScript', 'Astro', 'React', 'Redis'],
    flow: ['외부 시세 수집', 'Redis에 집계', '위젯별 조회'],
    sections: [
      {
        heading: '브라우저가 열리기 전에 시장 한 장을 만들어 둔다',
        body: [
          '초기 dev-archive에는 Gidne의 제품 정의와 정적 HTML 목업이 남아 있다. 이후 단독 저장소에서는 4월 29일 수집기에 Alpaca와 Yahoo를 함께 쓰는 경로가 들어갔다. 아래에서 살펴본 구현은 이 변경을 포함한 단독 저장소 버전이다.',
          '시장 화면을 열 때마다 여러 지수와 섹터 ETF를 하나씩 요청하면, 같은 대시보드를 보는 사람 수만큼 같은 일을 반복하게 된다. Gidne에는 브라우저와 따로 도는 수집기인 data-pump가 있다. 수집기는 종목 종류에 따라 Alpaca와 Yahoo Finance로 나누어 요청하고, Alpaca 결과에 유효한 가격이 없는 종목은 Yahoo 조회 대상으로 넘긴다.',
          '수집기는 시세 띠, 섹터, 지수, 시장 심리와 갱신 시각을 한 응답으로 묶어 Redis에 60초 만료로 저장한다. 화면의 market-data API는 이 결과를 읽고 성공 응답에 5초 캐시 정책을 붙인다. 여기서 60초는 저장된 결과의 만료 시간이고 5초는 응답을 재사용할 수 있는 시간이다.',
        ],
      },
      {
        heading: '처음 추가한 관심 종목에는 별도 경로가 필요하다',
        body: [
          '개별 종목 시세는 입력 기호를 대문자로 정규화하고 중복을 제거한 뒤 한 요청에서 최대 30개까지 Redis에 일괄 조회한다. 캐시에 없는 종목은 수집 대기열과 관찰 목록에 등록한다. 같은 요청에서도 외부 소스에서 빠르게 값을 구해 보므로 새 관심 종목이 다음 수집 주기까지 항상 기다려야 하는 것은 아니다.',
          '주간·월간 등락률 API는 다른 선택을 한다. 캐시에 값이 없으면 계산을 수집기에 맡기고 두 기간의 임시 값으로 0을 돌려준다. 사용자에게 보이는 0%만으로는 보합인지 아직 집계 전인지 알 수 없다. 이 사례에서 다음에 손볼 부분은 캐시 속도보다 미집계 상태를 응답에 표현하는 방식이다.',
        ],
      },
      {
        heading: '캐시가 비었을 때도 사용자에게 이유가 보여야 한다',
        body: [
          '전역 캐시가 비었을 때 market-data는 HTTP 503을 응답한다. React 대시보드가 오류를 받고 이전 데이터도 없다면 “시황 데이터 집계 중” 안내와 수동 새로고침 버튼을 표시한다. 회고에서 이야기한 위젯별 복구와 함께, 빈 화면 전체에 적용되는 이 초기 분기도 코드를 읽을 때 확인해야 한다.',
          '시장 심리 계산의 테스트는 가상의 세 섹터와 변동성지수 입력을 만든다. 상승 입력에서는 점수와 주도 섹터를 확인하고, 하락 입력에서는 점수 0과 공포 등급을 확인한다. 이 테스트에서 읽을 수 있는 것은 지표 계산의 동작이며, 금융 예측의 적중률을 측정한 기록은 아니다.',
        ],
      },
    ],
    sources: [
      { label: '초기 아카이브 · Gidne 제품 정의', url: github('dev-archive', 'e4bb6764d8ce485aa0cdd5d4f7e246df00561798', 'gidne/Gidne_Product_Definition.md') },
      { label: '단독 저장소 · 4월 29일 시세 폴백 구현 커밋', url: 'https://github.com/lowshot31/gidne/commit/815c7b1ac2b5961bdd52a455f80ed1b7b39ef24a' },
      { label: '기술 아키텍처와 데이터 소스', url: gidne('docs/architecture.md') },
      { label: '4월 8일 회고 · 캐시 실패 처리', url: gidne('docs/retro/RETRO_2026-04-08.md') },
      { label: '수집기 · 시세 병합과 스냅샷 저장', url: gidne('scripts/data-pump.ts#L63-L119') },
      { label: '전역 시황 API · 캐시와 503 응답', url: gidne('src/pages/api/market-data.ts') },
      { label: '종목 시세의 캐시 미스 처리', url: gidne('src/pages/api/quotes.ts') },
      { label: '기간 수익률의 미집계 응답', url: gidne('src/pages/api/returns.ts') },
      { label: '대시보드의 빈 상태와 새로고침', url: gidne('src/components/DashboardClient.tsx#L68-L109') },
      { label: '시장 심리 점수의 입력과 단언', url: gidne('src/lib/market-pulse.test.ts') },
    ],
    limit: '공개 코드와 회고를 대조했다. 당시 배포 환경의 현재 가동 여부, 실시간 시세 품질, 외부 API 응답 시간은 이번에 측정하지 않았다.',
  },
  {
    slug: 'orchestra',
    name: 'Orchestra / Tutti',
    story: {
      heading: '기획 회의가 끝났을 때 개발자가 인수하는 것',
      body: [
        '한 줄짜리 게임 아이디어를 받은 팀은 재미의 핵심, 구현 범위, 첫 플레이에서 확인할 동작을 먼저 합의해야 한다. Tutti는 이 논의를 Discord 스레드에서 진행하고, Orchestra 엔진이 초안과 기술 검토 의견을 차례로 다음 역할에 넘긴다. 기획자가 방향을 고치면 그 의견도 수정안과 최종 명세의 입력으로 들어간다.',
        '공개 예시인 “우주 공룡 게임”을 인수하는 개발자는 PR에서 세 가지를 읽을 수 있다. Markdown 명세에는 제안한 플레이 규칙이, JSON에는 실행에 쓴 설정이, 프로토타입에는 실제로 움직이는 부분이 담긴다. 명세의 자원 수집 아이디어와 브라우저 코드의 타이머·장애물을 나란히 보면 다음 작업으로 무엇을 구현해야 할지 가려낼 수 있다.',
      ],
    },
    kind: '게임 기획 자동화',
    headline: '게임 아이디어가 검토 가능한 PR이 되기까지',
    summary: '짧은 게임 아이디어를 초안·기술 검토·수정안·최종 명세로 이어 주는 Python 워크플로. Discord에서 사람이 개입하고 GitHub에 결과를 남긴다.',
    accent: 'rose',
    stack: ['Python', 'Discord', 'GitHub API', 'HTML·JavaScript'],
    flow: ['기획·기술 검토', '위험도와 승인', '명세·PR 생성'],
    sections: [
      {
        heading: '“우주 공룡 게임”을 기획 회의에 올린다면',
        body: [
          '공개 결과물에 남은 입력은 “우주 공룡 게임” 한 줄이다. 이 정도로는 첫 장면도, 플레이어가 실패하는 조건도 정해지지 않는다. Orchestra의 첫 단계에서 디자이너가 초안을 만들면 기술 검토자가 그 초안을 읽는다. 이어 디자이너가 검토 의견에 답하고 제품 책임자 역할이 세 문서를 받아 위험도를 정한다.',
          '사람이 덧붙인 의견은 다음 단계에서 디자이너가 수정안을 쓸 때와 작성자가 최종 명세를 쓸 때 함께 전달된다. 공개 workflow.py에서 이 경로를 따라가면 역할의 생성 메서드는 순서대로 여섯 번 호출된다. 앞 단계에서 무엇을 받아 다음 역할에 건네는지가 이 프로젝트의 협업 방식이다.',
        ],
      },
      {
        heading: '사람이 끼어들 순간을 위험도에 따라 바꿨다',
        body: [
          'Discord 경로에서 위험도가 낮으면 다음 단계로 이어지고, 중간이면 15초의 대기 시간이 주어진다. 높으면 승인이나 수정 의견을 기다린다. 위험도를 해석할 수 없는 응답도 높은 위험으로 처리한다.',
          '여기서 입력 창을 열었다는 사실과 의견을 제출했다는 사실은 다르다. 중간 위험도에서는 의견을 쓰는 동안에도 타이머가 작동한다. 대기 작업을 프로세스 메모리에 두므로, 재시작 후 어떤 요청을 다시 받아야 하는지는 향후 복구 설계의 과제로 남는다.',
        ],
      },
      {
        heading: '기획서와 프로토타입의 내용을 따로 읽었다',
        body: [
          '최종 Markdown에는 역할들이 정리한 기획 내용이 들어간다. game_schema.json에는 원본 아이디어, 모드, 프리셋, 사람의 의견, 진행 단계와 미리 정해 둔 게임 루프 필드가 들어간다. GitHub 연동 코드는 실행별 브랜치를 만들고 명세와 스키마 및 프로토타입 파일을 담아 PR을 연다.',
          '공개된 tutti-game-artifacts의 dino 명세는 자원 수집과 공룡 강화를 제안한다. 같은 폴더의 JavaScript에서 확인되는 동작은 60초 타이머와 장애물 이동이다. 별도 연결 시험인 tutti-game-test의 dinogame 예제에는 장애물을 클릭하면 점수를 더하는 코드가 있다. 두 결과를 곁에 놓으면, 생성된 명세의 아이디어가 어느 정도까지 화면 동작으로 옮겨졌는지 구분할 수 있다.',
        ],
      },
    ],
    sources: [
      { label: '설계 인수 문서 · CLI, Discord와 산출물', url: tutti('docs/design/orchestra-handoff.md') },
      { label: '역할 사이의 초안·검토·반론 전달', url: tutti('orchestra/workflow.py#L67-L139') },
      { label: '수정안과 최종 명세 생성', url: tutti('orchestra/workflow.py#L156-L263') },
      { label: 'Discord 승인 대기 처리', url: tutti('orchestra/discord_bot.py#L434-L510') },
      { label: '게임 스키마의 고정 필드와 실행 정보', url: tutti('orchestra/workflow.py#L316-L343') },
      { label: '결과 파일 업로드와 PR 생성', url: tutti('orchestra/github_pr.py#L214-L272') },
      { label: '모의 실행 테스트 · 개입 의견과 최종 산출물', url: tutti('tests/test_workflow.py#L115-L175') },
      { label: 'tutti-game-artifacts · 우주 공룡 게임 명세', url: github('tutti-game-artifacts', '78489b409f940479e9534e37f95ce5d52bbbbb17', 'games/dino/final_game_spec.md') },
      { label: 'tutti-game-artifacts · 타이머와 장애물', url: github('tutti-game-artifacts', '78489b409f940479e9534e37f95ce5d52bbbbb17', 'games/dino/prototype/game.js') },
      { label: 'tutti-game-test · 연결 시험의 클릭 점수 처리', url: github('tutti-game-test', '029402b6d05b78175b7e2c40c24717a2b467ca7f', 'games/dinogame/prototype/game.js') },
    ],
    limit: '확인 범위는 공개 엔진과 두 결과 저장소다. 현재 Discord·모델의 실연동, 대기 중인 승인 복구, 생성된 게임 명세 전체의 구현 여부는 별도로 검증해야 한다.',
  },
];
