# Orchestra / Tutti 기획 검토 근거표

2026년 12월 6일 공개 원격의 브랜치와 태그를 조회했다. 공개된 참조는 `main` 한 개였으며 구현 기준은 2026년 5월 3일의 `c0de4a74a6a71913b8feb3a4e71a124a10103b27`이다. 글과 데모는 이 리비전의 Discord 봇 실행 경로를 다룬다. [고정 리비전][tree]

## 살펴본 자료

`docs/design/`의 트리에서 Discord 하이브리드 설계·계획, 워크스페이스 설계·계획, 인수 문서, 에이전트 사용 지침을 확인했다. 별도의 `docs/decisions/` 경로는 없다. 실행 구조를 설명하는 인수 문서, Discord 초기 설계, 사용 가이드와 CEO 역할 규칙을 해당 리비전의 모델·워크플로·Discord 봇·프로토타입·GitHub 인계 코드, 두 테스트 모듈과 대조했다. [설계 문서 목록][design]

## 주장과 구현

| 확인한 주장 | 설계·문서 | 코드와 테스트 | 상태와 범위 | 반영 위치 |
| --- | --- | --- | --- | --- |
| 초안 → 기술 검토 → 디자이너 반론 → 제품 책임자 검토를 수행한다. 반론 전문은 제품 책임자의 입력에 포함된다. | [인수 문서][handoff], [제품 책임자 역할 규칙][ceo] | [검토 함수][review], [검토 객체][models] | 각 호출의 문맥을 조립하는 코드 확인. 인수 문서에 남은 과거의 역할 수 대신 실제 호출되는 역할을 추적했다. | 흐름 1·2, 작동 원리 |
| 낮은 위험은 즉시, 중간 위험은 15초 뒤, 높은 위험은 사람의 승인이나 수정 의견을 기다린다. 표식 누락은 HIGH다. | [사용 가이드][guide], [제품 책임자 역할 규칙][ceo] | [위험도 판독][parse], [시작 단계][bot-start], [기존 파서 테스트][tests] | 가이드는 LOW와 MEDIUM을 15초로 묶지만 코드에서 타이머는 MEDIUM 분기에만 있다. 시간은 실행 시간 측정값이 아니라 대기 함수에 전달한 값이다. | 흐름 3, 사례 1~4 |
| 수정 창을 열어도 MEDIUM 타이머는 취소되지 않는다. 먼저 최종화한 쪽이 대기 객체를 꺼낸다. | [Discord 사용 흐름][guide] | [버튼과 입력 창][modal], [타이머와 최종화 시작][timer] | 창 열기, 의견 제출, 대기 목록 제거 시점이 서로 다르다. 사례의 10초·16초는 차이를 보여 주는 가상 입력이다. | 사례 2, 개선안 1 |
| 운영자 의견은 디자이너와 명세 작성자 모두에게 전달된다. 원래 아이디어와 개입 문장이 JSON의 다른 필드에 남는다. | [인수 문서][handoff] | [최종화 입력과 파일 쓰기][finalize], [스키마 필드][schema], [기존 모의 테스트][tests] | 고정 필드인 기본 루프와 생성된 명세 본문을 분리했다. 자유 형식 명세가 실제 제공자에서 모든 의견을 지킨다는 보장은 확인하지 않았다. | 사례 1·3, 작동 원리 |
| 초안은 검토 도중 디스크에 작성하지만 승인 대기는 프로세스 메모리에만 보관한다. | [인수 문서][handoff] | [초안 쓰기][review], [대기 목록 생성][pending], [객체 꺼내기][timer], [HIGH 모의 봇 테스트][bot-test] | 봇 시작 시 대기 목록이 비어 있고 이를 복구하는 경로가 없다. 이전 검토 단계부터 이어가는 동작은 개선 제안이다. | 사례 4, 결정 1, 개선안 2 |
| 명세가 작성된 다음 프로토타입이 만들어지고 Discord 인계를 거쳐 조건부로 PR을 요청한다. | [Discord 인계 설계][hybrid], [사용 가이드의 개발팀 인계][guide] | [최종화와 PR 오류 처리][pr-gate], [프로토타입 파일 생성][prototype], [파일별 커밋과 PR 생성][pr] | 코드 구현을 확인했다. 일부 업로드 후 실패할 수 있다는 설명은 커밋 순서에 따른 해석이다. 계정 연결, 실제 게시·PR 생성, 병합은 이 검토에서 실행한 항목이 아니다. | 사례 1, 작동 원리, 결정 2 |

