const qwen = 'https://github.com/lowshot31/Qwen3-TTS/blob/8ae96a40c59a8a565092186691af354da4cc376a/';
const practice = 'https://github.com/lowshot31/lowshot31.github.io/blob/79e6eb30879302918cb190a92afb055719c5b0f3/';

export const otherProjects = [
  {
    slug: 'qwen-tts-api', name: 'Qwen3-TTS API', kind: '오픈소스 포크 확장',
    headline: '긴 텍스트를 한 문장씩 소리로 돌려주기',
    summary: 'Qwen 음성 모델을 외부 앱에서 쓸 수 있게 등록, 생성, 스트리밍 경로를 FastAPI로 연결한 작업이다.',
    stack: ['Python', 'FastAPI', 'PyTorch'], accent: 'lilac', flow: ['보이스 등록', '프롬프트 재사용', 'WAV 응답'],
    sections: [
      { heading: '봇이 모델을 직접 불러오지 않아도 되게', body: ['이 포크가 추가한 부분은 Qwen 팀이 공개한 음성 모델 바깥에 있다. 보이스를 등록하는 요청과 텍스트를 음성으로 바꾸는 요청을 나눴다. 호출하는 쪽은 한 번 받은 보이스 ID로 여러 문장을 보낼 수 있다. 라우트는 입력과 HTTP 응답을 맡고, 보이스 관리 객체와 합성 서비스가 각자 저장과 생성을 담당한다.'] },
      { heading: '다음 요청에서도 재사용할 수 있는 것', body: ['VoiceManager는 보이스의 메타데이터를 파일에 기록하고, 모델에 건네는 프롬프트는 보이스 ID를 키로 프로세스 메모리에 보관한다. 같은 ID가 다시 들어오면 기존 프롬프트를 돌려준다. 서버가 재시작하면 등록 목록은 디스크에서 읽을 수 있지만 메모리 캐시는 다시 채워야 한다. 삭제 경로는 해당 ID의 캐시 항목도 지운다.'] },
      { heading: '첫 응답과 마지막 문장 사이', body: ['스트리밍 경로는 텍스트를 정리해 문장 단위로 묶고 WAV 헤더를 먼저 보낸다. 이후 묶음별 모델 호출을 작업 스레드에 넘기고 결과를 오디오 바이트로 반환한다. 긴 글 전체가 완성되기를 기다리는 방식과 응답 경계가 다르다. 첫 소리가 들리기까지 걸리는 시간은 모델 로딩과 첫 묶음의 합성에도 영향을 받는다.', '공개 API 테스트에는 존재하지 않는 보이스 ID로 생성하거나 삭제할 때 404를 확인하는 사례가 있다. 등록 테스트는 200과 500을 모두 허용한다. 이 테스트 하나로 실제 모델 등록이 성공했다거나 음질이 검증됐다고 결론 내릴 수 없다.'] },
    ],
    sources: [['포크에서 추가한 API 안내','README_API.md'],['등록과 생성 라우트','api/routes.py'],['보이스 저장과 프롬프트 캐시','api/voice_manager.py'],['문장 분할과 스트리밍','api/tts_service.py'],['상태 코드 검증','api/tests/test_api.py']].map(([label,path])=>({label,url:qwen+path})),
    limit: '공개 포크 기본 브랜치의 API 구현을 확인했다. dev-archive의 연동 문서는 같은 작업의 참고 자료다. 이번 검토에서 모델을 실행하거나 음질·지연 시간을 측정하지 않았다.',
  },
  {
    slug: 'c-practice', name: 'C 기초 연습', kind: '학습 기록', headline: '배열의 최댓값과 자연수의 경계',
    summary: '이 블로그 저장소에 처음 남아 있던 C 파일에서 반복 범위와 산술 연산의 경계 처리를 읽었다.',
    stack: ['C'], accent: 'gold', flow: ['점수 배열', '순차 비교', '최댓값 반환'],
    sections: [
      {heading:'첫 점수를 기준으로 삼기',body:['cal_score.c의 예제는 점수 열 개를 0부터 90까지 채운다. get_max_score는 첫 원소를 후보로 잡고 두 번째 원소부터 현재 후보와 비교한다. 덕분에 예제에 있는 값 하나를 출발점으로 삼아 한 번의 순회로 답을 찾는다. 첫 원소에 바로 접근하므로 호출자는 배열에 값이 하나 이상 있다는 조건을 지켜야 한다.']},
      {heading:'연산이 범위를 넘는 순간',body:['Natnum.c에는 0, 다음 수, 동등 비교, 더하기와 빼기 함수가 있다. 빼기의 결과가 음수가 될 상황에는 0을 반환하고, 덧셈은 이 예제에서 정한 상한 10000을 넘으면 그 상한을 반환한다. 구조체에 연산을 가리킬 함수 포인터를 선언했지만 main에서 연결해 사용하는 예시는 남아 있지 않다.']},
    ],
    sources: [{label:'점수의 최댓값 찾기',url:practice+'cal_score.c'},{label:'자연수 연산 예제',url:practice+'Natnum.c'},{label:'첫 출력 예제',url:practice+'test.c'}],
    limit:'저장소가 블로그로 바뀌기 전의 세 소스 파일을 확인했다. 함께 남은 실행 파일은 사용하지 않았다.',
  }
];
