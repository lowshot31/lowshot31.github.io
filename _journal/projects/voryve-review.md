# Voryve 추천·재생 근거표

2026년 12월 6일 공개 저장소 `lowshot31/quietscroll-music`의 원격 브랜치·태그, 프리릴리스 목록, RC5 첨부 `BUILD-SOURCES.json`을 확인했다. 본문에서 설명하는 동작은 해당 커밋의 코드 기준이다. 앱에 계정을 연결하거나 음원을 재생하는 실험은 수행하지 않았다.

## 리비전 선정

| 대상 | 실제 커밋 | 확인 내용 |
| --- | --- | --- |
| 12월 1일 공개된 최신 프리릴리스 `v1.0.0-rc.5` | `6ae163b82847a9355f09905c54759946b2d3c81c` | 글의 구현 기준. 공개 릴리스와 태그, 첨부 파일의 releaseTarget이 일치한다. |
| 기본 브랜치 `main` | `8671989926a4b86a89d8edbe44e063b2628aedaa` | 원격 비교에서 RC5가 20커밋 앞선다. |
| `codex/video-player-design` | `a030f981925059e36fdbe74830aa0de68e7bd36e` | 원격 비교에서 RC5가 17커밋 앞선다. |
| `codex/voryve-brand-browser-login` | `fdd06fb04e1b9685e99cb9aa4f90dee9f3ef9b48` | RC5 이후 1커밋. 차이는 `docs/release-records.md`와 `tools/export_obsidian_project.py`다. |
| Android ARM64 APK | `3917aa4905a4b0790e5aab592762649982d9f150` | 첨부 명세에 기록된 실제 소스. 이 커밋에서 RC5 태그까지 달라진 파일은 `docs/verification.md` 하나다. |
| iOS IPA | `71ae8b78d132ce03a926f9f2d23bd23dd46e42fc` | 별도 CI 빌드, 내부 빌드 번호 25. 실기기 설치·개인 추천 복구는 당시 기록에서 미검증이다. |
| Windows MSI·ZIP | `3ab7b11086d2ab1826fee2fdc485c1f65a2528ce` | 첨부 명세에 기록된 데스크톱 빌드 소스다. |
| 04pril/Laya 기반 | `430f9d8eaba451588c4f9247eb0107929959b4a5` | RC5 `UPSTREAM.md`에서 Laya·BitChord의 음악·매칭·음원 기능과 QuietScroll 통합 및 파일 검사 추가분의 기여 범위를 확인했다. |

