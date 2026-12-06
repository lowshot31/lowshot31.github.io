# 대표 제품 세 편의 확인 범위

2026년 12월 6일 공개 기본 브랜치의 파일 목록과 문서 목차를 확인하고 기능별 원문을 코드·테스트와 대조했다. 글에 연결한 GitHub 링크는 확인한 커밋을 가리킨다. 실행하지 않은 경로의 동작은 소스에서 확인한 범위로 서술했다.

| 저장소 | 기준 리비전 | 검토 범위와 글에 반영한 내용 |
| --- | --- | --- |
| [note-pilot](https://github.com/lowshot31/note-pilot/tree/86929491ab3fba6dcd35c2ae194959c4e6f6358a) | main 및 0.1.8 · 8692949 | 한국어 README와 아키텍처 문서, manifest, main.js의 명령·검토·확인 경로, lib/context-builder.js와 lib/vault-actions.js를 확인했다. 두 모듈의 테스트를 실행했다. 첫 절은 선택 영역과 노트 본문의 경계, 둘째 절은 취소·편집·확인, 셋째 절은 실행 파일과 테스트 사본을 설명한다. |
| [gidne](https://github.com/lowshot31/gidne/tree/6e4554545de6227b43bdc7a90878591cacc6efe4) | main · 6e45545 | docs/architecture.md, EOD_ALPHA_V2_SPEC.md 및 4월 8일 회고를 scripts/data-pump.ts, market-data·quotes·returns API와 DashboardClient.tsx에 대조했다. src/lib/market-pulse.test.ts가 단언하는 점수·등급을 확인했다. 임시 0과 캐시 미스 503을 구분하고 회고의 부분 복구 설명과 초기 오류 화면의 차이를 글에 반영했다. |
| [Orchestra-Game-Spec](https://github.com/lowshot31/Orchestra-Game-Spec/tree/c0de4a74a6a71913b8feb3a4e71a124a10103b27) | main · c0de4a7 | 인수 문서, Discord 하이브리드 설계와 SaaS 설계 문서 목차를 확인했다. workflow.py의 두 실행 단계·고정 스키마, discord_bot.py의 승인과 타이머, github_pr.py의 PR 작성, tests/test_workflow.py의 모의 단언을 대조했다. 제품화 구상과 현재 제공하는 CLI·Discord 엔진을 구분했다. |
| [tutti-game-artifacts](https://github.com/lowshot31/tutti-game-artifacts/tree/78489b409f940479e9534e37f95ce5d52bbbbb17/games/dino) | main · 78489b4 | dino의 README, 최종 명세, JSON과 prototype/game.js를 확인했다. 자원 수집·공룡 강화는 기획서 제안이고 타이머·장애물 이동은 이 결과물에서 찾은 코드다. Orchestra 글의 세 번째 절에 수록했다. |
| [tutti-game-test](https://github.com/lowshot31/tutti-game-test/tree/029402b6d05b78175b7e2c40c24717a2b467ca7f/games/dinogame) | main · 029402b | dinogame의 README, 명세, JSON과 prototype/game.js를 확인했다. 이 실행 결과에는 장애물 클릭으로 점수를 올리는 코드가 있다. 같은 엔진의 별도 연결 시험으로 세 번째 절에 수록했다. |

## 공개 버전 비교

Note Pilot의 공개 태그 0.1.8은 main과 같은 커밋이다. Gidne의 [이전 묶음](https://github.com/lowshot31/dev-archive/tree/e4bb6764d8ce485aa0cdd5d4f7e246df00561798/gidne)은 4월 15일 기록으로 설계 문서 및 정적 HTML·PDF·목업을 포함한다. 단독 저장소는 [4월 29일 수집기 변경](https://github.com/lowshot31/gidne/commit/815c7b1ac2b5961bdd52a455f80ed1b7b39ef24a)을 포함하고 공개된 기능 브랜치 네 개를 모두 main에 담고 있다. Orchestra 공개 엔진은 main 한 개이며, 생성용 브랜치가 있는 두 예제 저장소는 엔진의 후속 버전으로 집계하지 않았다.

## 실행 확인

아래 명령을 Note Pilot 0.1.8의 해당 소스와 테스트 파일에 실행했다. 종료 코드 0, 26개 통과, 실패·건너뜀 0개였다. 문맥 구성 6개와 모의 Vault를 포함한 파일 작업 20개다. 같은 날 [Obsidian 공식 목록](https://github.com/obsidianmd/obsidian-releases/blob/fc5522127a6810f7f7ba424835a517ab551216b5/community-plugins.json)의 note-pilot 항목이 lowshot31/note-pilot을 가리키는 것도 확인했다.

```sh
node --test --test-isolation=none --test-reporter=spec tests/context-builder.test.js tests/vault-actions.test.js
```

Gidne의 실시간 시세 공급자와 Oracle 환경, Orchestra의 Discord 및 모델 연결은 재실행하지 않았다.
