---
title: "커피 판매 데이터 파이프라인: MySQL·Spark·Airflow·Kafka"
description: MySQL 원천에서 Bronze/Silver/Gold 레이어까지 배치 처리하고 Kafka·Redis 실시간 경로와 품질 검사를 연결한다.
stage: data-engineering
order: 215
kind: 원문 기반 심화 교재
publish: true
source_ids: [143606867, 148763039, 148771586, 148774479]
coverage_status: authored_from_read_bodies
---

# 커피 판매 데이터 파이프라인: MySQL·Spark·Airflow·Kafka

## 먼저 병목을 보고 아키텍처를 선택한다

원문 시리즈는 쇼핑몰/커피숍 예제로 단일 서버 → 애플리케이션과 DB 분리 → 앱 복제와 로드밸런서 → DB 읽기 복제·캐시 → 분산 저장·서비스 분리·컨테이너 오케스트레이션이라는 전형적 확장 방향을 소개한다. 이 순서는 모든 서비스에 적용해야 하는 체크리스트가 아니다. 관측된 병목과 가용성 목표에 맞춰 확장하며, 각 계층 추가가 운영·데이터 일관성 복잡도를 높인다는 점을 함께 고려한다.

## 배치 경로: OLTP에서 Bronze/Silver/Gold로

예시 파이프라인은 MySQL을 원천 시스템으로 사용한다. `orders`, `order_details`, `stores`, `products`, `product_category`, `payment_method` 같은 테이블에 판매 사실과 조회용 차원 정보를 저장한다. Spark의 JDBC reader가 MySQL에서 테이블을 DataFrame으로 읽고, Parquet 데이터로 MinIO의 S3 호환 버킷에 기록하는 구조다.

이 코드는 전체 주문을 기준일마다 한 벌씩 저장하는 예시다. `logical_extract_day`는 스케줄러가 같은 배치의 재시도에도 동일하게 전달하는 날짜다.

```python
from datetime import date

extract_day = date.fromisoformat(logical_extract_day).isoformat()
snapshot_path = f"s3a://bronze/orders/extract_day={extract_day}"

orders = (spark.read.format("jdbc")
    .option("url", jdbc_url)
    .option("dbtable", "orders")
    .option("user", db_user)
    .option("password", db_password)
    .option("driver", "com.mysql.cj.jdbc.Driver")
    .load())

orders.write.mode("overwrite").parquet(snapshot_path)
# 이 스냅샷을 쓰고 검증한 작업이 끝난 뒤 Silver 단계에서 읽는다.
silver_input = spark.read.parquet(snapshot_path)
```

같은 기준일을 재실행하면 그 날짜의 경로만 교체하므로 과거 주문이 같은 스냅샷에 계속 추가되지 않는다. 다른 날짜의 전체 스냅샷에도 같은 주문이 들어갈 수 있으므로 Silver는 해당 실행이 선택한 경로 한 곳을 읽는다. 기준일은 배치 식별자다. 재실행 사이 원천이 바뀌어도 동일한 값을 재현해야 한다면 원천 스냅샷을 고정한다.

위 코드에서는 동일 경로에 한 번에 한 작업만 쓰도록 스케줄을 제어하고, 쓰기와 검증이 성공한 뒤 후속 작업을 시작한다. 동시 독자가 있어야 하는 실제 서비스에서는 시도별 임시 경로에 쓰고 검증이 끝난 경로만 게시하는 방식도 고려한다. JDBC 자격 증명은 비밀 저장소에서 주입한다. 원천 전체 읽기가 부담이 되면 추출 구간과 주문 키를 명시한 증분 적재를 설계한다.

- **Bronze**: 원천에 가까운 추출 데이터를 보존한다.
- **Silver**: 데이터 형식·품질·관계를 정제한다.
- **Gold**: 분석/리포트에 맞춘 사실·차원 집합을 제공한다.

## Airflow DAG로 실행 순서를 명시한다

Airflow는 Python DAG로 스케줄과 작업 의존성을 정의한다. 원문은 MySQL → Spark Bronze 적재 → 품질 검사 → Silver 변환 → 재검사 → Gold 차원/팩트 생성 순서를 보여 준다.

```python
bronze_load >> bronze_check
bronze_check >> [silver_dim, silver_fact]
[silver_dim, silver_fact] >> silver_check >> gold_build
```

DAG는 흐름 순서를 정의하고 실제 처리 코드는 Spark job이 담당한다. `depends_on`과 같이 단순히 프로세스가 시작됐다는 상태와 데이터베이스가 실제 요청을 받을 준비가 됐다는 상태는 다르다. 재시도·중복 실행·catchup·실패 알림과 멱등성을 설계한다.

