---
title: FSCalendar를 기존 iOS 화면에 붙일 때 확인할 것
description: Interface Builder 연결, 선택 상태, 날짜 계산, 크기 변경 콜백을 중심으로 달력 컴포넌트 통합을 익힌다.
stage: fscalendar-interface-builder
order: 105
kind: 원문 기반 심화 교재
publish: true
source_ids: [153417846]
coverage_status: authored_from_read_bodies
---

# FSCalendar와 Interface Builder

FSCalendar 원문은 다양한 날짜 선택과 월·주간 표시를 지원하는 iOS 달력 UI를 기존 앱에 통합하는 방법을 다룬다. CocoaPods·Carthage·Swift Package Manager 등 설치 경로와 Swift/Objective-C 예가 섞여 있으며, 일부 설명은 오래된 Swift 문법에 기반한다. 프로젝트가 쓰는 Xcode와 패키지 버전에 맞춰 API를 다시 확인한다.

## 1. 스토리보드의 연결 관계

스토리보드에 달력 뷰를 배치한 뒤 사용자 정의 클래스를 `FSCalendar`로 지정한다. 뷰 컨트롤러는 데이터 소스와 델리게이트 역할을 맡아 달력에 표시할 값과 사용자 선택 이벤트를 제공한다. 연결을 놓치면 화면에 빈 뷰만 보이거나 날짜 선택 콜백이 오지 않는 것처럼 보일 수 있다.

```swift
final class CalendarViewController: UIViewController, FSCalendarDataSource, FSCalendarDelegate {
    @IBOutlet private weak var calendar: FSCalendar!

    override func viewDidLoad() {
        super.viewDidLoad()
        calendar.dataSource = self
        calendar.delegate = self
    }

    func calendar(_ calendar: FSCalendar, didSelect date: Date, at monthPosition: FSCalendarMonthPosition) {
        print("선택 날짜: \(date)")
    }
}
```

## 2. 달력은 컨테이너 크기를 자동으로 책임지지 않는다

원문에서 특히 강조하는 실무 포인트는 달력의 내용이 바뀌어도 바깥 뷰의 Auto Layout 제약이 저절로 맞춰지는 것은 아니라는 점이다. 월 보기와 주 보기 전환에 맞춰 `boundingRectWillChange` 같은 크기 변경 콜백을 구현하고 높이 제약을 갱신한다. 최신 릴리스의 메서드 시그니처는 공식 저장소에서 확인한다.

날짜 비교는 시·분·초가 다른 `Date` 두 개를 그대로 비교하기보다 달력 캘린더에서 같은 날짜인지 확인한다. 주말 판정, 월 이동, 날짜 간격도 시스템 `Calendar`/`NSCalendar` 기능을 사용하면 윤년과 로케일을 직접 처리할 실수를 줄일 수 있다.

### 연습

같은 날 오전 9시와 오후 5시에 만들어진 `Date`가 서로 다른 값으로 판단되는 문제를 어떻게 줄일까?

<details><summary>정답</summary>

날짜를 적절한 `Calendar`로 정규화하거나 `isDate(_:inSameDayAs:)`와 같은 날짜 단위 비교 API를 사용한다. 타임존과 달력 설정이 앱의 요구와 맞는지도 확인한다.

</details>

### 용어

- **Data source:** 달력이 표시할 데이터의 출처.
- **Delegate:** 날짜 선택·스크롤 등 사용자 상호작용을 전달받는 객체.
- **Auto Layout 제약:** 뷰의 위치와 크기 관계를 정의하는 규칙.
- **로케일:** 날짜·요일·표기 관습에 영향을 주는 사용자 지역 설정.

<details><summary>원문 출처</summary>

- [원문 153417846 — FSCalendar 인터페이스 빌더 문서](https://lvynote.blog.csdn.net/article/details/153417846)

</details>
