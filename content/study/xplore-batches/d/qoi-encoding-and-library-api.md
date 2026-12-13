---
title: "QOI의 픽셀 압축 명령과 읽기·쓰기 API"
description: "반복 픽셀·차이값 코딩과 encode/decode·파일 I/O 계층을 예제로 익힌다."
stage: qoi-encoding-and-library-api
order: 70
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["149462359", "149452715", "149452252", "149451963"]
---

# QOI의 픽셀 압축 명령과 읽기·쓰기 API

## 파일 헤더와 메타데이터, 메모리 API

QOI 본문 앞부분은 14바이트 헤더로 시작한다. 4바이트 매직값 `qoif`, 32비트 너비와 높이, 채널 수(3 또는 4), 색 공간 표식이 차례로 들어간다. 본문은 픽셀별 명령 청크로 이어지고 마지막에는 `00 00 00 00 00 00 00 01` 종료 표식이 붙는다. 이 구조 덕분에 디코더는 이미지 속성을 먼저 확인하고 각 픽셀 명령을 순차적으로 처리할 수 있다.

`qoi_desc`는 파일 헤더와 라이브러리 사이의 메타데이터 계약이다. 인코더는 너비·높이·채널·색 공간을 받아 픽셀 버퍼를 QOI 바이트로 만들고, 디코더는 헤더에서 값을 읽어 기술한 메타데이터와 픽셀 데이터를 함께 돌려준다. 파일을 직접 저장하는 `qoi_write`/`qoi_read`는 이 메모리 API를 감싼 I/O 계층이다. 메모리 API는 네트워크나 자체 저장소에 붙이기 쉽고, 파일 API는 일반적인 로컬 파일 변환에 편리하다.

### 사용 흐름을 의사 코드로 따라가기

```c
qoi_desc desc = { .width = 2, .height = 1,
                  .channels = 3, .colorspace = QOI_SRGB };
unsigned char pixels[] = { 255, 0, 0, 255, 0, 0 }; // 빨강 두 픽셀
int encoded_len = 0;
void *encoded = qoi_encode(pixels, &desc, &encoded_len);

qoi_desc decoded_desc;
void *decoded = qoi_decode(encoded, encoded_len, &decoded_desc, 0);
/* decoded_desc와 decoded 픽셀을 검증한 뒤 각 버퍼를 라이브러리 규약대로 해제 */
```

실제 사용 시에는 입력 버퍼 길이가 `width * height * channels`와 일치하는지, 정수 곱셈이 오버플로하지 않는지, 디코더가 실패해 `NULL`을 돌려주지 않았는지 확인해야 한다. 알 수 없는 파일을 처리한다면 크기와 채널 수에 상한도 둔다. 원문 API 설명의 핵심은 호출 시그니처 암기가 아니라 **메타데이터·픽셀 버퍼·파일 바이트의 소유권과 변환 경계를 분리하는 것**이다.

**확인 문제.** 320×200 RGBA 이미지의 원시 픽셀 버퍼 길이는 몇 바이트인가? `qoi_read`를 선택하면 편리한 경우는?

**정답.** `320 × 200 × 4 = 256,000`바이트다. 파일 경로에서 바로 읽어 들여 디코드하고 싶을 때 파일 I/O 편의 함수가 적합하다. 메모리 API는 이미 메모리에 있는 네트워크 페이로드를 처리할 때 유리하다.

## 픽셀 상태 기반 인코딩

QOI는 현재 픽셀과 직전 픽셀, 최근 색상 인덱스 표 같은 상태를 유지하며 픽셀 스트림을 인코딩한다. 같은 픽셀이 연속되면 매번 RGB 값을 쓰는 대신 `QOI_OP_RUN`으로 반복 길이를 기록한다. 작은 채널 변화에는 `QOI_OP_DIFF`, 녹색 차이를 기준으로 비교적 작은 변화량을 표현할 때 `QOI_OP_LUMA`를 쓸 수 있다. 표현 범위를 벗어나면 RGB/RGBA 명령으로 돌아간다.

