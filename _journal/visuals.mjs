// Media captions describe the photographed build separately from the code used in an article.
const pictures = {
  note: ['note-workspace', 1250, 860, 'Obsidian에서 Note Pilot 0.1.8이 예시 회의 노트의 파일 생성 제안을 검토 창에 표시한 화면'],
  modal: ['note-review', 560, 336, '생성할 파일 경로와 저장 위치, 취소와 적용 버튼이 표시된 실제 검토 창'],
  dairy: ['pre-dairy', 749, 612, 'Pre Dairy의 간편 견적 문의 폼에 소속과 학교명, 주소 검색, 성함 입력란이 보인다'],
  gidne: ['gidne-market', 1274, 717, 'Gidne 대시보드에 시장 심리 지표, 가격 차트, 강세 종목 목록이 나란히 놓여 있다'],
  voryve: ['voryve-rc4', 1280, 1344, 'Voryve의 RC4 문서에 수록된 음악 재생과 영상 모드 모바일 화면 비교'],
  shop: ['convenience-output', 1043, 365, '행사 상품명, 가격과 이미지 주소가 한 줄씩 기록된 콘솔 출력'],
  category: ['category-tree', 402, 611, '대분류, 중분류와 소분류를 부모 아래에 들여써 표시한 터미널 출력'],
  game: ['jewelry-game', 676, 1022, '제한 시간 43초, 목걸이의 빈 칸과 아래쪽 보석 선택 영역이 보이는 실제 게임 화면'],
  tutti: ['tutti-poster', 780, 990, 'Discord 스레드에 승인 결과와 다음 역할의 기획안이 이어지는 장면'],
};

