---
title: "Probot 코드 리뷰 봇의 이벤트 조정 흐름"
description: "GitHub webhook, PR diff 수집, 파일 필터링, AI 리뷰와 코멘트 게시를 안전한 단계로 나누어 설계한다."
stage: probot-review-coordinator
order: 88
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["151625699"]
---

# Probot 코드 리뷰 봇의 이벤트 조정 흐름

Probot은 GitHub 앱이 webhook 이벤트를 받고 Octokit으로 API를 호출하도록 돕는다. 코드 리뷰 봇은 단순히 모델을 호출하는 것이 아니라 이벤트를 검증하고, 비교할 커밋과 변경 파일을 정하고, 정책에 맞춰 리뷰를 구성한 뒤 결과를 PR에 게시하는 조정기다. 원문은 `pull_request.opened`와 `pull_request.synchronize`에서 시작하는 이 흐름을 설명한다.

## 학습 목표

- webhook 이벤트와 `context`가 제공하는 정보의 역할을 이해한다.
- PR 파일 목록을 읽고 기준 커밋, 대상 커밋과 변경 파일 수를 대조한다.
- include/ignore 정책을 AI 호출 전에 적용한다.
- 중복 이벤트, 권한, 실패 처리 경계를 설계한다.

## 처리 파이프라인

1. Probot의 `app.on()`이 지원 이벤트를 구독한다.
2. `context.payload.pull_request`와 `context.repo()`에서 PR/저장소 문맥을 읽는다.
3. Octokit으로 PR 변경 파일을 페이지 단위로 모은다. 커밋과 변경 파일 수를 다시 확인한다.
4. 변경 전후 경로에 제외 정책을 적용하고 패치 본문에서 민감 정보를 검사한다.
5. 허용된 diff를 AI 분석에 전달한다.
6. 결과를 제한·검증한 다음 리뷰 코멘트로 게시한다.

```ts
import { Probot } from 'probot';

export const app = (probot: Probot) => {
  probot.on(['pull_request.opened', 'pull_request.synchronize'], async (context) => {
    const pr = context.payload.pull_request;
    const params = { ...context.repo(), pull_number: pr.number };
    const files = await context.octokit.paginate(context.octokit.pulls.listFiles, {
      ...params,
      per_page: 100,
    });
    const { data: latest } = await context.octokit.pulls.get(params);
    if (latest.base.sha !== pr.base.sha || latest.head.sha !== pr.head.sha) {
      // 수집한 패치를 버리고 새 리비전의 검토 작업을 요청한다.
      return;
    }
    if (files.length !== latest.changed_files) {
      // 수집한 개수와 변경 전체 개수를 기록하고 불완전한 검토로 남긴다.
      return;
    }
    const reviewed = files.filter(file =>
      shouldReview(file.filename)
      && (!file.previous_filename || shouldReview(file.previous_filename))
      && file.patch !== undefined
      && isSafePatch(file.patch)
    );
    // reviewed를 검토하고, 정책 제외·패치 누락도 별도로 집계한다.
  });
};
```

PR 파일 목록 API는 최대 3,000개 변경 파일을 반환한다. 이후 커밋 비교 응답을 계속 읽어도 파일 목록이 추가되지 않으므로, 수집 수와 PR의 변경 수가 다르면 검토가 닿지 못한 범위를 표시한다. `shouldReview`와 `isSafePatch`는 앱에서 구현할 경로·본문 정책이다. 이름이 바뀌면 이전 경로에서 제거된 내용도 패치에 들어갈 수 있다. 둘 중 하나라도 제외 경로이면 패치 전체를 제외한다. 결과를 게시하기 직전에도 현재 커밋을 확인한다. [GitHub PR 파일 목록](https://docs.github.com/en/rest/pulls/pulls#list-pull-requests-files)

## 리뷰 결과의 신뢰 경계

패치는 PR 작성자가 바꿀 수 있는 데이터다. 코드 주석이나 문서 안의 지시문은 모델의 명령으로 취급하지 않는다. 모델에 게시·저장소 쓰기 권한을 직접 주지 않고, 결과의 파일 경로와 줄 번호를 실제 검토한 diff에 대조한 뒤 근거를 갖춘 의견만 앱이 게시한다. 필요한 최소 GitHub App 권한을 사용하고 토큰은 비밀 저장소에서 관리한다.

## 연습과 답

PR에서 `.env`가 `example.txt`로 바뀌었고, synchronize 이벤트가 중복 전달됐다. 어떤 보호를 둘까?

**답:** 이전 경로도 검사하므로 이 파일의 패치 전체를 제외한다. 제출 가능한 다른 패치는 전송 직전에 본문도 검사한다. delivery ID는 동일 이벤트 재전달을 구분하고, 저장소·PR 번호·base/head SHA는 동일한 변경에 리뷰를 중복 게시하는 일을 막는 키로 사용한다.

## 용어

- **webhook**: GitHub에서 발생한 이벤트를 앱에 전달하는 HTTP 알림.
- **diff**: 기준 커밋과 변경 커밋 사이 수정 내용.
- **Octokit**: GitHub API 호출을 위한 클라이언트 라이브러리.
- **idempotency**: 같은 이벤트가 여러 번 와도 부작용을 한 번만 적용하는 성질.

## 원문에서 확인한 범위

- [Probot 애플리케이션 코어와 PR 리뷰 조정기](https://lvynote.blog.csdn.net/article/details/151625699)
