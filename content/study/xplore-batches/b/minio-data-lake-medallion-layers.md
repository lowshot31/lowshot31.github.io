---
title: MinIO 데이터 레이크와 Bronze·Silver·Gold 계층
description: S3 호환 오브젝트 저장소를 Spark와 연결하고 원본·정제·분석 데이터 계층을 구분한다.
stage: minio-data-lake-medallion
order: 219
kind: 원문 기반 심화 교재
publish: true
source_ids: [148769838]
coverage_status: authored_from_read_bodies
---

# MinIO 데이터 레이크와 Bronze·Silver·Gold 계층

## 1. 데이터 레이크와 MinIO의 역할

데이터 레이크는 여러 원천에서 온 정형·비정형 데이터를 처음부터 엄격한 테이블로 고정하지 않고 파일 형태로 모으는 저장 계층이다. 이 원문 프로젝트는 Docker 환경에서 MinIO를 실행하고, Spark가 S3 호환 인터페이스(S3A)로 Parquet 파일을 읽고 쓰도록 구성한다. MinIO는 객체 저장소이고 Spark는 분산 데이터 처리 엔진이다. 저장소가 데이터의 의미를 자동 정제해 주지는 않는다.

객체 저장소의 Bucket은 최상위 저장 공간이고 Object는 그 안의 키와 데이터다. 경로처럼 보이는 `year=2025/month=06/day=19`는 일반 파일시스템 디렉터리와 똑같은 구조가 아니라 객체 키의 접두사로 표현될 수 있다. 실제 레이아웃과 파티션 프루닝은 사용 중인 스토리지·파일 포맷·엔진 버전에 따라 확인한다.

## 2. Spark S3A 연결

원문은 Spark 설정에 endpoint, access key, secret key, path-style access와 S3A 파일시스템 구현을 지정하고 `s3a://bucket/key` 경로를 사용한다. 핵심은 Spark 애플리케이션 컨테이너와 MinIO 컨테이너가 같은 Docker 네트워크에 있어 `minio:9000`으로 접근하도록 만드는 것이다.

```python
from pyspark.sql import SparkSession

spark = (
    SparkSession.builder
    .appName("coffee-pipeline")
    .config("spark.hadoop.fs.s3a.endpoint", "http://minio:9000")
    .config("spark.hadoop.fs.s3a.path.style.access", "true")
    .config("spark.hadoop.fs.s3a.impl", "org.apache.hadoop.fs.s3a.S3AFileSystem")
    .getOrCreate()
)

bronze = spark.read.parquet("s3a://bronze-layer/brz.stores")
bronze.printSchema()
```

예제는 연결 개념을 보이는 구성 스케치다. 실제 실행에는 Spark/Hadoop S3A 라이브러리 버전 호환과 인증 설정이 필요하다. access key와 secret key를 코드·저장소에 넣지 말고 Secret 환경 변수나 비밀 저장소에서 주입한다. 원문 Compose 예시의 기본 관리자 계정은 로컬 데모용이며 운영 비밀번호로 재사용하면 안 된다. 실서비스에서는 TLS, 최소 권한 계정, 네트워크 접근 제한, 볼륨 백업과 복구 절차를 추가한다.

## 3. 데이터 계층의 책임

### Bronze: 원천 보존

Bronze는 원천을 가깝게 보존하는 계층이다. 원문은 MySQL 테이블을 Spark JDBC로 읽고 `s3a://bronze-layer/brz.orders` 같은 위치에 Parquet로 쓴다. 날짜 컬럼으로 파티션을 나누면 기간 조건의 분석 작업이 필요한 파일만 읽도록 도울 수 있다. 원문은 `append` 적재 예를 보여 주지만, 같은 날짜 데이터를 다시 넣을 때 중복이 생기는지 반드시 설계해야 한다. watermark, 원천 변경 번호, 멱등 키, 재처리 규칙을 먼저 결정한다.

```python
from pyspark.sql.functions import year, month, dayofmonth, col

orders = read_mysql_table(spark, "orders")  # 접속 설정은 비밀 값으로 주입
bronze_orders = (
    orders.withColumn("year", year(col("created_at")))
          .withColumn("month", month(col("created_at")))
          .withColumn("day", dayofmonth(col("created_at")))
)
bronze_orders.write.mode("append").partitionBy(
    "year", "month", "day"
).parquet("s3a://bronze-layer/brz.orders")
```