명령 식별 비트와 payload 비트가 정해져 있으므로 인코더와 디코더는 같은 명세를 따라야 한다. run 길이 필드가 저장하는 값과 실제 반복 횟수가 `+1` 차이로 매핑되는 등 off-by-one 오류가 흔하다. 정확한 최댓값과 종료 표식 예약값은 사용하는 QOI 명세/구현을 기준으로 검증한다.

```text
직전 RGBA와 동일 → RUN 길이 누적, 최대치면 출력
RGBA가 다름 → 대기 중인 RUN을 먼저 출력
  해당 인덱스에 정확히 같은 RGBA가 있으면 → INDEX
  인덱스가 다르고 알파가 바뀌었으면 → RGBA
  알파가 같고 차이를 표현할 수 있으면 → DIFF 또는 LUMA
  그 밖의 알파가 같은 변화 → RGB
입력 끝 → 남은 RUN을 출력하고 종료 표식 기록
```

픽셀 인덱스 비교에도 알파를 포함한다. `DIFF`, `LUMA`, `RGB`는 직전 알파를 유지한다. [QOI 명세](https://qoiformat.org/qoi-specification.pdf)

## 메모리 API와 파일 API

`qoi_encode`/`qoi_decode`는 메모리 버퍼 변환을 담당하고, `qoi_write`/`qoi_read`는 파일 입출력을 포함한다. 반환 포인터의 소유권과 길이, `qoi_desc`의 너비·높이·채널·색 공간을 확인하고, 더 이상 사용하지 않으면 해당 API 규칙에 맞춰 해제한다.

```c
qoi_desc desc = {
    .width = width, .height = height,
    .channels = 4, .colorspace = QOI_SRGB
};
int encoded_len = 0;
void *encoded = qoi_encode(rgba_pixels, &desc, &encoded_len);
if (!encoded) return 1;
/* encoded[0..encoded_len] 전송 또는 저장 */
QOI_FREE(encoded);
```

이 코드는 API 사용 흐름을 설명한다. 인코딩 입력 버퍼의 실제 크기와 채널 순서, 반환값·할당자 조합은 원본 라이브러리 헤더에 맞춘다.

## 테스트할 불변식

- 인코딩 후 디코딩한 픽셀은 원본 픽셀과 동일해야 한다(무손실).
- run 길이 1, 최대치 직전/최대치, 다음 색 변경, 마지막 픽셀을 테스트한다.
- RGB와 RGBA, 알파 변화, 이미지 종료 마커를 검사한다.
- 임의 바이트와 잘린 입력은 오류 반환으로 처리하고 버퍼 밖 읽기를 하지 않아야 한다.

## 연습과 답

같은 불투명 RGBA 픽셀 `(10,20,30,255)`이 연속 20개라면 왜 매번 네 채널을 쓰지 않는가?

**답:** 동일 픽셀 반복 상태를 유지하고 짧은 run 명령 하나로 반복 길이를 표현할 수 있어 데이터량을 줄인다. 다만 코덱의 run 상한을 넘으면 여러 run 명령으로 나눠야 한다.

## 용어

- **RLE:** 같은 값의 연속 반복을 값과 길이로 표현하는 압축.
- **차분 코딩:** 이전 값 대비 변화량을 기록하는 방식.
- **채널:** 픽셀의 색/투명도 구성 성분.
- **무손실:** 디코딩 결과가 원본 데이터와 정확히 같은 성질.

## 원문 출처

- [149462359](https://lvynote.blog.csdn.net/article/details/149462359) — QOI RUN·DIFF·LUMA 명령과 상태 기반 인코딩/디코딩.
- [149452715](https://lvynote.blog.csdn.net/article/details/149452715) — qoi_encode/decode와 파일 read/write API 및 메모리 해제.