const visuals = {
  'note-pilot': {
    main: ['note','실제 플러그인 화면','Note Pilot 0.1.8','예시 회의 노트로 파일 생성 제안을 열었다. 오른쪽에는 작업 패널이, 가운데에는 적용 전 검토 창이 보인다.'],
    detail: ['modal','파일 작업 검토 창','Note Pilot 0.1.8','경로와 내용을 확인한 뒤 사용자가 적용을 눌러야 파일이 생긴다. 예시 제안은 로컬에서 입력했다.'],
  },
  orchestra: {
    main: ['tutti','Discord 시연 · 12초','2026.05.03 시연 기록','역할별 검토가 끝나면 인계 메시지에 산출물과 GitHub PR이 붙는다. 원본 영상에서 해당 스레드만 발췌했다. 촬영 빌드의 커밋은 미상이다.'],
    graph: ['fork','위험도가 사람의 개입 시점을 정한다','공개 엔진 · c0de4a7',
      ['위험도 판정','디자이너와 기술 검토자의 의견'],['낮음 · 중간','즉시 진행 · 15초 대기'],['높음 · 해석 실패','승인 또는 수정 의견 대기']],
  },
  gidne: {
    main: ['gidne','서비스 화면','보관된 대시보드 캡처','상단은 시장 전체의 분위기를, 아래는 종목별 움직임을 보여준다. 이 화면의 배포 커밋은 확인되지 않았다.'],
    graph: ['chain','수집 주기와 화면 조회를 분리한다','공개 구현 · 6e45545',
      ['외부 시세','수집 작업'],['Redis','집계 결과 저장'],['대시보드','위젯별 API 조회']],
  },
  'pre-dairy': {
    main: ['dairy','견적 신청 화면','공개 템플릿 · e4bb676','팀의 Jinja 템플릿과 CSS로 빈 폼을 렌더링한 화면이다. 견적 신청과 Salesforce 접수는 실행하지 않았다.'],
    graph: ['fork','가까운 세 후보를 고른 다음 소유자를 거른다','LeadDistanceSharingTrigger',
      ['동일 업종의 후보','리드 위치에서 가까운 3건'],['현재 소유자','제외 · 다음 순위 보충 없음'],['남은 담당자','편집 권한으로 리드 공유']],
  },
  voryve: {
    graph: ['chain','영상으로 건너갈 때 음악이 멈추는 순서','1.0.0 RC5 · iOS',
      ['음악 일시정지','음악 엔진'],['영상 모드 열기','필요할 때 세션 생성'],['음악 화면 복귀','영상 세션 정지 · 숨김']],
    detail: ['voryve','이전 버전의 실제 화면','Android · RC4','RC5 문서에 실린 RC4 비교판이다. 세 화면에서 재생 정보와 동영상 조작부의 위치를 살펴볼 수 있다.'],
  },
  'crypto-cs-ai': {
    graph: ['fork','상담 이관 여부에서 갈라지는 n8n 워크플로','내보낸 그래프 · e4bb676',
      ['상담 결과 해석','FAQ 검색 · 거래 상태 조회'],['사람에게 이관','케이스 기록 · Slack 알림'],['일반 응답','후속 노드 연결 없음']],
  },
  'qwen-tts-api': {
    graph: ['fork','같은 보이스 ID로 두 번째 요청을 보내면','FastAPI · VoiceManager',
      ['보이스 ID 조회','프로세스의 프롬프트 캐시'],['캐시 적중','기존 프롬프트 재사용'],['캐시 미스','프롬프트 준비 후 캐시']],
  },
  'sell-buy': {
    graph: ['fork','배송사의 마지막 이벤트가 바꾸는 상태','OrderServiceImpl',
      ['배송 이력의 끝','마지막 이벤트의 상태 문구'],['배송 진행','운송 상태 비교·갱신'],['배달 완료','주문도 거래 완료로 갱신']],
  },
  coinbot: {
    graph: ['fork','어떤 분봉이 알림 후보에 남는가','모의 테스트의 기대 동작',
      ['두 분봉 비교','마켓별 가격 변화율'],['변화율 조건 충족','해당 마켓을 결과에 포함'],['동일 가격 · 빈 응답','알림 후보에서 제외']],
  },
  'cloud-log-lab': {
    graph: ['chain','로그 한 건을 출력하고 수집 접수를 센다','Python 로그 생성기',
      ['합성 이벤트 생성','배치당 100건'],['표준 출력','JSON 한 줄씩 기록'],['Datadog 전송','HTTP 202와 그 외 응답 집계']],
  },
  'gstack-antigravity': {
    graph: ['fork','설치기가 다루는 두 종류의 문서','PowerShell 설치 스크립트',
      ['설치 경로 확인','Antigravity 작업 환경'],['워크플로 문서','명령별 Markdown 복사'],['공통 규칙 · 선택','기존 파일 백업 후 교체']],
  },
  'convenience-promotions': {
    main: ['shop','실행 결과','SimpleFuncs · README 원본','행사 상품을 읽어 콘솔에 출력한 당시 기록이다. 정리본의 수집 스크립트 세 개는 원본과 내용이 같다.'],
    graph: ['merge','목록을 읽는 시점은 편의점마다 다르다','공개 수집 스크립트',
      ['CU · 더보기','목록을 펼친 뒤 읽기'],['GS25 · 이마트24','화면을 넘기기 전에 읽기'],['상품별 결과','행사명과 가격 출력']],
  },
  'category-hierarchy': {
    graph: ['chain','대분류부터 남겨야 빈 소분류를 잃지 않는다','pandas · 계층 처리',
      ['대분류','상위 분류를 먼저 확보'],['중분류','같은 부모 안에서 중복 제거'],['소분류','값이 있는 자식만 추가']],
    detail: ['category','이전 구현의 실행 결과','SimpleFuncs · README 원본','당시 계층 출력 화면이다. 정리본에서 확인되는 Oracle 쓰기는 테스트 행 한 건이다.'],
  },
  'jewelry-game': {
    main: ['game','플레이 화면','oneGame · 1d1dea0','목걸이의 빈 칸에 알맞은 색의 보석을 옮기는 장면. 공개 README에 첨부된 플레이 화면이다.'],
    graph: ['chain','정답을 채우면 영상이 다음 장면을 연다','oneGame · 단계 전환',
      ['터치 종료','보석 위치와 정답 색 비교'],['단계 목표 달성','완료 영상 재생'],['다음 단계','영상 종료 이벤트로 전환']],
  },
  'c-practice': { chart:true },
};