공개 원문은 [RC5 프리릴리스](https://github.com/lowshot31/quietscroll-music/releases/tag/v1.0.0-rc.5), [플랫폼별 빌드 출처](https://github.com/lowshot31/quietscroll-music/releases/download/v1.0.0-rc.5/BUILD-SOURCES.json), [마지막 개발 브랜치와 태그의 차이](https://github.com/lowshot31/quietscroll-music/compare/6ae163b82847a9355f09905c54759946b2d3c81c...fdd06fb04e1b9685e99cb9aa4f90dee9f3ef9b48)에서 확인할 수 있다.

## 주장·구현·문서·검증

모든 경로는 위 RC5 태그 기준이다. 아래 표에서 `공통/`은 `shared/src/commonMain/kotlin/com/music/laya/`, `Android/`는 `app/src/main/java/com/music/laya/`, `PC/`는 `desktopApp/src/main/kotlin/com/music/laya/desktop/`다. 공개 페이지의 접이식 근거에는 전체 경로와 커밋을 썼다.

| 주장 | 문서 및 구현 | 구분·제약 | 반영 위치 |
| --- | --- | --- | --- |
| 홈·최근·탐색은 별도 입력을 쓴다. | `공통/data/YtMusicRepository.kt`의 home, recentlyPlayed, homeSupplement, moreHome. `Android/ui/MainViewModel.kt`의 publishHomeShelves와 loadMoreHome | 계정 개인화의 내부 점수는 공급자가 관리한다. 최근 항목은 로그인 조건과 ID 중복 제거·상한 20개가 있다. | recommendation |
| 저장 계정을 확인하고 채널·세션 변경에 맞춰 홈을 갱신한다. | `docs/rc5-features.md`, `PC/DesktopApp.kt`의 sessionSettled, homeIdentity, loadHome | 구현과 당시 기록. 사용자 재연결 뒤 실제 개인화 피드가 복구됐는지는 `docs/verification.md`와 BUILD-SOURCES에서 미검증. | recommendation, improvements |
| Quick Picks의 마지막 경로에서 최근 곡이 다시 나타날 수 있다. | `공통/data/YtMusicRepository.kt`의 quickPicks, `Android/playback/PlaybackService.kt`의 cachedQuickPicksSongs와 차량 브라우즈 진입점 | 영문 제목 키워드, 다른 홈 목록, 홈 전체, 신곡, 제외 전 홈 목록을 차례로 확인한다. 최근 ID는 호출 시점의 캐시에 의존한다. | recommendation, improvements |
| 한국 순위는 공개 플레이리스트, 다른 국가는 RSS 계열 응답이다. | `공통/data/RegionalCharts.kt`, `sharedComponents/src/commonMain/kotlin/com/music/laya/ui/components/RegionalChartSection.kt`, `PC/DesktopApp.kt`, `sharedUi/src/iosMain/kotlin/com/music/laya/ios/LayaIosApp.kt`, `docs/rc5-features.md` | 국가별 3시간 메모리 캐시. 열 수 없는 차트는 검색·재시도 안내를 제공한다. 클릭은 아티스트와 제목을 검색 입력으로 보낸다. | recommendation |
| 자동재생의 시작점은 현재 곡이고 후보는 YouTube Music 라디오다. | `공통/playback/YouTubeSeed.kt`, `공통/data/YtMusicRepository.kt`의 radio, `Android/playback/Autoplay.kt`, `PC/DesktopAutoplay.kt` | 외부 카탈로그 곡은 대응 ID 필요. 매칭 실패 시 빈 묶음. Desktop과 Android가 QueueBuilder를 공유하되 영상 선호 플래그는 Android 경로에서 확인했다. | recommendation |
| 중복과 가수 편중을 대기열에 들어가기 전에 처리한다. | `공통/playback/QueueBuilder.kt`, `app/src/test/java/com/music/laya/QueueBuilderTest.kt`, `Android/playback/PlaybackService.kt` | 동일 ID 또는 정규화 제목과 겹치는 가수. 한쪽 크레디트가 비면 제목으로도 병합. 기준은 QueueBuilder에 들어오는 기존 배열 마지막 가수다. Android 옵션에 따라 세션 이력이 배열에 추가된다. 테스트 소스 확인. | recommendation, 대기열 조작 예시 |
| 새 설치는 YouTube Music을 기본으로 쓴다. 공급원이 허용되고 현재 음질 정책에 맞아야 재생 후보가 된다. | `공통/data/sources/SourceKind.kt`, `SourceRegistry.kt`의 SourceConfig, sourcesForInit, active, activeForPlayback, activeForDownload, `SourceResolver.kt`의 resolve와 bestAcross | 애드온·선택형 카탈로그의 사용자 지정 순서와 이미 지정된 곡의 원래 공급원을 구분했다. 재생과 다운로드 조건이 다르다. 구체적인 외부 서비스 가용성과 이용자 인증 여부는 이번에 확인하지 않았다. | playback |
| 제목·가수·버전·길이로 대응 녹음을 구분하며 일반 곡과 직접 고른 애드온의 대체 조건이 다르다. | `공통/data/sources/TrackMatcher.kt`의 ranked와 score, `SourceResolver.kt`의 resolve, preferred | 가상 예시 ‘물결 / 물결 (Remix)’는 버전 표기 비교를 설명한다. 공개 공급원에서 실제 곡을 검색한 사례는 아니다. | playback |
| 스트림 캐시와 사용자 저장 파일에는 서로 다른 수명·정합성 규칙이 있다. | `Android/playback/AudioCache.kt`, `StreamChoice.kt`, `PlaybackService.kt`의 recoverFrom과 skipPastUnplayable, `공통/data/sources/PlaybackFailures.kt` | 같은 버전의 바이트 유지, LRU, 곡별 실패 공급원 제외, 다음 항목이 있을 때의 건너뛰기를 Android 범위로 기술했다. | playback |
| Android 직접 다운로드는 선언 길이·헤더를 검사한 뒤 공개 저장을 확정한다. | `Android/download/Downloader.kt`, `Downloads.kt`, `공통/data/sources/AudioFileValidation.kt`, `shared/src/commonTest/kotlin/com/music/laya/data/sources/AudioFileValidationTest.kt`, `UPSTREAM.md` | 테스트 코드에 FLAC 900/1,000바이트와 초과 전송, 오류 페이지, 코덱 불일치가 있다. 분할 미디어 전체의 검증이나 원본 음질 보증으로 확대하지 않았다. | playback |
| 빠른 추천의 최근 곡 재노출, 자동재생의 가수 연속 노출, 재생 시 병렬 조회 시점을 각각 비교한다. | quickPicks의 마지막 분기, QueueBuilder.extend의 2·4곡 상한, SourceResolver.bestAcross의 병렬 조회를 출발점으로 설계 | 제안. 최근 곡 비율·빈 목록률, 인접 동일 가수 쌍·상위 고유 가수·중복·수동 건너뛰기, 첫 소리 지연 P50/P95·성공률·요청 수·오매칭·손상 파일 완료 횟수는 향후 지표다. | improvements |
