---
title: "bat CLI 렌더링 파이프라인: 입력에서 터미널 출력까지"
description: "입력 수집, 설정, 문법 매핑, 줄 범위, 장식 렌더러, 출력 핸들의 역할을 한 흐름으로 본다."
stage: bat-cli-rendering-pipeline
order: 38
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["151187782", "151217422", "151217459", "151229084", "151254949", "151255507"]
---

# bat CLI 렌더링 파이프라인: 입력에서 터미널 출력까지

bat은 파일을 받아 구문을 식별하고 색·줄 번호·Git 표시를 적용해 터미널이나 pager로 보낸다. 본문에서 확인한 모듈을 파이프라인 관점으로 묶으면 파일 보기 기능도 입력, 정책, 변환, 출력이 분리된 응용 프로그램이라는 점이 드러난다.

## 처리 흐름

1. **Controller**가 작업 순서를 조정하고 오류를 정리한다.
2. **Input**은 파일, 표준 입력, 바이트 문자열 등 내용 출처를 나타낸다.
3. **Config**는 테마, 줄 번호, pager 등 표시 정책을 담는다.
4. **SyntaxMapping**은 경로·파일명·확장자·첫 줄 같은 단서로 문법을 선택한다. 프로젝트 규칙과 내장 규칙이 충돌하면 우선순위를 분명히 해야 한다.
5. **LineRanges**는 출력에서 숨길 행 또는 강조할 행 범위를 계산한다.
6. **Printer**는 하이라이터, 색, 탭 확장, 비인쇄 문자, 줄 번호, Git 변경 표시를 조합한다.
7. **OutputType/OutputHandle**은 표준 출력, pager, 메모리 버퍼 중 전달 대상을 관리한다.

SimplePrinter는 원문 행을 내보내는 단순 경로이고 InteractivePrinter는 장식·하이라이트를 포함한 경로다. 표현 로직과 출력 목적지를 분리하면 화면 출력뿐 아니라 라이브러리의 문자열 캡처도 같은 처리 단계를 재사용할 수 있다.

## worked example: 일부 행을 라이브러리에서 표시하기

    use bat::PrettyPrinter;
    use std::path::Path;

    fn main() {
        PrettyPrinter::new()
            .input_file(Path::new("src/main.rs"))
            .line_ranges("20:35")
            .print()
            .expect("render failed");
    }

위 API는 실제 crate 버전과 기능에 따라 달라질 수 있으므로, 컴파일 시 사용하는 bat 문서와 맞춘다. 큰 파일에서는 범위 필터링으로 불필요한 화면 출력을 줄일 수 있다. 파일 경로 규칙, 언어 매핑, 색 테마는 렌더러 입력 정책으로 따로 검증한다.

## 연습과 답

확장자가 없는 Dockerfile에 올바른 구문 색을 주려면 어디를 바꾸는가? 렌더러 색상 자체가 아니라 파일명/경로를 문법으로 연결하는 SyntaxMapping 규칙을 조정한다.

## 용어

- **Controller**: 입력부터 렌더링과 출력까지 순서를 조정하는 구성요소.
- **SyntaxMapping**: 파일 단서와 구문 정의 사이의 매핑 규칙.
- **LineRanges**: 화면에 표시하거나 강조할 행 구간의 집합.
- **Pager**: 긴 터미널 출력을 검색·스크롤하도록 보여 주는 프로그램.