원문은 PyDeequ를 이용해 제품 ID 완전성, 단가의 최소값과 같은 품질 조건을 선언하고 실패 시 후속 단계를 중단하는 예를 든다. 테스트에는 null·중복·범위 밖 값뿐 아니라 예상 스키마 변경과 입력 행 수 급변도 포함할 수 있다. 오류 결과를 Airflow 상태·로그와 연결해 원인과 영향 데이터를 확인한다.

## 실시간 경로: CDC + Kafka + Redis

매일 실행되는 배치는 수 시간 지연을 허용하는 보고에 적합하지만, 즉시 추천·이상 거래 경보에는 별도의 이벤트 경로가 유용하다. 원문은 Debezium이 MySQL binlog를 CDC 이벤트로 Kafka topic에 기록하고 소비자 그룹이 주문 이벤트를 처리하며 Redis에서 사용자 등급/상품 정보를 조회하는 예를 제시한다.

Kafka의 토픽은 이벤트를 분류하고, 파티션은 병렬 처리 단위를 제공한다. 소비자 그룹은 여러 소비자에 파티션을 할당한다. Redis는 사용자·상품 조회용 캐시와 짧은 수명의 상태를 맡을 수 있다.

주문 집계에 결과를 반영한 뒤 해당 위치의 다음 오프셋을 커밋한다. 집계가 이미 저장됐지만 오프셋을 커밋하기 전에 소비자가 종료되면 같은 주문 이벤트를 다시 받는다. 이벤트 ID에 고유 제약을 두고, 처리 기록과 집계 변경을 같은 데이터베이스 트랜잭션으로 저장하면 재수신한 이벤트는 집계에 다시 더해지지 않는다. 생산 측의 트랜잭셔널 아웃박스는 업무 변경과 발행할 이벤트의 기록을 한 트랜잭션으로 저장한다. 소비 측에서는 별도로 중복을 처리한다.

## 두 경로를 붙일 때 주의할 점

- 배치와 스트림의 같은 레코드가 겹칠 수 있다. 키와 이벤트 시간 기준으로 중복/순서를 정의한다.
- Kafka의 수백만 메시지/초, 500ms, Redis QPS, 80% 절감 등 원문 수치는 실측 근거가 제시되지 않은 주장이다. 그대로 성능 보장으로 쓰지 않는다.
- Docker Compose 예시는 개발용 시작점이다. Kafka listener·복제 수·스토리지·자격 증명·백업을 운영 환경에 그대로 복사하지 않는다.
- Redis 데이터가 영속 DB의 원본인지 캐시인지, 손실 시 어떻게 복구할지 정한다.

## 연습과 답

1. 데이터 품질 검사 실패 뒤 Gold 테이블 생성을 진행해도 되는가?
2. Kafka consumer가 처리 전에 offset을 자동 commit하면 어떤 문제가 생길 수 있는가?
3. 두 날짜의 전체 주문 스냅샷에 주문 10번이 각각 있다. 오늘 실행은 어느 경로를 읽어야 하는가?
4. 집계 저장 후 오프셋 커밋 전에 소비자가 종료됐다. 다시 받은 이벤트가 집계에 두 번 반영되지 않게 하려면?

**정답** 1) 품질 기준과 업무 정책에 따라 중단·격리·승인 절차를 정한다. 2) 처리 중 실패했는데 오프셋은 이미 이동해 메시지를 다시 받지 못할 수 있다. 3) 오늘 실행이 선택하고 검증한 스냅샷 한 곳을 읽는다. 두 경로를 합치면 같은 주문을 두 번 셀 수 있다. 4) 처리한 이벤트 ID와 집계 변경을 같은 트랜잭션에서 기록하고, 이미 있는 이벤트 ID는 건너뛴다.

## 용어

- **ETL**: 데이터를 추출·변환·적재하는 배치 처리 흐름.
- **CDC**: 데이터베이스 변경 로그를 바탕으로 변경 이벤트를 전달하는 방식.
- **DAG**: 방향성 있고 순환이 없는 작업 의존 그래프.
- **DataFrame**: Spark의 분산 테이블형 데이터 구조.
- **Watermark**: 증분 추출에서 어디까지 처리했는지 기록하는 진행 기준.
- **Offset**: Kafka 파티션에서 소비자가 읽은 위치.

## 원문 출처

- [143606867 — 데이터 규모에 따른 애플리케이션 아키텍처 변화 개요](https://lvynote.blog.csdn.net/article/details/143606867)
- [148763039 — 커피 판매 파이프라인의 MySQL·Spark 소스/처리 경로](https://lvynote.blog.csdn.net/article/details/148763039)
- [148771586 — Airflow DAG와 PyDeequ 품질 검사](https://lvynote.blog.csdn.net/article/details/148771586)
- [148774479 — Kafka CDC·Redis 실시간 추천과 Compose 구성](https://lvynote.blog.csdn.net/article/details/148774479)