### Silver: 정제·표준화

Silver는 결측·형식 오류를 처리하고 이름과 타입을 일관되게 바꾼 데이터를 둔다. 원문은 도시 문자열의 캐리지 리턴을 정리하고 필요한 열을 골라 새 이름으로 쓰는 사례를 든다. Silver에서는 규칙을 문서화하고, 입력 행 수·오류 행 수·고유 키·NULL 비율을 기록해야 재처리를 검증할 수 있다. 원문 코드의 overwrite는 전체 경로를 덮을 수 있으므로 파티션 단위 overwrite인지 전체 재작성인지 분명히 한다.

```python
from pyspark.sql.functions import expr

stores = spark.read.parquet("s3a://bronze-layer/brz.stores")
silver_stores = (
    stores.withColumn("city", expr("regexp_replace(city, '\\\\r$', '')"))
          .selectExpr("id AS store_id", "name AS store_name", "city", "updated_at")
)
silver_stores.write.mode("overwrite").parquet("s3a://silver-layer/slv.stores")
```

### Gold: 소비에 맞춘 모델

Gold는 BI나 애플리케이션에서 바로 소비하도록 업무 규칙을 반영해 집계·모델링한다. 원문은 주문 사실 데이터와 상품·매장 차원을 결합해 `fact_orders`와 차원 테이블을 만드는 예를 제시한다. 사실 테이블에는 측정값과 차원 키가, 차원 테이블에는 분석 기준이 놓인다. Broadcast join은 작은 차원을 모든 실행자에 배포할 수 있을 때만 적합하며, 크기·메모리와 Spark 실행 계획을 확인해야 한다. Delta Lake 같은 트랜잭션 포맷은 기능·커밋 프로토콜·엔진 호환을 확인한 뒤 선택한다.

## 4. 실습과 검증

1. 로컬 MinIO와 Spark를 테스트용 Compose 네트워크에 올린다.
2. 관리자 계정 대신 별도 최소 권한 사용자를 만든다.
3. 작은 CSV/DB 데이터를 Bronze Parquet로 적재한다.
4. 날짜 파티션 경로와 Spark schema를 확인한다.
5. Silver 정제 규칙을 적용하고 행 수·NULL·중복 키를 비교한다.
6. Gold 집계 결과를 독립 SQL/Python 계산과 대조한다.
7. 같은 원천 데이터를 재실행해 중복이나 덮어쓰기 범위를 확인한다.

연습: Bronze에 같은 하루 데이터를 두 번 재처리할 수 있다. 단순 append가 왜 위험한가? 재실행 안전성을 만들 방법을 두 가지 적어라.

정답: 같은 행이 중복 기록될 수 있다. 원천 변경 워터마크로 처리 구간을 고정하고 구간 교체(파티션 overwrite)를 하거나, 고유 키 기반 merge/upsert를 지원하는 테이블 포맷을 쓰는 방법 등이 있다. 어떤 전략이든 원천의 지연 도착·수정 데이터까지 고려해야 한다.

## 용어

- **Object Storage**: 객체 키와 데이터를 저장하는 서비스.
- **S3A**: Hadoop 계열에서 S3 호환 저장소에 접근하는 파일시스템 커넥터.
- **Bronze / Silver / Gold**: 원천 보존 / 정제 표준화 / 소비·분석용 모델 계층.
- **파티션**: 열 값을 경로 단위로 나눠 저장하는 방식.
- **멱등성**: 같은 입력 작업을 다시 실행해도 의도치 않은 결과가 중복되지 않는 성질.

## 원문

- [148769838 — MinIO 저장소와 데이터 계층](https://lvynote.blog.csdn.net/article/details/148769838)
- [148763039 — MySQL 원천과 Spark 처리](https://lvynote.blog.csdn.net/article/details/148763039)
- [148771586 — Airflow·PyDeequ 품질 검사](https://lvynote.blog.csdn.net/article/details/148771586)
