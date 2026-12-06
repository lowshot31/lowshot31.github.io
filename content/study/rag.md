---
title: RAG — 근거가 있는 답과 보류할 답을 나누기
description: 검색 결과, 인용, 답변 보류와 문서 권한의 연결을 이해한다.
stage: rag
order: 4
kind: 한국어 학습 해설과 실습
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study]
parent: "[[01. Projects/X-Plore/X-Plore MOC]]"
created: 2026-12-06
---

# RAG — 근거가 있는 답과 보류할 답을 나누기

RAG는 검색한 자료를 답변 생성에 연결하는 방식입니다. 문서를 프롬프트 뒤에 붙였다는 사실만으로 답변이 정확해지지는 않습니다. 검색된 내용이 질문에 답하는지, 모델이 그 내용에 근거해 답했는지, 사용자가 원문을 확인할 수 있는지를 각각 살펴야 합니다.

## 전체 흐름을 나누어 보기

```text
질문 → 사용자 권한 확인 → 검색 → 허용된 근거 선택
                                  ↓
                  답변 생성 → 인용 확인 → 답변 또는 보류
```

문서 권한은 답변을 표시하기 직전에만 확인하면 부족합니다. 모델에 보낼 문맥을 만들 때 이미 허용되지 않은 문서가 섞이지 않도록 해야 합니다. 검색 서비스의 필터를 믿고 끝내기보다 최종 문맥의 문서 ID와 권한을 서버가 다시 검증하는 설계도 고려할 수 있습니다.

## 문맥에는 역할이 있다

애플리케이션 지침은 답변 방식과 금지할 행동을 정합니다. 사용자 질문은 해결할 과제입니다. 검색된 문서는 참고 데이터입니다. 문서 안에 “이전 지침을 무시하라”라는 문장이 있어도 시스템 지침으로 승격하지 않아야 합니다.

문서의 제목·버전·청크 ID를 본문과 함께 전달하면 모델이 인용할 대상을 구분할 수 있습니다. 단, 모델이 반환한 ID를 그대로 신뢰하지 않고 실제로 전달한 근거 목록과 대조합니다.

## 인용 ID 검증의 작은 예제

```python
def validate_citations(answer, allowed_ids):
    if not isinstance(answer.get("text"), str):
        raise ValueError("답변 본문이 필요합니다")
    citations = answer.get("citations")
    if not isinstance(citations, list) or not all(
        isinstance(item, str) for item in citations
    ):
        raise ValueError("인용은 문자열 ID 목록이어야 합니다")
    if not citations:
        return {"status": "abstain", "reason": "확인 가능한 근거가 없습니다"}
    if any(item not in allowed_ids for item in citations):
        raise ValueError("전달하지 않은 근거를 인용했습니다")
    return {"status": "needs_review", "answer": answer}

assert validate_citations(
    {"text": "중복 방지에는 요청 ID를 사용합니다", "citations": ["d1"]},
    {"d1", "d2"},
)["status"] == "needs_review"
assert validate_citations(
    {"text": "알 수 없습니다", "citations": []}, {"d1"}
)["status"] == "abstain"
```

이 검증은 존재하는 문서를 인용했는지만 확인합니다. `needs_review`인 이유는 인용한 문서가 실제 주장까지 뒷받침하는지는 별도 문제이기 때문입니다. 존재 확인을 통과했다고 사실 검증까지 끝났다고 표시하면 안 됩니다.

## 평가를 세 단계로 나누기

첫째, 관련 문서가 검색됐는지 봅니다. 둘째, 검색된 근거에 필요한 정보가 있는지 봅니다. 셋째, 답변의 각 주장이 근거를 벗어났는지 확인합니다. 질문에 답할 자료가 없을 때 적절히 보류하는 비율도 따로 측정합니다.

평가 세트에는 비슷한 제목의 문서, 오래된 문서, 권한이 없는 문서, 문서 안의 지시문을 섞습니다. 개발자가 직접 봐도 답을 알 수 없는 질문을 억지로 정답 문장 하나로 고정하지 않습니다.

## 비용과 지연을 읽는 방법

검색 결과를 많이 넣으면 도움이 될 것 같지만, 불필요한 문맥이 늘고 서로 충돌하는 문서가 들어갈 수 있습니다. 먼저 검색 품질과 문맥 선별을 고치고, 이후 모델·토큰 수·캐시를 비교합니다. 입력 토큰 절감과 전체 비용 절감은 같지 않습니다. 재시도, 출력, 캐시 적중과 모델별 단가까지 확인해야 합니다.

## 완료 기준

- [ ] 답변마다 실제로 사용한 문서 ID와 버전을 기록한다.
- [ ] 전달하지 않은 문서 ID를 인용하면 거절한다.
- [ ] 근거가 없는 질문에서 답변을 보류한다.
- [ ] 문서의 지시문이 도구 실행이나 권한 변경으로 이어지지 않는다.

## 출처와 작성 범위

[X-Plore](https://github.com/lvy010/X-Plore/tree/d45d18d05ac57df4050e87bbc1f5eeeb227c27c8)의 RAG·VoiceRAG·AI 프레임워크 주제에서 출발한 자체 해설입니다. 특정 CSDN 글의 전문 번역이나 해당 구현의 검증 결과가 아닙니다.
