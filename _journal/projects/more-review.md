# QuietScroll과 SimpleFuncs 조사 기록

2026년 12월 6일 공개 GitHub의 기본 브랜치 트리와 릴리스 목록을 조회했다. 버전이 나뉘는 제품은 마지막 공개판의 태그와 배포 채널을 따로 확인했다.

## 저장소별 판정

| 공개 저장소 | 확인한 근거 | 글에 반영한 범위 |
| --- | --- | --- |
| [quietscroll-music · RC5](https://github.com/lowshot31/quietscroll-music/tree/6ae163b82847a9355f09905c54759946b2d3c81c) | 기본 브랜치 `8671989`의 README는 RC1을 안내한다. 공개 릴리스 목록에는 2026년 12월 1일 게시한 RC5가 있고, 태그 `v1.0.0-rc.5`가 `6ae163b8`을 가리킨다. 공개 비교에서 Laya 기준 `430f9d8`에서 RC5까지 39커밋 앞서 있다. | **Voryve** 한 편. Laya·BitChord의 원작, QuietScroll 기여자들의 통합 작업, RC5에 공개된 기능을 구분했다. |
| [quietscroll-downloads · 94195c4](https://github.com/lowshot31/quietscroll-downloads/tree/94195c40c2f613efd3b5d18d64dd4a72dbe9cdba) | README, FEATURES, iOS 설치 문서, 0.13.0·0.13.1 검증 기록과 공개 릴리스 목록을 확인했다. 예전 모바일판은 0.13.1, Windows판은 0.12.1이다. README도 새 통합판을 소스 저장소로 안내한다. | 별도 앱으로 집계하지 않고 Voryve 글에서 구버전 다운로드 자료의 위치를 설명했다. |
| [SimpleFuncs · 1d1dea0](https://github.com/lowshot31/SimpleFuncs/tree/1d1dea0185574198d0ee2514c651f3909375c353) | 루트 README, 하위 문서, Python 스크립트, 게임의 실제 HTML 진입점과 JavaScript 처리 경로를 대조했다. Chrome 드라이버는 배포 의존성이다. | **편의점 행사 상품 수집기**, **엑셀 카테고리 계층 변환**, **oneGame** 세 작업의 입력과 결과가 각각 달라 개별 글로 만들었다. |
| [crmrepo · 934345f](https://github.com/lowshot31/crmrepo/tree/934345f5d194f07c414ac95bfd1489b0406a9a55) | 테스트라고 적은 Readme와 한 줄을 출력하는 Java 진입점이 저장소 전체다. | 저장소 연결·기초 실습으로 기록했다. CRM 제품의 구현 근거가 없다. |
| [globalT · ca21651](https://github.com/lowshot31/globalT/tree/ca2165174c1af07c9856fdff73991ed6e3533777) | 공개 파일 6개를 읽었다. 상품 등록·구매·장바구니·상세의 목록과 짧은 상품·캐릭터 메모가 있다. | 쇼핑몰 기능 구상 문서로 기록했다. 실행 가능한 상점이나 결제 구현을 확인할 소스는 없다. |
| [Portfolio · e71a78d](https://github.com/lowshot31/Portfolio/tree/e71a78db60858b1ea8724bd3d919148d982ede86) | 유일한 파일인 README의 내용은 저장소 제목 한 줄이다. | 역할과 구현을 설명할 공개 자료가 없어 프로젝트 글 집계에서 제외했다. |

## 브랜치와 작성 기록

- globalT의 세 기능 브랜치는 각각 master보다 1개, 2개, 4개 커밋 뒤에 있고 앞선 커밋은 없다. 각 브랜치의 전체 트리에도 Markdown과 텍스트 파일만 있다. [댓글 브랜치](https://github.com/lowshot31/globalT/compare/ca2165174c1af07c9856fdff73991ed6e3533777...2e7e4dc34f08d9bc4c22514ae1080780ffb1418d) · [장바구니 브랜치](https://github.com/lowshot31/globalT/compare/ca2165174c1af07c9856fdff73991ed6e3533777...3c84bf388150867d124ef1dbf00b155fa78c81f0) · [상세 페이지 브랜치](https://github.com/lowshot31/globalT/compare/ca2165174c1af07c9856fdff73991ed6e3533777...1d4a83d52be25e3e3176d773408beb973f015699)
- 조사 시점에 crmrepo, Portfolio, SimpleFuncs의 공개 브랜치는 각각 main 하나였다. crmrepo의 Java 출력 예제와 globalT의 쇼핑몰 메모에는 Pre Dairy의 Salesforce 구현이나 같은 프로젝트임을 뒷받침하는 참조가 없다.
- oneGame의 게임 판정 스크립트와 게임 진입 HTML은 같은 커밋으로 올라왔다. GitHub가 연결한 작성자 계정은 lowshot31이며 이후 이미지가 담긴 설명 추가와 파일명 수정 등 해당 폴더 이력의 작성자 계정도 일치한다. 이 기록만으로 포함된 영상·그림 등의 개별 저작이나 실제 장비 연동까지 귀속하지 않았다. [게임 소스를 추가한 커밋](https://github.com/lowshot31/SimpleFuncs/commit/01e031100d91d36001a49116693244b1a1cbdecf)

## 코드에서 대조한 주장

| 글의 위치 | 확인한 결정 | 문서·소스 |
| --- | --- | --- |
| Voryve · 재생 전환 | 공개 포크에서 음악과 영상의 담당을 구분한다. iOS 진입 시 오디오를 먼저 멈추고 필요한 세션을 만든다. 화면 숨김과 세션 정리는 별도 함수다. | [상류와 포크의 작업 범위](https://github.com/lowshot31/quietscroll-music/blob/6ae163b82847a9355f09905c54759946b2d3c81c/UPSTREAM.md) · [Swift 구현](https://github.com/lowshot31/quietscroll-music/blob/6ae163b82847a9355f09905c54759946b2d3c81c/iosApp/iosApp/QuietVideo/QuietScrollVideoMode.swift) |
| Voryve · 홈 차트 | 국가별 순위는 곡 탐색의 입력이다. 한국 목록과 나머지 국가의 피드를 분리하고 원래 순서와 중복 처리 결과를 검사한다. | [RC5 기능 안내](https://github.com/lowshot31/quietscroll-music/blob/6ae163b82847a9355f09905c54759946b2d3c81c/docs/rc5-features.md) · [차트 로더](https://github.com/lowshot31/quietscroll-music/blob/6ae163b82847a9355f09905c54759946b2d3c81c/shared/src/commonMain/kotlin/com/music/laya/data/RegionalCharts.kt) · [파싱 테스트](https://github.com/lowshot31/quietscroll-music/blob/6ae163b82847a9355f09905c54759946b2d3c81c/shared/src/jvmTest/kotlin/com/music/laya/data/RegionalChartsTest.kt) |
| Voryve · 파일과 실행 범위 | 수신 길이와 헤더를 확인한다. RC5의 플랫폼별 실행·패키지 검증 범위는 당시 기록에 귀속했다. | [파일 판정 구현](https://github.com/lowshot31/quietscroll-music/blob/6ae163b82847a9355f09905c54759946b2d3c81c/shared/src/commonMain/kotlin/com/music/laya/data/sources/AudioFileValidation.kt) · [검사 사례](https://github.com/lowshot31/quietscroll-music/blob/6ae163b82847a9355f09905c54759946b2d3c81c/shared/src/commonTest/kotlin/com/music/laya/data/sources/AudioFileValidationTest.kt) · [RC5 기록](https://github.com/lowshot31/quietscroll-music/blob/6ae163b82847a9355f09905c54759946b2d3c81c/docs/verification.md) |
| 편의점 행사 상품 수집기 · 세 페이지 구조 | SimpleFuncs 최초 공개본의 CU·GS25·이마트24·공용 드라이버는 이후 dev-archive의 네 파일과 각각 같은 Git blob이다. 해당 폴더의 마지막 커밋은 2025년 12월 25일 `29acce1`이다. 후속 아카이브를 소스 링크로 썼다. | [CU](https://github.com/lowshot31/dev-archive/blob/e4bb6764d8ce485aa0cdd5d4f7e246df00561798/Global_in/project_crawling/cu.py) · [GS25](https://github.com/lowshot31/dev-archive/blob/e4bb6764d8ce485aa0cdd5d4f7e246df00561798/Global_in/project_crawling/gs25.py) · [이마트24](https://github.com/lowshot31/dev-archive/blob/e4bb6764d8ce485aa0cdd5d4f7e246df00561798/Global_in/project_crawling/emart.py) |
| 카테고리 계층 · 중복과 실제 저장 | 두 저장소의 입력·출력 엑셀과 defaultdict 예시는 파일 단위로 같다. category.py는 서로 다른 blob이다. 두 경로에서 확인한 계층 구성과 실제 단일 테스트 행 삽입을 설명하고 실행 범위를 표시했다. | [분류 변환 코드](https://github.com/lowshot31/SimpleFuncs/blob/1d1dea0185574198d0ee2514c651f3909375c353/category/category.py#L1-L42) · [후속 아카이브 문서](https://github.com/lowshot31/dev-archive/blob/e4bb6764d8ce485aa0cdd5d4f7e246df00561798/Global_in/project_crawling/README.md) |
| oneGame · 판정과 호스트 | 부모 페이지가 findJewerly.html을 iframe에 열고, 그 문서가 실제로 로드하는 파일은 script.js다. 색·사각형 겹침, 단계별 정답 수, 영상 종료 이벤트와 부모 신호를 대조했다. | [게임 문서](https://github.com/lowshot31/SimpleFuncs/blob/1d1dea0185574198d0ee2514c651f3909375c353/oneGame/findJewerly.html) · [판정과 단계 이동](https://github.com/lowshot31/SimpleFuncs/blob/1d1dea0185574198d0ee2514c651f3909375c353/oneGame/script.js#L905-L1135) · [호스트](https://github.com/lowshot31/SimpleFuncs/blob/1d1dea0185574198d0ee2514c651f3909375c353/oneGame/index.html) |

공개된 소스·문서의 정적 조사다. 앱 설치, 수집 사이트 접속, DB 쓰기 및 실제 장비 실행을 수행하지 않았다.
