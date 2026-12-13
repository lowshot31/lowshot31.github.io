---
title: "설정·국제화·품질 검증 파이프라인"
description: "사용자 설정의 기본값·마이그레이션, 번역 키 관리, 로컬라이제이션과 CI 테스트를 연결해 배운다."
stage: configuration-i18n-quality
order: 90
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["148862269", "149310190"]
---

# 설정·국제화·품질 검증 파이프라인

제품 설정과 번역 텍스트는 코드에 박아 두면 변경·번역·배포가 서로를 묶는다. 설정 파일은 사용자 선호와 설치 경로를 외부화하고, 번역 키는 화면 문구를 언어 리소스로 분리한다. 원문은 INI 설정 관리자와 XML 언어 파일, 키 누락 자동 보완, VSTest·CI 회귀 검사를 소개한다. 핵심은 운영 중인 값의 호환성과 번역 누락을 빌드에서 검증하는 것이다.

## 학습 목표

- 기본 설정을 사용자 설정과 병합하고 자료형을 검증한다.
- 번역 키와 언어별 메시지를 분리한다.
- 새 번역 키 누락을 자동 점검하는 흐름을 설명한다.
- 로컬라이제이션과 테스트 실행 결과를 CI 품질 게이트에 연결한다.

## 1. 설정 파일에는 기본값과 검증 규칙을 둔다

원문 설정은 브라우저 경로, 타이밍, 기능 플래그, 기본 언어를 INI 섹션과 키로 보관하고, 최초 실행 때 파일을 만든다. 프로그램은 설정을 읽어 캐시하고 사용처에는 타입이 맞는 값을 제공한다. 문자열로 저장된 대기 시간이나 boolean은 읽는 순간 검증·변환한다. 버전 업그레이드에서 새 설정 키를 추가할 때 기존 사용자 파일을 보존하면서 기본값을 채운다.

```ini
[Browser]
default_browser = chrome

[Timing]
page_load_wait_seconds = 2.0

[Language]
current = ko-KR
```

기존 파일을 무조건 삭제하고 다시 만들기보다, 명시적 마이그레이션으로 백업을 만들고 값을 보존한다. 값 범위와 잘못된 형식에 대한 fallback을 정하고, 설정 출력 로그에서 경로·개인정보를 숨긴다. 원문 일부의 랜덤 대기 구간을 단일 숫자로 변환하는 등 실제 자료형 모델은 제품 요구에 맞게 설계한다.

## 2. 번역 키와 언어 파일을 분리한다

UI 코드는 문구 자체가 아니라 `Menu.File.Open` 같은 안정적인 키를 요청한다. 영어 기본 리소스를 기준으로 다른 언어 파일에서 같은 키를 찾아 문자열을 반환한다. 변수 삽입이 있는 문구는 문자열 결합보다 명명된 placeholder와 번역 포맷을 사용해 어순을 바꿀 수 있게 한다. 키가 없으면 기본 언어 문구를 쓰고 개발·CI에서 누락을 보고한다.

```xml
<Language>
  <Menu.File.Open>파일 열기…</Menu.File.Open>
  <Greeting.Welcome>{name}님, 환영합니다</Greeting.Welcome>
</Language>
```

원문 Subtitle Edit 사례는 XML 리소스, 런타임 언어 선택, 자동 키 수집·기본 파일 갱신 도구를 설명한다. XML element 이름으로 점이 포함된 키를 표현할 때는 실제 serializer의 처리 방식을 확인하고, 필요하면 `<Text key="Menu.File.Open">` 같은 명시적 스키마를 쓴다. 번역 파일 로딩은 메모리 map으로 최적화할 수 있다.

## 3. 번역 파일과 기능을 테스트한다

언어 파일 검증은 문법 검사만으로 부족하다. 기본 언어와 키 집합을 비교해 누락·중복을 검사하고, placeholder 이름이 같은지 확인한다. 화면에서 긴 문구가 잘리지 않는지, 날짜·숫자·복수형이 지역 규칙에 맞는지 확인한다. 원문은 VSTest의 test discovery·execution·reporting, 단위 테스트와 파일 통합 테스트, CI에서 테스트 DLL을 실행하는 예를 설명한다.

```csharp
[TestMethod]
public void KoreanResourceContainsOpenFileKey()
{
    var text = Translator.Load("ko-KR", "Menu.File.Open");
    Assert.AreEqual("파일 열기…", text);
}
```

이 테스트 외에도 번역 파일 전체에서 기본 언어 키의 누락 및 `{name}` placeholder 대응을 검사하는 검증기를 둔다. CI에서 빌드 → 키 검증 → 단위 테스트 → 파일 파싱 통합 테스트를 실행하고 결과가 실패하면 병합을 막는다. UI 테스트는 대표 언어·긴 문자열·방향이 다른 레이아웃 등 위험 기반으로 선택한다.

## 연습과 답

새 기능에 영어 키를 추가했지만 한국어 리소스가 갱신되지 않았다. 개발 중 빠르게 발견할 검사는 무엇인가?

**답:** 기본 언어와 대상 언어의 key set 차이를 검사하고, 누락 키 목록을 CI에서 실패 또는 명시적으로 경고한다. placeholder 개수와 이름, XML 유효성도 함께 확인한다.

## 용어

- **기본값 병합**: 사용자 설정에 빠진 항목을 새 버전의 기본값으로 채우는 과정.
- **국제화(i18n)**: 여러 언어·지역을 지원할 구조를 제품에 설계하는 일.
- **현지화(l10n)**: 특정 언어·지역에 맞게 텍스트와 동작을 적용하는 일.
- **회귀 테스트**: 변경으로 기존 동작이 깨지지 않았는지 재확인하는 테스트.

## 원문에서 확인한 범위

- [Cursor-free-vip 설정 관리와 번역기](https://lvynote.blog.csdn.net/article/details/148862269)
- [Subtitle Edit 언어 파일·VSTest·CI](https://lvynote.blog.csdn.net/article/details/149310190)
