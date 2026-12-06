# 프로젝트 화면과 글의 편집 근거

2026년 12월 6일에 공개 소스와 시연 자료를 대조했다. 각 프로젝트의 사용자와 사용 장면은 글 첫 절에, 구현 범위와 버전별 원문은 글 하단에 있다. 설명을 위해 만든 입력은 예시라고 밝혔다.

| 글 | 화면 또는 그림의 근거 |
| --- | --- |
| Note Pilot | 공개 0.1.8의 manifest, main.js, styles.css를 예시 볼트에 넣고 Obsidian에서 촬영했다. 준비한 파일 생성 제안으로 검토 창을 열었다. 외부 모델 호출 및 파일 적용 전 화면이다. [공식 목록](https://community.obsidian.md/plugins/note-pilot) |
| Orchestra / Tutti | 2026년 5월 3일 Discord 시연의 00:48~01:00 구간에서 스레드 영역을 발췌했다. 촬영 커밋 미상. 위험도 그림은 공개 엔진 c0de4a7의 Discord 분기다. |
| Gidne | 보관된 서비스 화면을 사용했다. 캡처의 배포 커밋은 미상이며 수집 구조는 6e45545 기준이다. |
| Pre Dairy | e4bb676의 Pre_home/templates/contact.html, base.html, static/css/index.css를 Jinja로 렌더링했다. 외부 폼 제출 없이 빈 입력 영역만 촬영했다. 권한 분기는 같은 리비전의 Apex를 따른다. |
| Voryve | 공개 RC5 iOS 모드 전환 구현을 흐름도로 그렸다. RC5 태그에 수록된 비교 이미지는 Android RC4로 표기했다. |
| Crypto CS AI | 공개 n8n 그래프에서 상담 결과 이후 이관 경로 및 일반 응답의 비어 있는 출력을 확인했다. |
| Qwen3-TTS API | 포크의 VoiceManager에서 보이스 ID별 프롬프트 조회와 재사용 분기를 도식화했다. |
| Sell & Buy | OrderServiceImpl의 배송 이력 마지막 항목과 거래 완료 갱신 분기를 표시했다. |
| MultiCloud DevSecOps | Python 생성기의 합성 이벤트, JSON 출력, HTTP 202 집계 순서를 도식화했다. |
| gstack for Antigravity | PowerShell 설치기의 워크플로 복사와 선택적 공통 규칙 백업 경로를 표시했다. |
| 편의점 행사 상품 수집기 | [SimpleFuncs README의 출력 캡처](https://github.com/lowshot31/SimpleFuncs/blob/1d1dea0185574198d0ee2514c651f3909375c353/CrawlingConveienceStore/Readme.md)를 사용했다. 최신 정리본의 세 스크립트와 원본이 일치한다. |
| 엑셀 카테고리 계층 변환 | [이전 SimpleFuncs 구현의 출력](https://github.com/lowshot31/SimpleFuncs/blob/1d1dea0185574198d0ee2514c651f3909375c353/category/README.md)을 계층 예시로 썼다. 정리본의 테스트 행 쓰기는 본문에서 따로 설명했다. |
| 보석 게임 | [공개 oneGame README](https://github.com/lowshot31/SimpleFuncs/blob/1d1dea0185574198d0ee2514c651f3909375c353/oneGame/readme.md)에 첨부된 실제 플레이 화면이다. |

## 적용한 디자인

| 참고한 사례 | 적용한 위치와 방식 |
| --- | --- |
| [Linear의 2026년 제품 UI 개편](https://linear.app/now/behind-the-latest-design-refresh) | 대표 프로젝트에는 앱 화면을 먼저 배치했다. 미디어 패널 머리에는 자료 종류와 버전을, 아래에는 화면에서 보아야 할 한 장면을 적었다. |
| [Bubble의 2026년 웹 디자인 리뷰](https://bubble.io/blog/web-design-trends/) | 흐름도가 화면에 들어올 때 연결선을 한 차례 그리고, 긴 글에서는 현재 절과 읽기 진행도를 표시한다. 기본 스크롤을 유지하며 모션 감소 환경에서는 그림이 즉시 보인다. |
| [Envato의 2027년 그래픽 디자인 전망](https://elements.envato.com/learn/graphic-design-trends) | 촉각적 표면에 대한 전망을 참고해 밝고 어두운 테마에 각각 옅은 도트 바탕, 액자 테두리, 버튼의 누름 반응을 적용했다. |

## 홈페이지에서 읽는 기술 해설

| 조사한 화면 | 블로그에 적용한 방식 |
| --- | --- |
| [n8n 제품 홈페이지](https://n8n.io/) | 하나의 작업을 여러 관점에서 탐색하는 제품 소개 방식을 참고했다. 홈에서 프로젝트를 선택하면 같은 자리에서 설계도와 기술 비교, 서로 다른 입력의 결과를 읽는다. 작은 화면에서는 선택 목록을 접어 본문을 먼저 보여준다. |
| [React의 State as a Snapshot](https://react.dev/learn/state-as-a-snapshot) | 예시의 입력을 고정하고 한 가지 조건을 바꿔 결과를 읽는 구성을 프로젝트 13편에 적용했다. 예시 안에 입력·처리·결과를 모두 적었다. |
| [Red Blob Games의 경로 탐색 해설](https://www.redblobgames.com/pathfinding/a-star/introduction.html) | Voryve의 추천 후보 7개를 지면에 고정하고 마지막 곡의 가수만 바꿔 순번과 제외 이유를 비교하게 했다. 가수·곡명은 이 글의 예시이고 필터 규칙은 RC5 QueueBuilder에서 확인했다. |
| [web.dev의 화면 전환 설계](https://web.dev/articles/designing-view-transitions) | 조작 대상은 그대로 두고 교체되는 본문과 데이터 경로에만 짧은 동작을 주는 원리를 적용했다. 홈은 Web Animations API, 설계도 경로는 SVG 획, 추천 큐는 CSS로 구현했다. 모션 감소 환경에서는 정적인 결과로 전환한다. |
