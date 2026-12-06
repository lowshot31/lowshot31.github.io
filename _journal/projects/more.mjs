const git = 'https://github.com/lowshot31';
const voryve = git + '/quietscroll-music/blob/6ae163b82847a9355f09905c54759946b2d3c81c/';
const simple = git + '/SimpleFuncs/blob/1d1dea0185574198d0ee2514c651f3909375c353/';
const archive = git + '/dev-archive/blob/e4bb6764d8ce485aa0cdd5d4f7e246df00561798/Global_in/project_crawling/';
const kotlinData = 'shared/src/commonMain/kotlin/com/music/laya/data/';

export const moreProjects = [
  {
    slug: 'voryve',
    name: 'Voryve',
    kind: '오픈소스 포크 · 미디어 앱',
    headline: '음악에서 영상으로 넘어갈 때, 소리는 누가 맡을까?',
    summary: 'QuietScroll의 동영상 화면과 Laya의 음악 재생기를 한 앱에 묶었다. RC5에서 재생 전환, 국가별 차트, 오프라인 파일 검사가 어떻게 이어지는지 살펴본다.',
    stack: ['Kotlin Multiplatform', 'SwiftUI', 'Android', 'Windows'],
    accent: 'lilac',
    flow: ['음악 재생', '영상 모드 열기', '음악으로 복귀'],
    sections: [
      { heading: '동영상으로 갈 때만 두 번째 플레이어를 연다', body: [
        '노래를 듣다가 짧은 영상을 열면, 화면은 하나여도 재생기는 둘이다. Voryve의 음악 엔진과 음원 탐색 기반은 04pril/Laya와 BitChord의 작업에서 왔다. 이 포크에서는 lowshot31과 기여자가 만든 QuietScroll 영상 화면을 연결하고, 어느 쪽이 소리를 내는지 모드를 전환하는 지점에서 정한다.',
        'iOS에서 영상을 여는 함수는 먼저 음악 엔진을 일시정지한다. 영상 세션이 없으면 그때 만들고 화면을 표시한다. 음악으로 돌아올 때는 모든 영상 세션을 멈추고 화면을 숨긴다. 세션을 완전히 정리하는 함수는 따로 있다. 같은 앱 안에서 뒤로 가는 동작과 엔진 자체를 종료하는 동작이 다른 이유를 코드에서 볼 수 있다.',
      ] },
      { heading: '한국 차트의 첫 곡을 눌렀을 때', body: [
        'RC5의 홈에서는 로그인 전에도 국가를 골라 인기 곡을 살펴볼 수 있다. 한국 차트는 Apple Music의 한국 Top 100 공개 플레이리스트에서 앞 50곡을 읽는다. 다른 일곱 국가는 국가별 순위 피드를 먼저 요청한다. 차트에서 곡을 누르면 제목과 아티스트를 채운 음악 검색으로 이어진다.',
        '국가별 응답은 3시간 동안 메모리에 보관한다. 테스트는 같은 ID가 두 번 나오거나 제목이 빈 항목이 섞인 피드를 넣고, 남은 곡이 원래 순서대로 1위부터 표시되는지 확인한다. 빈 응답을 받으면 차트를 만들어 채우지 않고 오류로 돌려주는 경우도 검사한다.',
      ] },
      { heading: '파일에 FLAC이라고 쓰여 있어도', body: [
        '오프라인 보관함에 넣을 파일은 수신 바이트 수와 앞부분의 형식을 검사한다. 예상 길이가 주어지면 받은 길이와 일치해야 한다. FLAC을 요청한 경우에는 파일 첫 표식, 첫 메타데이터 블록의 구조, 샘플 레이트와 비트 수를 살핀다. 헤더 길이만 채운 파일도 거절한다.',
        '공통 테스트에는 다운로드가 중간에 끊긴 경우, 서버가 오류 페이지를 돌려준 경우, MP4의 이름만 FLAC으로 바꾼 경우가 들어 있다. 이 검사로 보관함에 잘못된 파일이 들어가는 일은 걸러낼 수 있다. 원본 녹음의 음질이나 마스터링 이력을 판별하는 검사는 별도로 필요하다.',
      ] },
      { heading: 'QuietScroll과 Voryve의 버전 읽기', body: [
        '예전 QuietScroll의 다운로드 저장소에는 모바일 0.13.1과 Windows 0.12.1 자료가 남아 있다. 이어지는 통합판의 공개 릴리스는 소스 저장소에서 관리한다. 2026년 12월 1일 공개된 Voryve 1.0.0 RC5는 개인용 미리보기다. 기본 브랜치의 예전 RC1 소개보다 나중에 공개된 RC5 태그를 이 글의 기준으로 삼았다.',
        'RC5 검증 문서는 Android 릴리스 빌드와 iOS 패키지 검사, Windows 패키지 검사를 각각 기록한다. 파일이 빌드됐다는 기록과 손에 든 기기에서 새 다운로드 화면을 끝까지 써봤다는 기록은 독자가 따로 확인할 수 있게 구분돼 있다.',
      ] },
    ],
    sources: [
      { label: 'Voryve RC5 공개 릴리스', url: git + '/quietscroll-music/releases/tag/v1.0.0-rc.5' },
      { label: 'RC5 이후 최신 공개 브랜치까지의 문서 변경', url: git + '/quietscroll-music/compare/6ae163b82847a9355f09905c54759946b2d3c81c...fdd06fb04e1b9685e99cb9aa4f90dee9f3ef9b48' },
      { label: 'Android 조작부의 전후 비교 · RC4 화면 기록', url: voryve + 'docs/images/video-comparison-rc4.jpg' },
      { label: '음악 엔진과 영상 통합의 원 저작자·기여 범위', url: voryve + 'UPSTREAM.md' },
      { label: 'iOS · 영상 화면 열기와 닫기', url: voryve + 'iosApp/iosApp/QuietVideo/QuietScrollVideoMode.swift' },
      { label: '국가 차트 · 지역별 데이터와 캐시', url: voryve + kotlinData + 'RegionalCharts.kt' },
      { label: '국가 차트 · 순서·중복·빈 응답 테스트', url: voryve + 'shared/src/jvmTest/kotlin/com/music/laya/data/RegionalChartsTest.kt' },
      { label: '파일 검사 · 바이트 수와 형식 판정', url: voryve + kotlinData + 'sources/AudioFileValidation.kt' },
      { label: '파일 검사 · 중단 전송과 형식 불일치 테스트', url: voryve + 'shared/src/commonTest/kotlin/com/music/laya/data/sources/AudioFileValidationTest.kt' },
      { label: 'RC5 플랫폼별 검증 기록', url: voryve + 'docs/verification.md' },
    ],
    limit: '최신 공개 릴리스 RC5에서 최신 개발 브랜치까지의 추가 변경은 문서 커밋 한 건이다. 구현은 RC5 태그, 검증 이력은 당시 기록을 기준으로 읽었다. 앱 설치, 실기기 배터리 측정, 외부 계정 재연결은 이번에 재현하지 않았다.',
  },
  {
    slug: 'convenience-promotions',
    name: '편의점 행사 상품 수집기',
    kind: '웹 자동화',
    headline: '편의점 세 곳에서 다음 상품을 찾는 세 가지 방법',
    summary: '같은 1+1 상품이라도 CU에서는 더보기를, GS25와 이마트24에서는 페이지 이동을 따라가야 한다. Selenium으로 행사명·가격·상품 이미지를 읽은 작은 자동화다.',
    stack: ['Python', 'Selenium', 'Chrome'],
    accent: 'clay',
    flow: ['목록 펼치기', '상품 행 읽기', '행사 정보 출력'],
    sections: [
      { heading: 'CU에서는 목록을 먼저 펼친다', body: [
        'CU의 행사 목록은 더보기 버튼을 누를 때마다 같은 화면 아래쪽에 상품이 붙는 구조였다. 스크립트는 버튼을 찾아 누르고 잠시 기다리는 일을 반복한다. 반복이 끝난 시점에 목록 전체를 한 번 돌며 이미지 주소, 상품명, 가격, 행사 배지를 읽는다.',
        '상품을 읽는 시점이 마지막 한 번이라는 점이 중요하다. 매번 목록 전체를 다시 읽으면 이미 화면에 있던 상품까지 재차 담게 된다. 반대로 버튼을 못 찾는 경우와 일시적인 화면 오류가 같은 예외 경로로 끝나므로, 출력만 보고 모든 상품을 수집했다고 단정하기는 어렵다.',
      ] },
      { heading: 'GS25와 이마트24에서는 화면이 바뀔 때마다 읽는다', body: [
        'GS25 스크립트는 목록이 나타날 때까지 기다렸다가 행사 탭을 선택한다. 마지막 페이지로 가는 요소에서 페이지 수를 읽고, 현재 화면의 상품을 출력한 뒤 다음 페이지로 이동한다. CU와 달리 화면이 바뀌기 전에 현재 상품을 읽어야 한다.',
        '이마트24 스크립트는 현재 보이는 페이지 번호의 개수를 센다. 한 묶음을 돌면서 행사 표시와 가격을 출력하고, 번호가 열 개였다면 다음 묶음의 길이를 다시 확인한다. 세 사이트가 공유하는 것은 최종적으로 필요한 필드이고, 각 사이트가 목록의 끝을 알려 주는 방법은 코드에 따로 남아 있다.',
      ] },
      { heading: '수집 결과는 어디까지 남을까', body: [
        '세 스크립트는 결과를 콘솔에 출력한다. 매장별 재고, 가격 이력 저장, 상품 간 자동 매칭까지 제공하는 서비스로 확장되지는 않았다. 과거 결과 화면과 클릭 순서를 담은 README, 세 구현의 출력 필드를 함께 보면 당시의 작업 범위를 알 수 있다.',
      ] },
    ],
    sources: [
      { label: 'CU · 더보기와 목록 추출', url: archive + 'cu.py' },
      { label: 'GS25 · 마지막 페이지와 상품 필드', url: archive + 'gs25.py' },
      { label: '이마트24 · 페이지 번호 묶음', url: archive + 'emart.py' },
      { label: 'SimpleFuncs · 당시 결과 화면', url: simple + 'CrawlingConveienceStore/Readme.md' },
    ],
    limit: '두 저장소의 세 수집 스크립트가 같은 파일임을 확인했다. 현재 편의점 사이트에서 수집을 실행하거나 가격·재고를 새로 확인하지 않았다.',
  },
  {
    slug: 'category-hierarchy',
    name: '엑셀 카테고리 계층 변환',
    kind: '데이터 가공',
    headline: '소분류가 빈 행에도 부모는 있다',
    summary: '엑셀의 대·중·소분류 열을 트리로 묶는다. 빈 칸을 다루는 순서와 중복을 제거하는 범위에 따라 결과가 달라지는 예제다.',
    stack: ['Python', 'pandas', 'openpyxl', 'Oracle'],
    accent: 'blue',
    flow: ['분류 열 정리', '부모별로 그룹화', '계층·통계 출력'],
    sections: [
      { heading: '세 칸을 모두 채운 행만 고르면 빠지는 것', body: [
        '상품 분류표에는 대분류 이름만 적힌 행도 있고, 중분류까지 정한 채 소분류를 비운 행도 있다. 변환 함수는 파일을 pandas로 읽어 결측치를 빈 문자열로 통일하고 각 이름의 앞뒤 공백을 제거한다. 그런 다음 이름이 실제로 있는 깊이까지만 분류를 등록한다.',
        '예를 들어 대분류와 중분류만 있다면 두 노드는 남고, 그 아래 소분류 집합은 빈 상태가 된다. 이후 같은 경로에 소분류가 들어오면 이 집합에 추가된다. 모든 열에 값이 있는 행만 통과시키는 방식으로는 표현할 수 없는 중간 상태다.',
      ] },
      { heading: '중복의 기준은 부모다', body: [
        '가장 바깥의 사전은 대분류, 그 안의 사전은 중분류를 키로 쓴다. 마지막 소분류는 집합에 넣기 때문에 같은 부모 밑에 같은 이름이 반복되면 한 개로 남고, 서로 다른 부모 아래의 같은 이름은 각각 보존된다. 통계 함수도 이 구조를 따라 각 깊이의 개수를 계산한다.',
        '출력 함수는 각 깊이를 순회한 번호로 부모와 자식을 표시한다. 집합의 순회 순서나 입력 행 순서가 달라질 수 있어, 화면에서 읽기에 편한 번호와 장기간 DB에서 유지할 식별자를 같은 것으로 다루기는 어렵다.',
      ] },
      { heading: 'Oracle에 실제로 쓰는 행을 찾아보면', body: [
        '프로젝트 문서에는 분류를 DB에 넣는 목표가 적혀 있다. 공개 실행 경로에서 확인되는 쓰기 작업은 테스트 카테고리 한 행의 INSERT와 커밋이다. 이어서 테이블을 조회한다. 계층 전체를 한 번에 저장하는 반복 삽입은 코드에서 확인되지 않는다.',
      ] },
    ],
    sources: [
      { label: 'SimpleFuncs · 계층 생성과 출력 함수', url: simple + 'category/category.py#L1-L42' },
      { label: 'SimpleFuncs · 계층 처리 화면', url: simple + 'category/README.md' },
      { label: 'dev-archive · 아카이브에 남긴 처리 목적', url: archive + 'README.md' },
    ],
    limit: '공개 소스에서 분류 생성과 DB 예제의 범위를 대조했다. 실제 Oracle 연결이나 전체 분류의 일괄 적재는 검증하지 않았다.',
  },
  {
    slug: 'jewelry-game',
    name: 'oneGame · 보석 맞추기',
    kind: '인터랙티브 웹 게임',
    headline: '손을 뗀 자리에서 정답을 판정하는 보석 게임',
    summary: '손가락으로 보석을 옮겨 빈칸을 채운다. 터치 좌표, 정답 판정, 영상 전환, 바깥 화면에 보내는 표정 신호를 JavaScript로 연결했다.',
    stack: ['JavaScript', 'Touch Events', 'HTML video', 'iframe'],
    accent: 'rose',
    flow: ['보석 드래그', '위치·색 대조', '영상·표정 전환'],
    sections: [
      { heading: '보석의 모서리를 잡아도 제자리에서 움직이게', body: [
        '처음 닿은 손가락과 보석 왼쪽 위 모서리 사이의 거리를 저장한다. 손가락을 움직일 때 이 거리를 빼서 보석의 위치를 계산한다. 보석의 중심으로 좌표를 다시 맞추지 않으므로 가장자리를 잡아도 처음 잡은 자리가 유지된다.',
        '정답 판정은 손을 뗄 때 일어난다. 화면에서 보석과 목표 칸의 사각형이 겹치는지 확인한 뒤, 겹친 칸과 보석의 색상 클래스가 같은지 비교한다. 첫 단계에서 맞힌 칸은 정답 처리된 클래스로 바뀌고 보석과 함께 사라진다. 같은 칸을 다시 채워 점수를 올리는 것을 막는 방식이다.',
      ] },
      { heading: '영상 끝이 다음 단계의 시작 신호다', body: [
        '문제 화면에는 정답 예시, 옮길 보석, 제한 시간이 함께 있다. 타이머는 1초씩 줄고 0에 도달하면 종료 처리를 부른다. 첫 두 단계는 각각 여덟 번, 마지막 단계는 다섯 번의 정답을 채우면 해당 단계를 끝내는 코드로 이어진다.',
        '단계 사이에는 영상을 배치했다. 첫 단계의 완료 영상이 끝나면 두 번째 단계의 시작 영상을 재생하고, 다음 영상의 종료 이벤트에서 문제 화면을 연다. 재생 시간 전체를 숫자로 미리 맞춰 놓지 않아도 영상의 실제 끝을 기준으로 다음 장면을 고를 수 있다.',
      ] },
      { heading: '게임 밖에는 짧은 메시지를 보낸다', body: [
        '바깥 페이지의 시작 버튼은 iframe에 게임을 연다. 안쪽 게임은 시작·종료와 표정 정보를 부모 프레임에 전달한다. 부모 페이지에는 기쁨, 슬픔 같은 값에 대응하는 CSS 클래스를 고르고 종료 신호 뒤 iframe을 비우는 처리까지 있다. 게임 규칙은 안쪽 문서가 맡고 호스트의 표시 방법은 바깥에서 정한다.',
      ] },
    ],
    sources: [
      { label: 'oneGame · 당시 시연 이미지', url: simple + 'oneGame/readme.md' },
      { label: '터치 종료와 세 단계의 정답 수', url: simple + 'oneGame/script.js#L905-L1057' },
      { label: '영상 종료와 다음 장면', url: simple + 'oneGame/script.js#L1063-L1135' },
      { label: '게임을 띄우고 신호를 받는 부모 화면', url: simple + 'oneGame/index.html' },
    ],
    limit: '공개된 웹 게임과 부모 프레임 예시를 읽었다. 연결 대상 장비에서의 표정 출력이나 터치 플레이를 이번에 다시 실행하지 않았다.',
  },
];