## 오프라인 재현

고정 리비전의 모듈을 Git 객체에서 읽어 Python 3.12에서 모의 어댑터로 실행했다. `tests/test_workflow.py`의 `TestParseRiskLevel` 테스트 메서드 6개와 `TestMockPipeline` 테스트 메서드 4개를 호출해 모두 통과했다. 모의 파일 쓰기는 각 실행의 임시 폴더에서 확인했다. 이 10개는 위험도 표식, 의견 전달, 결과 파일, 두 단계 실행에 대한 검사이며 전체 스위트의 통과율이나 실제 모델 응답 품질 수치는 아니다. [모의 테스트 원문][tests]

같은 리비전에서 봇의 시작·최종화 메서드와 수정 창의 열기·제출 메서드를 추출해 다섯 경로를 별도로 재생했다. Discord 입출력, 역할 응답, 파일 생성, 대기 함수는 대역으로 교체했다. 대기 함수의 인자가 15인지와 만료 전후 제출 순서를 제어하고, 최종화 호출 횟수와 전달된 의견을 관찰했다. 네트워크나 실시간 15초 경과를 측정한 검증과 구분한다. [봇 분기][bot-start] [수정 창][modal] [최종화][timer]

| 입력한 상태와 행동 | 타이머 예약 | 최종화 호출 | 전달된 의견 |
| --- | --- | --- | --- |
| LOW, 추가 조작 없음 | 없음 | 1회 | 빈 문자열 |
| MEDIUM, 타이머 만료 전 수정 제출 | 15초 | 1회 | 입력한 30초 조건 |
| MEDIUM, 먼저 창을 열고 자동 진행 후 제출 | 15초 | 1회 | 빈 문자열. 뒤늦은 제출은 진행 중인 기획이 없다는 안내로 종료 |
| HIGH, 사람이 수정 의견 제출 | 없음 | 제출하기 전 0회, 제출 뒤 1회 | 입력한 30초 조건 |
| HIGH, 새 프로세스와 같은 빈 대기 목록으로 승인 시도 | 없음 | 0회 | 진행 중인 기획이 없다는 안내 |

데모의 별자리 퍼즐, 30초 조건, 기획자 행동은 글을 위해 만든 입력이다. 공개 문서의 실제 고객 작업이나 운영 대화를 재현한 사례로 표현하지 않았다.

[tree]: https://github.com/lowshot31/Orchestra-Game-Spec/tree/c0de4a74a6a71913b8feb3a4e71a124a10103b27
[design]: https://github.com/lowshot31/Orchestra-Game-Spec/tree/c0de4a74a6a71913b8feb3a4e71a124a10103b27/docs/design
[handoff]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/docs/design/orchestra-handoff.md
[hybrid]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/docs/design/discord-hybrid-design.md
[guide]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/Tutti_Discord_Guide.md
[ceo]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/orchestra/rules/ceo.md
[models]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/orchestra/models.py#L74-L94
[review]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/orchestra/workflow.py#L67-L138
[parse]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/orchestra/workflow.py#L141-L153
[finalize]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/orchestra/workflow.py#L156-L263
[schema]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/orchestra/workflow.py#L316-L343
[modal]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/orchestra/discord_bot.py#L105-L143
[pending]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/orchestra/discord_bot.py#L147-L161
[bot-start]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/orchestra/discord_bot.py#L434-L496
[timer]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/orchestra/discord_bot.py#L476-L512
[pr-gate]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/orchestra/discord_bot.py#L513-L610
[prototype]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/orchestra/prototype.py#L15-L45
[pr]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/orchestra/github_pr.py#L214-L272
[tests]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/tests/test_workflow.py
[bot-test]: https://github.com/lowshot31/Orchestra-Game-Spec/blob/c0de4a74a6a71913b8feb3a4e71a124a10103b27/tests/test_orchestra_core.py#L730-L812
