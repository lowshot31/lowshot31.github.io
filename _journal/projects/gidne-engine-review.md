# Gidne Market Pulse 근거표

검토일은 2026-12-06이다. 공개 단독 저장소의 main은 `6e4554545de6227b43bdc7a90878591cacc6efe4`이며 커밋 날짜는 2026-04-29다. 이날 확인한 네 기능·수정 브랜치의 마지막 커밋 `5397389`, `6e41eef`, `6a4d2de`, `04808b2`는 모두 이 main의 공개 커밋 이력에 들어 있었다. 이후 공개된 기능 브랜치를 별도 버전으로 가정하지 않았다. [고정 리비전의 트리](https://github.com/lowshot31/gidne/tree/6e4554545de6227b43bdc7a90878591cacc6efe4)

## 문서 선택

README와 `docs/README.md`에서 기능 목록을 파악하고 `docs/architecture.md`의 데이터 펌프 및 Market Pulse 절을 구현과 대조했다. `docs/reviews/2026-04-03-plan-review.md`의 QQQ 선택은 RS Leaderboard 결정이다. Market Pulse는 수집기가 전달한 S&P 500 기준 섹터 배열을 사용한다. `DESIGN_V2_EOD.md`, `docs/EOD_ALPHA_V2_SPEC.md`, `MACRO_DESIGN.md`, 루트 `DESIGN.md`의 EOD 브리핑·매크로·자금 흐름 설계는 해당 카드의 계산 규칙으로 가져오지 않았다. 4월 3·7·8일 회고 중 4월 8일의 오류 화면 설명은 현재 `DashboardClient.tsx`의 초기 오류 분기를 별도로 확인했다.

아래 경로는 모두 위 고정 리비전에 속한다. 순위 목록, 선택한 테스트 이름, 이전 계획서의 수치보다 실제로 연결된 실행 경로와 단언을 우선했다.

| 글의 주장 | 문서 또는 결정 | 확인한 코드 | 확인 수준과 범위 | 사이트 반영 위치 |
| --- | --- | --- | --- | --- |
| 이 카드의 섹터 ETF, S&P 500, VIX는 Yahoo 조회 대상이며 수집기에서 점수까지 만든다. | 아키텍처 2절·3.2절 | `scripts/data-pump.ts` 66–117행, `src/lib/yahoo-finance.ts` 16–94행, `src/lib/tickers.ts`의 `SECTOR_ETFS` | 현재 소스 경로 대조. 수집기는 일반 종목용 Alpaca와 Yahoo를 병합한다. 섹터 ETF는 처음부터 Yahoo에 배정한다. Yahoo 묶음을 병렬 조회한다는 과거 설계도와 달리 이 리비전의 Yahoo 함수는 묶음을 순차 호출한 후 개별 기호로 응답을 찾는다. | 시세 수집, 섹터 11행 |
| 상대강도는 섹터 등락률에서 S&P 500 지수 등락률을 뺀 값이다. 시세 응답이 비어도 행은 유지된다. | 아키텍처 3.1절 | `src/lib/indicators.ts` 15–50행, `src/lib/tickers.ts` 34–52행, `src/lib/indicators.test.ts` | 고정 11개 목록과 누락 기본값을 확인하고 가상 입력으로 재생했다. RS는 소수점 넷째 자리까지 반올림한다. | 계산 과정, 세 번째 입력, 기술 선택 |
| 상승 비율이 40·10점 두 항목에 똑같이 들어가며 평균 RS 30점과 VIX 20점이 더해진다. | 아키텍처 3.2절의 네 배점 및 다섯 등급 | `src/lib/market-pulse.ts` 20–76행 | 순수 함수로 점수 네 건과 경계 여덟 건을 실행했다. 기본값 VIX 20은 시세 객체나 가격이 없을 때 적용된다. Yahoo 종목 객체가 있고 가격 필드가 이미 0으로 변환된 상황과는 다르다. | 세부 계산, 결과 카드, 비교 눈금 |
| 카드의 선두는 RS 순서로 고르고, 요약에는 해당 ETF 자체의 등락률을 표시한다. | 아키텍처 3.1–3.2절 | `src/lib/market-pulse.ts`의 `sortedBySectorRS` 및 `summary`, `src/components/MarketPulse.tsx` | 실제 요약 문자열 네 건을 확인했다. 펌프가 만든 `data.marketPulse`를 `DashboardClient.tsx`가 카드에 전달한다. 45점에서는 BEARISH 라벨과 중립 글자색·막대색이 함께 나온다. | 결과 두 번째 줄, 색 경계 개선안 |
| 시세 조각이 빠진 상태의 점수와 스냅샷 전체가 없는 상태의 API 응답은 별개다. | 4월 8일 회고의 캐시 실패 처리, 아키텍처 2절 | `scripts/data-pump.ts` 93–117행, `src/lib/redis.ts` 21–40행, `src/pages/api/market-data.ts`, `src/hooks/useMarketData.ts`, `src/components/DashboardClient.tsx` 68–109·124행 | 전 종목이 누락된 가상 Map을 집계 함수에 넣어 점수 30을 재현했다. 스냅샷 읽기 실패 시 503, 첫 조회 실패 시 대시보드 집계 중 메시지는 소스 대조다. Redis 또는 운영 서버 연결을 재실행하지 않았다. | 네 번째 입력, 시세와 스냅샷의 차이 |
| 등급 표시 개선 및 수집률 표시는 다음 실험이다. | 이 글에서 제안한 비교 | 현재 숫자 기본값 및 카드의 `> 55`·`< 45` 조건을 근거로 설계 | 개선안의 구현·운영·성과를 주장하지 않는다. | 개선안과 검증 방법 |

## 입력과 재생 결과

2026-12-06에 GitHub의 같은 커밋에서 가져온 `SECTOR_ETFS` 목록, `buildSectorData`, `calculateMarketPulse`, `getPulseLabel`을 Node.js 메모리 안에서 재생했다. 원본의 타입 및 모듈 선언만 제거했고, 이전 순위용 캐시는 항상 미스로 대체했다. 주입한 값은 등락률과 VIX뿐이다. 실제 공급자, Redis, 거래 및 배포 환경은 호출하지 않았다.

기준 ETF 입력은 XLK 3%, XLF 2%, XLI·XLB·XLV·XLE·XLC 각 1.2%, XLY·XLRE·XLP·XLU 각 0%다. 기준 지수는 +0.5%다.

| 입력 | 상승 | 평균 RS | VIX 입력 | 원본 함수에서 얻은 점수·등급 | 실제 요약의 선두 ETF와 등락률 |
| --- | --- | --- | --- | --- | --- |
| 기준 시세 | 7/11 | +0.50%p | 15 | 71 · BULLISH | XLK +3.00% |
| VIX만 변경 | 7/11 | +0.50%p | 35 | 51 · NEUTRAL | XLK +3.00% |
| XLK 종목을 Map에서 제거 | 6/11 | 약 +0.22727%p | 15 | 64 · BULLISH | XLF +2.00% |
| 빈 Map을 수집 이후의 집계 경로에 주입 | 0/11 | 0%p | 종목 없음 → 20 | 30 · BEARISH | XLY +0.00% |

점수 라벨 함수에서 25와 26은 각각 EXTREME FEAR·BEARISH, 45와 46은 BEARISH·NEUTRAL, 55와 56은 NEUTRAL·BULLISH, 75와 76은 BULLISH·EXTREME GREED였다. 따라서 블로그 그래프는 정수 0–25 / 26–45 / 46–55 / 56–75 / 76–100을 사용한다.

원본 `src/lib/market-pulse.test.ts` 두 사례의 단언도 같은 격리 환경에서 평가했다. 첫 테스트 이름에는 EXTREME GREED가 있지만 검사하는 값은 60점 초과와 XLK 선두다. 둘째 테스트는 0점과 EXTREME FEAR를 정확히 검사한다. Vitest 의존성·전체 저장소 테스트는 이 작업에서 실행하지 않았다.