function photo([key,label,version,caption],e,detail) {
  const [name,width,height,alt]=pictures[key];
  const root='../../assets/projects/';
  const src=root+name+'.webp';
  const video=key==='tutti';
  return `<figure class="evidence-plate${detail?' evidence-detail':''}"><figcaption class="plate-heading"><span>${e(label)}</span><small>${e(version)}</small></figcaption>
    <div class="plate-mat${height>width?' portrait':''}">${video
      ? `<video controls playsinline preload="none" poster="${src}" width="${width}" height="${height}" aria-label="${e(alt)}"><source src="${root}tutti-handoff.mp4" type="video/mp4"><track kind="captions" srclang="ko" label="장면 설명" src="${root}tutti-handoff.ko.vtt"></video>`
      : `<a class="zoom-image" href="${src}" aria-label="${e(label)} 확대"><img src="${src}" width="${width}" height="${height}" alt="${e(alt)}" ${detail?'loading="lazy"':'fetchpriority="high"'}><span class="zoom-glyph" aria-hidden="true">⤢</span></a>`}</div>
    <p class="plate-caption">${e(caption)}</p></figure>`;
}

const wires = {
  fork: ['M50 25 V45 Q50 50 46 50 H29 Q25 50 25 55 V75','M50 25 V45 Q50 50 54 50 H71 Q75 50 75 55 V75'],
  merge: ['M25 25 V45 Q25 50 29 50 H46 Q50 50 50 55 V75','M75 25 V45 Q75 50 71 50 H54 Q50 50 50 55 V75'],
  chain: ['M25 16 V29 Q25 33 29 33 H46 Q50 33 50 37 V50','M50 50 V62 Q50 66 54 66 H71 Q75 66 75 70 V83'],
};
function graph([shape,title,version,...nodes],e) {
  return `<figure class="evidence-plate diagram-plate"><figcaption class="plate-heading"><span>구현 흐름</span><small>${e(version)}</small></figcaption><div class="diagram-field">
    <strong class="diagram-title">${e(title)}</strong><div class="node-map map-${shape}">
    <svg class="diagram-wire" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${wires[shape].map(d=>`<path d="${d}" pathLength="1"/>`).join('')}</svg>
    <ol>${nodes.map(([name,desc])=>`<li><b>${e(name)}</b><small>${e(desc)}</small></li>`).join('')}</ol></div></div></figure>`;
}
function chart() {
  const scores=Array.from({length:10},(_,i)=>i*10);
  return `<figure class="evidence-plate diagram-plate"><figcaption class="plate-heading"><span>코드 예제 시각화</span><small>cal_score.c · 79e6eb3</small></figcaption><div class="diagram-field">
    <strong class="diagram-title">배열을 왼쪽부터 읽어 최댓값 90을 찾는다</strong>
    <ol class="score-chart" aria-label="예제 점수 10개">${scores.map(n=>`<li><b>${n}</b><i aria-hidden="true" style="--value:${n}%"></i></li>`).join('')}</ol></div><p class="plate-caption">세로 막대는 소스에 지정된 점수다. 첫 값 0에서 출발해 더 큰 값을 만날 때마다 최댓값 후보를 바꾼다.</p></figure>`;
}
export function caseFigures(slug,e) {
  const v=visuals[slug];
  if(!v) throw Error('시각 자료 누락: '+slug);
  const diagram=v.graph?graph(v.graph,e):'';
  const main=v.main?photo(v.main,e,false):v.chart?chart():diagram;
  const detail=v.detail?photo(v.detail,e,true):v.main?diagram:'';
  return {main,detail};
}
