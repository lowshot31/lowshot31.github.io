---
title: "공간 검색과 게임 프로토타입: R-tree·쿼드트리·CMake·SDL"
description: "다차원 경계 인덱스와 격자 분할을 구분하고 작은 C++ 게임 빌드를 재현한다."
stage: searching-and-spatial-indexes
order: 75
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["153344982", "146242910", "150950957"]
---

# 공간 검색과 게임 프로토타입: R-tree·쿼드트리·CMake·SDL

2차원 좌표 데이터가 커지면 모든 객체를 일일이 검사하는 대신 공간 인덱스로 후보를 줄일 수 있다. R-tree와 쿼드트리는 분할 단위가 다르다.

## R-tree의 최소 경계 사각형

R-tree 노드는 각 하위 객체/노드를 포함하는 MBR(Minimum Bounding Rectangle)을 저장한다. 점 또는 영역 검색은 루트부터 질의 영역과 겹치는 MBR만 따라간다. MBR이 서로 겹칠 수 있어 여러 자식을 탐색하는 경우가 생긴다. 삭제 시에는 후보 리프를 찾고, 노드가 최소 점유량 아래로 떨어지면 재삽입/병합 등의 균형 복구를 해야 한다.

```python
def search(node, query):
    for entry in node.entries:
        if overlaps(entry.mbr, query):
            if node.is_leaf:
                yield entry.object
            else:
                yield from search(entry.child, query)
```

원문 질문의 핵심은 “완전히 포함되는 MBR만 찾으면 되는가?”다. 범위 검색에서는 겹침 검사가 일반적이며, 특정 객체 키를 삭제할 때에도 중첩된 후보를 좁힌 뒤 실제 객체 식별자를 확인해야 한다. 단순 포함만으로 가지를 버리면 실제 대상이 있는 후보를 놓칠 수 있다.

## 쿼드트리와 게임 격자

쿼드트리는 정사각형 격자를 네 자식으로 나누며 동일한 값이 모인 영역을 리프로 압축한다. 맵 타일의 균일 영역 표현에는 맞지만, 도로 선분이나 임의 크기 다각형의 MBR 검색은 R-tree처럼 객체 경계를 인덱싱하는 방식이 편하다. 실제 탐색량은 공간 분포와 겹침 정도에 달려 있다.

## SDL 프로젝트 빌드의 최소 재현

원문은 CMake가 플랫폼별 라이브러리 검색과 실행 파일 연결을 맡고 SDL이 창/입력을 담당하는 학습 흐름을 기록한다. 디버그/릴리스 바이너리 출력을 소스 디렉터리로 강제하면 빌드 산출물과 소스가 섞이므로 별도 build 디렉터리와 generator별 설정을 쓰는 편이 안전하다.

```cmake
cmake_minimum_required(VERSION 3.20)
project(tiny_game LANGUAGES CXX)
find_package(SDL3 CONFIG REQUIRED)
add_executable(tiny_game src/main.cpp)
target_link_libraries(tiny_game PRIVATE SDL3::SDL3)
```

`cmake -S . -B build`로 구성하고 `cmake --build build --config Debug`로 빌드한다. 설치된 SDL3 패키지 설정을 못 찾는다면 의존성 설치 경로와 CMake package 설정부터 점검한다.

### 복습

R-tree는 불규칙 객체의 MBR/공간 질의에, 쿼드트리는 균일 격자의 재귀 분할에 적합하다. 어느 쪽도 무조건 빠르지 않으므로 실제 데이터의 중첩률과 질의 유형을 측정한다.
