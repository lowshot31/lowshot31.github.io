---
title: Updatecli로 의존성 업데이트를 선언적으로 관리하기
description: 오케스트레이션 목록·값 파일·전략의 역할과 컨테이너 기반 정책 출처를 분리해 이해한다.
stage: dependency-automation
order: 214
kind: 원문 기반 심화 교재
publish: true
source_ids: [149282267, 149289540]
coverage_status: authored_from_read_bodies
---

# Updatecli로 의존성 업데이트를 선언적으로 관리하기

## 세 가지 구성요소를 나눈다

Elasticsearch 예제의 Updatecli 파이프라인은 갱신 작업을 한곳에서 실행하되, 작업 목록·프로젝트별 값·재사용 가능한 정책 로직을 분리한다.

1. **오케스트레이션 파일**: `updatecli-compose.yaml`에 실행할 policy 항목, 이름, policy 출처, 값 파일을 나열한다.
2. **값 파일**: 특정 프로젝트의 이미지 이름, 현재 태그, 대상 Dockerfile 경로처럼 전략에 주입할 데이터를 기록한다.
3. **전략(policy)**: 버전 출처를 조회하고, 현재 상태와 비교하며, 대상 파일에 변경을 제안하는 일반화된 로직이다.

```yaml
policies:
  - name: update-base-image
    policy: ghcr.io/example/policies/container-image:1.2.0@sha256:<digest>
    values:
      - .github/updatecli/values/scm.yml
      - .github/updatecli/values/base-image.yml
```

값 파일에는 프로젝트별 정보가 들어가고 전략에는 조회·비교·수정 절차가 들어간다. 하나의 전략을 서로 다른 값 파일과 조합하면 반복되는 업데이트 작업을 재사용할 수 있다. 원문 예시는 `imageName`, `imageTag`, `dockerfilePath`를 이용해 Dockerfile에서 이미지를 찾고 새로운 버전을 적용하는 흐름을 설명한다.

## Source → Condition → Target

- **Source**: 최신 버전 정보를 가져오는 곳(예: 컨테이너 registry나 Git tag).
- **Condition**은 선택한 이미지 태그가 있는지처럼 변경을 실행하기 전 충족해야 할 조건을 검사한다.
- **Target**은 Dockerfile의 이미지 태그처럼 실제 수정할 값과 적용 방식을 정의한다.
- **Action**은 설정된 SCM으로 변경을 보내고 PR을 여는 등 변경 제안을 처리한다. [Updatecli Condition](https://www.updatecli.io/docs/core/condition/) · [Updatecli Action](https://www.updatecli.io/docs/core/action/)

실제 전략 스키마와 필드명은 Updatecli 버전과 저장소의 policy 구현에 따라 달라질 수 있다. 원문 구성과 사용하는 버전의 공식 문서를 대조하고, 실제 실행 전 diff/plan을 검토한다. 자동 업데이트가 코드에 직접 커밋하도록 설정하기보다, 변경 제안과 CI 검토를 거치는 것이 안전하다.

## 컨테이너 이미지 주소와 digest의 의미

원문은 정책을 GHCR의 OCI 이미지 주소로 참조하고 태그와 SHA-256 digest를 함께 표시한다. digest는 특정 콘텐츠를 가리키는 강한 버전 식별자라 같은 태그가 나중에 바뀌는 문제를 줄인다. 하지만 digest만으로 제작자나 정책의 신뢰성을 증명하지는 않는다. registry/조직 권한, 이미지 서명·출처(attestation), 취약점 검토, 업데이트 절차를 별도로 확인한다.

“컨테이너 이미지이므로 반드시 전략이 격리 실행된다”거나 “해시가 있으므로 절대 신뢰 가능하다”고 일반화하지 않는다. Updatecli가 policy source를 해석·실행하는 정확한 방식은 사용 버전과 provider 문서에서 확인한다.

## 검토 가능한 업데이트 흐름

1. 어떤 파일의 어떤 버전을 추적하는지 값 파일에서 확인한다.
2. 최신 버전 출처와 대상 파일 패턴을 확인한다.
3. `updatecli compose`의 plan/diff를 검토한다.
4. 잘못된 패턴 매칭, version downgrade, 비호환 변경 여부를 검사한다.
5. CI에서 빌드·테스트 후 사람이 승인해 합친다.

## 연습과 답

1. 이미지 이름이나 Dockerfile 경로를 바꾸려 한다. 정책 템플릿과 값 파일 중 어디가 먼저 바뀌어야 할까?
2. OCI digest가 고정되면 악성 policy가 신뢰된 코드가 되는가?
3. 자동 PR이 만들어졌다면 바로 merge해도 되는가?

**정답:** 1) 프로젝트별 항목이면 값 파일을 수정한다. 공통 조회·수정 로직이 달라질 때만 전략을 수정한다. 2) 아니다. digest는 식별자이지 신뢰 인증은 아니다. 3) 아니다. 변경 파일·버전·CI·공급망 정보를 검토한다.

## 용어

- **오케스트레이션**: 여러 독립 업데이트 정책을 묶어 실행 순서와 설정을 관리하는 일.
- **정책/전략**: 버전 검색·비교·수정의 일반 로직.
- **값 파일**: 정책 실행에 주입하는 프로젝트별 매개변수.
- **OCI 이미지**: 표준화된 컨테이너 이미지 형식과 배포 체계.
- **digest**: 콘텐츠를 해시로 식별하는 불변 참조.

## 원문 출처

- [149282267 — Updatecli 오케스트레이션과 값 파일](https://lvynote.blog.csdn.net/article/details/149282267)
- [149289540 — 정책, source/condition/target와 OCI 전략 출처](https://lvynote.blog.csdn.net/article/details/149289540)
