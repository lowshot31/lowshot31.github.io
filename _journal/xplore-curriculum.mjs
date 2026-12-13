import {readFileSync} from 'node:fs';
import {stages} from './xplore-plan.mjs';

const paths = [
  {
    id: 'ax-foundations',
    title: 'AX·LLM 서비스 만들기',
    description: '개발부터 처음 시작한다면 이 경로를 따라가세요. 앞 단계의 결과물을 다음 단계에서 확장합니다.',
    prerequisite: '개발 경험이 없어도 시작할 수 있습니다.',
    outcome: '검색, 응답 근거, 오류 처리와 평가 기록을 갖춘 문서 Q&A 또는 승인형 업무 자동화',
    stages: stages.map(stage => stage.id),
  },
  {
    id: 'rag-practice',
    title: '문서 검색과 RAG',
    description: '키워드 검색으로 기준선을 만들고 문서 수집, 검색, 답변, 평가를 차례로 연결합니다.',
    prerequisite: 'Python과 HTTP API의 입출력을 이해한 뒤',
    outcome: '검색 실패와 답변 실패를 구분해 평가할 수 있는 문서 Q&A',
    stages: ['retrieval', 'search-index', 'search-engine-index-and-ranking', 'rag', 'rag-document-pipeline', 'llm-evaluation-practice'],
  },
  {
    id: 'automation-practice',
    title: '업무 자동화와 에이전트',
    description: '워크플로 상태와 재시도를 먼저 설계한 뒤 도구 호출 권한, 사람 승인과 실행 평가를 붙입니다.',
    prerequisite: 'API를 호출하고 JSON 입출력을 다룰 수 있을 때',
    outcome: '승인, 실패 복구와 실행 기록을 확인할 수 있는 업무 자동화',
    stages: ['workflow', 'n8n-workflow-catalog', 'agents', 'mcp-architecture', 'langgraph-retrieval-workflow', 'operations'],
  },
  {
    id: 'systems-practice',
    title: '메모리에서 서버까지',
    description: '메모리와 객체 수명부터 스레드, TCP 스트림, 요청 프로토콜까지 연결합니다.',
    prerequisite: '작은 프로그램을 빌드하고 디버깅할 수 있을 때',
    outcome: '메시지 경계, 동시 요청, 연결 종료를 검증한 JSON-RPC 서버',
    stages: ['c-memory-pointers-and-data-layout', 'cpp-dynamic-memory-raii', 'os-scheduling-fundamentals', 'process-lifecycle', 'linux-threads-locks-producers', 'tcp-stream-reliability-control', 'json-rpc-cpp-architecture-and-testing'],
  },
  {
    id: 'algorithm-practice',
    title: '자료구조와 문제 풀이',
    description: '배열과 해시에서 출발해 트리, 그래프, 탐색, 동적 계획법과 탐욕법을 익힙니다.',
    prerequisite: '조건문과 반복문을 익힌 뒤 개발 기초와 병행',
    outcome: '문제마다 접근 이유, 반례, 시간 복잡도를 설명할 수 있는 풀이 노트',
    stages: ['data-structures-foundations', 'learning-algorithms-with-invariants', 'array-window-two-pointer-prefix', 'tree-traversal-transformations', 'graph-representation-and-traversal', 'recursion-lists-search-backtracking', 'dp-multistate-grid-and-basics', 'greedy-strategies-practice'],
  },
  {
    id: 'model-practice',
    title: '작은 언어 모델에서 GPU까지',
    description: '선형대수와 텐서에서 출발해 토큰화, 학습, 추론을 거친 뒤 커널을 읽습니다.',
    prerequisite: 'Python·선형대수 기초 이후. CUDA 실습은 호환 GPU 환경에서 진행',
    outcome: '같은 입력과 설정에서 지연과 메모리를 비교한 추론 실험 기록',
    stages: ['linear-algebra-and-frequency-intuition', 'branch-models-gpu', 'nanochat-data-tokenizer', 'nano-inference', 'cuda-programming', 'cutlass-gemm', 'tilelang-gemm-compilation-pipeline'],
  },
  {
    id: 'web-practice',
    title: '웹 채팅 인터페이스',
    description: '테마와 접근성을 정리하고 네트워크를 디버깅한 뒤 스트리밍 응답을 화면에 연결합니다.',
    prerequisite: '기본 HTML·CSS·JavaScript와 HTTP 요청을 다룬 뒤',
    outcome: '응답 대기·스트리밍·오류 상태를 확인할 수 있는 채팅 화면',
    stages: ['theme-tokens-and-motion', 'browser-network-debugging', 'chat-langchain-ui'],
  },
  {
    id: 'desktop-practice',
    title: 'Qt 데스크톱 앱',
    description: '빌드와 객체 구조를 익힌 뒤 화면을 배치하고 입력을 시그널과 슬롯에 연결합니다.',
    prerequisite: 'C++ 함수, 객체와 수명 관리를 익힌 뒤',
    outcome: '버튼, 입력 검증, 상태 표시가 연결된 작은 데스크톱 앱',
    stages: ['qt-toolchain-and-object-tree', 'qt-widgets-layouts-inputs', 'qt-events-signals-slots'],
  },
  {
    id: 'device-practice',
    title: 'ESP32 음성 인터페이스',
    description: '브라우저에서 오디오 버퍼와 입력 흐름을 이해한 뒤 장치 이벤트와 화면 상태를 다룹니다.',
    prerequisite: '비동기 이벤트의 개념을 익힌 뒤. 장비 없이도 흐름부터 학습할 수 있습니다.',
    outcome: '듣기·처리·실패 상태를 구분해 보여주는 장치 화면 또는 시뮬레이션',
    stages: ['browser-audio-pipeline', 'esp32-voice-event-pipeline', 'lvgl-ui-events-rendering'],
  },
];

export function buildCurriculum(entries) {
  const groups = JSON.parse(readFileSync(new URL('./xplore-curriculum-groups.json', import.meta.url), 'utf8'));
  const entryByStage = new Map(entries.map(entry => [entry.stage, entry]));
  const groupByStage = new Map();
  const ids = new Set();
  for (const section of [...groups, ...paths]) {
    const {id, title, description, stages: chapterStages} = section;
    if (!/^[a-z][a-z0-9-]*$/.test(id) || ids.has(id) || !title?.trim() || !description?.trim()) {
      throw new Error('Invalid or duplicate X-Plore curriculum section: ' + id);
    }
    ids.add(id);
    if (!chapterStages?.length || new Set(chapterStages).size !== chapterStages.length) {
      throw new Error('Empty or duplicate reading order in ' + id);
    }
    for (const stage of chapterStages) {
      if (!entryByStage.has(stage)) throw new Error('Unknown X-Plore chapter in ' + id + ': ' + stage);
    }
  }
  for (const group of groups) {
    for (const stage of group.stages) {
      if (groupByStage.has(stage)) throw new Error('Duplicate topic assignment: ' + stage);
      groupByStage.set(stage, group);
    }
  }
  const missing = entries.filter(entry => !groupByStage.has(entry.stage)).map(entry => entry.stage);
  if (missing.length) throw new Error('Add these X-Plore chapters to a topic: ' + missing.join(', '));
  return {groups, paths, entryByStage, groupByStage};
}
