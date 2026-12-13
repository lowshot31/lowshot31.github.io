---
title: "Alembic 아카이브의 장면 트리와 객체 데이터"
description: "파일 컨테이너, 씬 그래프, 객체와 속성을 나눠 3D 데이터를 읽고 쓴다."
stage: alembic-scene-archive
order: 69
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["150021520", "149913447"]
---

# Alembic 아카이브의 장면 트리와 객체 데이터

## 컨테이너·객체·속성

Alembic은 애니메이션 기하, 카메라 등 3D 장면 데이터를 응용프로그램 사이에 교환하기 위한 형식/라이브러리다. 아카이브는 파일 컨테이너이고, 아카이브 안의 객체는 씬 그래프의 계층 노드이며, 속성은 실제 변환·형상·사용자 데이터 같은 값을 담는다.

```text
archive.abc
└── root object
    └── scene group
        ├── table object → transform/geometry attributes
        └── camera object → transform/camera attributes
```

이 구분은 계층을 순회하는 코드와 데이터 샘플을 읽는 코드를 분리하게 한다.

## 입력과 출력 객체

`IArchive`/`IObject`는 읽기, `OArchive`/`OObject`는 쓰기를 나타낸다. 파일을 열 때 `IFactory`가 파일 코어 형식을 판단해 읽을 아카이브를 만든다. 출력은 HDF5 또는 Ogawa처럼 정한 백엔드를 선택해 생성한다. 선택은 라이브러리 빌드 옵션과 도구의 성능·호환성 요구에 좌우된다.

```cpp
Alembic::AbcCoreFactory::IFactory factory;
Alembic::AbcCoreFactory::IFactory::CoreType coreType;
auto archive = factory.getArchive("scene.abc", coreType);
if (!archive.valid()) {
    throw std::runtime_error("Alembic archive could not be opened");
}
auto root = archive.getTop();
```

객체는 부모-자식으로 구성되며, 이름이나 인덱스로 자식을 찾고 전체 경로를 기록할 수 있다. 객체가 있어도 기대한 속성·샘플 데이터가 반드시 있다는 뜻은 아니므로 존재 여부, 타입, 시간 샘플 수를 확인한다.

## 작은 읽기 실습

1. 아카이브가 유효한지 검사한다.
2. 루트의 직접 자식 수를 출력한다.
3. 첫 자식의 이름·전체 경로를 출력한다.
4. 속성을 읽기 전에 schema와 샘플 수를 기록한다.

**정답 체크:** 파일이 없거나 잘못되면 유효성 검사에서 멈추며, 자식 수가 0일 때 `getChild(0)`을 호출하지 않는다. 파일 시스템과 라이브러리 예외를 적절히 처리한다.

## 용어

- **아카이브:** 3D 장면 데이터를 보관하는 Alembic 파일 컨테이너.
- **씬 그래프:** 노드의 부모·자식 관계로 장면을 조직한 계층 구조.
- **객체:** 씬 그래프의 노드.
- **속성:** 객체에 연결된 타입이 있는 데이터 값/샘플.
- **코어 백엔드:** 아카이브의 실제 저장 형식을 읽고 쓰는 구현.

## 원문 출처

- [149913447](https://lvynote.blog.csdn.net/article/details/149913447) — Alembic IArchive/OArchive, factory와 HDF5/Ogawa 개요.
- [150021520](https://lvynote.blog.csdn.net/article/details/150021520) — OObject/IObject 계층, 자식 탐색과 객체 속성 개념.
