# dev-archive 프로젝트 근거표

2026년 12월 6일 공개 Git 트리와 하위 경로 변경 이력을 확인했다. 기본 브랜치의 [검토 리비전](https://github.com/lowshot31/dev-archive/tree/e4bb6764d8ce485aa0cdd5d4f7e246df00561798)은 `e4bb6764d8ce485aa0cdd5d4f7e246df00561798`이며 재귀 트리 응답은 잘리지 않았다. 아래 상대 경로는 이 리비전 기준이다. 각 글의 원문 링크는 같은 커밋에 고정했다. 공개 저장소 단위의 소유권만으로 개인의 단독 기여를 추정하지 않았다.

| 트리 경로 | 문서에서 확인한 목표 | 코드에서 확인한 선택 | 확인 수준과 반영 위치 |
| --- | --- | --- | --- |
| `Pre_Dev/`, `Pre_home/` | `Pre_Dev/.salesforce/Project_Overview.md` 및 `Pre_home/README.md`의 팀 CRM·고객 접점 | `Pre_home/app.py`의 경로와 견적/지원 템플릿의 서로 다른 Salesforce 폼 제출, `force-app/main/default/triggers/LeadDistanceSharingTrigger.trigger`의 업종·거리·소유자 검사 순서, `classes/AccountAssignmentService.cls`의 가동 대리점 한 곳 배정 | 팀 결과, 개인 역할은 ERD·리드 공유·배송 대리점 지정. 두 디렉터리는 같은 제품의 다른 접점이다. CRM·웹을 한 편으로 묶은 `pre-dairy`. 실제 조직 실행은 미확인 |
| `crypto-cs-ai/` | `docs/아키텍처-데이터-흐름.md`, `docs/테스트-케이스-매트릭스.md`의 문의 처리와 기대 사례 | `FAQ Ingestion.json` 및 `crypto-cs-agent.json`의 노드와 연결, `scripts/init_cases_db.sql`의 상태·식별자 저장. 일반 응답 분기의 후속 연결이 비어 있고 일부 Slack 분기는 존재하지 않는 노드를 참조 | 실제 고객 응대나 32개 테스트의 실행 통과로 표현하지 않았다. `crypto-cs-ai` |
| `Global_in/Sell_Buy/` | 하위 README의 거래·주문 애플리케이션 | `OrderController.java`의 배송정보 입력과 `OrderServiceImpl.java`의 운송 이벤트 선택·저장. 주기 선언은 3,600,000ms | 주문 흐름의 일부를 정적 검토했다. 실행환경과 개별 작성자 지분은 미확인. `sell-buy` |
| `Global_in/project_crawling/` | 하위 README에서 카테고리 시트 처리 의도 확인 | `category.py`의 계층 생성 함수와 별개로 DB 쓰기는 예제 레코드 한 건. `gs25.py`의 화면 항목 읽기와 페이지 순회. `productCrawling.py`는 브라우저 드라이버 초기화 | SimpleFuncs와 중복 비교. GS25, CU, 이마트 코드와 두 분류 시트는 각각 같은 Git blob. 아카이브에서 세 수집기 마지막 변경은 [2025년 12월 25일 커밋](https://github.com/lowshot31/dev-archive/commit/29acce18059cff1d25c588cce0a36497870c9e95). 카테고리 코드의 버전 차이는 별도 검토 대상. 중복 글을 생성하지 않음 |
| `coinbot/` | README의 마켓 조회·구독 알림 | `test_coinbot.py`의 조회 목록 분할, 통화별 분류, 모의 분봉 응답과 단언. `main.py`에 해결되지 않은 병합 표시가 남아 있음 | Python 표준 라이브러리 `ast.parse`로 진입점 구문 확인. 병합 표시에서 SyntaxError. 라이브 호출·테스트 통과 주장을 제외한 `coinbot` |
| `multicloud-devsecops/` | README와 `docs/NEXT_STEPS_DATADOG.md`의 수집 대안 | `src/log_generator/log_generator.py`의 합성 이벤트 생성, JSON 출력·HTTP 202 집계. `terraform/gcp/main.tf`의 스케줄러·토픽·푸시 구독·Job. `cloudbuild.yaml`의 이미지 빌드·푸시 | 직접 전송 경로는 코드에 있다. 성공 수치는 실제 배포 측정치가 아니다. AWS 등 다른 클라우드에서의 실행은 주장하지 않았다. `cloud-log-lab` |
| `gstack-antigravity/` | README의 원본 gstack 및 이식한 7개 명령 대응표 | `workflows/retro.md`의 서로 다른 셸용 데이터 수집과 회고, `install.ps1`의 문서 복사 및 선택적 공통 규칙 백업 | 원본 기여와 구분해 이식 자료로 등록. 설치 스크립트는 실행하지 않았다. `gstack-antigravity` |
| `gidne/` | 제품 정의·데이터 명세와 정적 화면 | 아카이브의 `index.html` 변경은 2026년 4월 15일(KST). 단독 [Gidne 리비전](https://github.com/lowshot31/gidne/tree/6e4554545de6227b43bdc7a90878591cacc6efe4)은 4월 29일(UTC)이며 앱 소스·설계·회고를 함께 보존 | 개발 경과 자료. 독립 구현을 검토한 Gidne 글에 통합 |
| `qwen-tts-integration/` | 로컬 합성·API·WSL 이전·워크플로 통합 자료 | 이 폴더의 파일은 Markdown이다. `README_API.md` 최신 경로 변경은 2월 25일, 전체 폴더의 최종 변경은 3월 31일의 학습 안내서 갱신이다. 단독 포크는 실제 API 코드 변경을 포함한다 | 날짜만으로 구현본을 선택하지 않고 API 글에 문서 자료로 합산 |
| `.sfdx/`, `.vscode/` | 도구 지원 디렉터리 | SDK 및 편집기 메타데이터 | 개별 개발 프로젝트로 집계하지 않음 |
| `README.md`, `project_.md`, `RESUME_DRAFT.md` | 프로젝트 색인·부가 설명 | 추가 독립 앱의 실행 루트가 없음 | 참고 문서. 초안의 성과 서술을 실행 근거로 사용하지 않음 |

이 검토에서는 공개 설계·소스·모의 테스트의 내용과 구문만 확인했다. 거래소, 고객센터, Salesforce, Datadog 등의 서비스를 호출하거나 당시 운영 환경을 복원하지 않았다.
