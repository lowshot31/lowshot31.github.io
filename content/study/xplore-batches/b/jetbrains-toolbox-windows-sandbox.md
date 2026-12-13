---
title: JetBrains IDE 설치와 Windows Sandbox의 격리 범위
description: Toolbox의 버전 관리, IntelliJ IDEA의 라이선스 선택, Windows Sandbox에서 호스트와 공유할 기능을 구분한다.
stage: jetbrains-toolbox-windows-sandbox
order: 20902
kind: 공식 문서 기반 보충 학습
publish: true
source_ids: [148239643]
coverage_status: body_unavailable_official_docs_supplement
---

# JetBrains IDE 설치와 Windows Sandbox의 격리 범위

X-Plore 색인이 연결하는 글은 본문을 열 수 없었다. 이 장은 JetBrains와 Microsoft 공식 문서로 다시 구성한 보충 학습이다.

## 제품과 버전을 고르기

JetBrains Toolbox App의 목록에서 제품을 선택해 설치한다. 기존 프로젝트를 다시 열 때 버전이 중요하면 `Available versions`에서 필요한 버전을 고르고, 프로젝트에서 쓰는 런타임 버전도 함께 기록한다. 예를 들어 Java 프로젝트라면 `IntelliJ IDEA <확인한 버전> · JDK <확인한 버전> · 프로젝트 <커밋 SHA>`처럼 남기면 IDE나 런타임 업그레이드 뒤 문제를 재현하기 쉽다. [JetBrains Toolbox 설치 문서](https://www.jetbrains.com/help/toolbox-app/installation.html)

IntelliJ IDEA는 기본 기능을 무료로 제공하고 Ultimate 기능은 공식 체험 또는 지원되는 라이선스로 이용한다. 체험을 시작할 때 자격과 종료일은 계정이나 IDE에서 확인한다. 학생과 교사는 JetBrains의 자격 프로그램을 확인할 수 있다. IDE마다 기능 구성이 다르므로 필요한 제품의 등록 안내를 별도로 읽는다. [IntelliJ IDEA 등록 문서](https://www.jetbrains.com/help/idea/register.html)

## Sandbox에서 어떤 연결을 열 것인가

Windows Sandbox는 지원되는 Windows 에디션에서 임시 데스크톱을 실행한다. 새로 시작한 세션에는 호스트에 설치한 앱이 자동으로 설치되지 않는다. 세션을 닫으면 세션 안의 설치와 파일이 지워진다. 호스트 폴더를 연결하면 그 폴더의 파일은 호스트에 남으며, 연결 방식을 잘못 선택하면 세션에서 호스트 파일을 수정할 수 있다. 먼저 샘플 파일만으로 실습한다. [Microsoft의 Windows Sandbox 설명](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox/)

## 실습 · 공유 범위가 좁은 세션 만들기

Windows Sandbox를 사용할 수 있는 PC에서 아래 내용을 `offline-practice.wsb`로 저장해 연다. 호스트 폴더 매핑을 넣지 않고 네트워크·클립보드·오디오 입력·비디오 입력을 끈 구성이다. 설정의 목적은 호스트에서 가져오는 입력과 세션 밖으로 이어지는 연결을 줄이는 것이다.

```xml
<Configuration>
  <Networking>Disable</Networking>
  <ClipboardRedirection>Disable</ClipboardRedirection>
  <AudioInput>Disable</AudioInput>
  <VideoInput>Disable</VideoInput>
</Configuration>
```

1. 가상 데스크톱의 메모장에 이름이 없는 테스트 문장을 작성한다.
2. 세션 안의 바탕 화면에 저장하고, 호스트의 바탕 화면에 그 파일이 생기지 않았는지 확인한다.
3. Sandbox 창을 닫고 같은 설정으로 다시 열어 이전 파일이 새 세션에 없는지 확인한다.

이 예에서는 네트워크를 껐으므로 온라인 다운로드와 계정 인증은 진행할 수 없다. 개발 도구 설치나 라이선스 확인은 승인된 네트워크와 환경에서 공식 설치·등록 절차로 수행한다. [Microsoft의 Windows Sandbox 구성 문서](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox/windows-sandbox-configure-using-wsb-file)

## 연습과 답

1. Java 프로젝트에서 같은 소스로도 빌드가 달라진다면 어느 버전을 비교할까?
2. 호스트 폴더를 쓰기 가능으로 연결한 Sandbox에서 파일을 수정했다. Sandbox를 닫으면 호스트 파일이 돌아올까?

1번은 IDE 버전과 함께 프로젝트의 JDK, 빌드 도구 및 저장소 커밋을 확인한다. 2번은 호스트 파일에 반영된 변경이 세션 종료 후에도 남는다. 실습에서 연결이 필요하다면 별도의 샘플 폴더를 읽기 전용으로 열어 범위를 줄일 수 있다.

## X-Plore 원문 상태

- [148239643 — JetBrains 도구와 Windows Sandbox](https://lvynote.blog.csdn.net/article/details/148239643) — 원문에서 콘텐츠가 없다는 안내가 표시됐다. GitHub 색인에서 제목과 링크를 확인했다.
