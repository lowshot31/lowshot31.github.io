---
title: 작은 프로그램에서 시작하는 개발 기초
description: 파일을 읽고 검증하고, 오류를 남기는 프로그램을 직접 만든다.
stage: foundation
order: 1
kind: 한국어 학습 해설과 실습
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study]
parent: "[[01. Projects/X-Plore/X-Plore MOC]]"
created: 2026-12-06
---

# 작은 프로그램에서 시작하는 개발 기초

자료를 읽었다는 것과 프로그램을 고칠 수 있다는 것은 다릅니다. 처음에는 입력을 하나 받고, 조건에 따라 처리하고, 결과를 파일로 남기는 작은 프로그램을 끝내는 편이 좋습니다. 이 글의 실습은 X-Plore의 Python·Git·자료구조 주제를 연결해 새로 작성했습니다.

## 파일에서 결과까지

지출 내역을 정리한다고 생각해 봅시다. CSV의 각 행에는 분류와 금액이 있습니다. 정상적인 행은 분류별 합계에 더하고, 잘못된 행은 오류 목록에 넣습니다. 한 행이 잘못됐다고 파일 전체의 처리를 중단하지 않는 것이 이번 프로그램의 정책입니다.

```text
CSV 파일 → 행 읽기 → 금액 검증 ─ 정상 → 분류별 합계
                            └ 오류 → 행 번호와 사유
                                   ↓
                           JSON 결과와 오류 기록
```

입력, 처리, 출력을 나누면 문제가 발생한 곳을 찾기 쉬워집니다. 합계 계산 함수는 파일 이름을 몰라도 되고, 파일 저장 함수는 어떤 지출 분류가 있는지 몰라도 됩니다. 분리는 파일을 많이 만드는 일이 아니라 각 함수의 책임을 작게 만드는 일입니다.

## 실행해 보는 예제

다음 코드는 Python 표준 라이브러리만 사용합니다. 금액은 소수점이 없는 원 단위 정수로 제한합니다. `int()`에 전달할 수 없는 값, 빈 분류, 음수 금액은 오류로 기록합니다.

```python
import csv
import json
from collections import defaultdict
from io import StringIO

def summarize(text):
    totals = defaultdict(int)
    errors = []
    reader = csv.DictReader(StringIO(text))
    if reader.fieldnames != ["category", "amount"]:
        raise ValueError("헤더는 category,amount여야 합니다")
    for line, row in enumerate(reader, start=2):
        try:
            category = (row.get("category") or "").strip()
            amount = int(row.get("amount") or "")
            if not category or amount < 0:
                raise ValueError("분류와 금액을 확인하세요")
        except (TypeError, ValueError) as exc:
            errors.append({"line": line, "reason": str(exc)})
            continue
        totals[category] += amount
    return {"totals": dict(totals), "errors": errors}

sample = "category,amount\n식비,8000\n교통,1500\n식비,7000\n교통,잘못된값\n"
result = summarize(sample)
assert result["totals"] == {"식비": 15000, "교통": 1500}
assert result["errors"][0]["line"] == 5
print(json.dumps(result, ensure_ascii=False, indent=2))
```

`defaultdict(int)`는 처음 등장하는 분류의 합계를 0으로 시작합니다. 행이 n개라면 각 행을 한 번 방문하므로 이 계산의 시간 복잡도는 O(n)입니다. 합계에는 서로 다른 분류 수만큼, 오류 목록에는 잘못된 행 수만큼의 공간이 필요합니다.

## 결과를 검증하는 순서

정상 입력만 시험하면 예외 처리의 의미를 확인하기 어렵습니다. 헤더만 있는 파일, 잘못된 헤더, 빈 금액, 음수, 동일한 행 두 개를 넣어 보세요. 이 예제는 같은 행이 두 번 오면 두 번 더합니다. 중복 제거가 필요하다면 거래 ID처럼 동일한 사건을 구별할 기준을 먼저 정해야 합니다. 행의 내용이 같다는 이유만으로 실제 거래까지 같다고 판단하면 안 됩니다.

검증을 통과한 뒤에 `Path.read_text()`와 `Path.write_text()`를 연결합니다. 계산 함수가 완성되기 전에 파일 경로, CLI 옵션, 데이터베이스를 한꺼번에 추가하면 실패 원인을 분리하기 어렵습니다.

## Git으로 바뀐 이유를 남기기

Git은 완성한 파일을 업로드하는 도구이면서, 변경 이유를 기록하는 도구입니다. 먼저 정상 입력을 처리하는 버전을 커밋하고, 다음 커밋에서 잘못된 행을 기록하도록 바꿉니다. `git diff`에서는 오류 처리를 추가하기 위해 실제로 바꾼 조건과 함수만 보여야 합니다.

```bash
git diff
git add expense.py
git commit -m "Record malformed expense rows without stopping valid rows"
git log --oneline -3
```

가상 환경은 프로젝트별 의존성을 나누고, 의존성 버전 고정은 다른 환경에서 같은 조건으로 실행하기 위한 것입니다. 이 실습에는 외부 패키지가 없으므로 설치 목록을 억지로 만들 필요가 없습니다. 이후 패키지를 추가할 때 실행 버전과 설치 명령을 README에 기록합니다.

## 완료 기준

- [ ] 새 파일에 코드를 옮겨 실행하고 합계와 오류 행 번호를 확인했다.
- [ ] 중복 행을 어떻게 처리할지 말로 설명할 수 있다.
- [ ] 정상 처리와 오류 기록을 각각 수정한 커밋을 남겼다.
- [ ] O(n)이 되는 이유를 반복문과 연결해 설명할 수 있다.

다음 글에서는 이 계산을 HTTP 요청으로 호출하고 저장하는 방법을 다룹니다.

## 출처와 작성 범위

학습 주제는 [X-Plore의 Python·Git·자료구조 분류](https://github.com/lvy010/X-Plore/tree/d45d18d05ac57df4050e87bbc1f5eeeb227c27c8)를 참고했습니다. 본문의 설명과 코드는 이 블로그에서 작성한 실습이며 외부 CSDN 글의 번역본이 아닙니다. 언어 세부 규칙은 [Python 공식 튜토리얼](https://docs.python.org/ko/3/tutorial/)에서 확인할 수 있습니다.
