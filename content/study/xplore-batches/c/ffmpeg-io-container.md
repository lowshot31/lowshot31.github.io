---
title: "FFmpeg I/O와 컨테이너 계층: 바이트에서 미디어 스트림까지"
description: "AVIOContext·프로토콜과 libavformat의 mux/demux 흐름을 분리해 미디어 재포장을 이해한다."
stage: ffmpeg-io-container
order: 100
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["149451181", "149469173"]
---

# FFmpeg I/O와 컨테이너 계층: 바이트에서 미디어 스트림까지

FFmpeg는 여러 단계를 가진 멀티미디어 프레임워크다. I/O 계층은 파일·네트워크·장치에서 바이트를 읽고 쓰고, libavformat은 바이트를 컨테이너로 해석해 audio/video/subtitle stream과 metadata, packet 경계를 다룬다. 코덱 계층은 packet의 압축 내용과 frame을 처리한다. 이 구분은 재생·변환 코드의 책임을 이해하는 기본 지도다.

## 학습 목표

- AVIO 입력과 컨테이너 해석의 차이를 설명한다.
- demux와 mux, packet과 frame을 구별한다.
- stream copy remux 과정을 나열한다.
- FFmpeg API에서 자원 해제와 타임스탬프 변환이 필요한 이유를 안다.

## 1. AVIOContext는 바이트 접근을 추상화한다

`AVIOContext`는 버퍼링된 입출력 인터페이스를 제공한다. 아래의 URLProtocol 구현은 file, HTTP, RTMP 같은 실제 자원 접근을 맡는다. 애플리케이션은 로컬 파일과 네트워크 입력마다 별개의 파이프 코드를 작성하지 않고 공통 I/O 추상화를 사용할 수 있다. Custom I/O에서는 callback, opaque 사용자 데이터와 buffer 수명 관리가 필요하다.

```text
파일 / HTTP
       ↓ protocol 구현
    AVIOContext  -- 바이트 I/O
       ↓
 libavformat -- 컨테이너 / stream / packet
       ↓
 libavcodec -- 압축 packet ↔ 원시 frame
```

카메라 입력은 장치 모듈이 직접 패킷을 공급하는 등 위와 다른 경로를 사용할 수 있다. 헤더 없는 raw video에는 픽셀 포맷과 크기를 명시한다. 스트림 URL을 처리할 때 timeout·재시도·인증 정보를 별도 관리한다.

## 2. Demux와 mux

입력 처리에서 `avformat_open_input`은 포맷을 찾고 `AVFormatContext`를 만든다. `avformat_find_stream_info`는 각 스트림의 codec parameter, resolution, sample rate 등을 읽는다. `av_read_frame`은 압축 패킷을 하나씩 읽는다. 인코딩한다면 decoder가 packet을 frame으로 바꾸고 다시 encoder가 새로운 packet으로 만든다.

Remux는 압축된 패킷을 재인코딩하지 않고 다른 컨테이너에 다시 담는다. 출력 헤더를 쓰고 패킷을 옮긴 뒤 트레일러를 작성한다. 패킷 시간값은 출력 스트림의 time base로 변환한다. 일반 입력은 `avformat_close_input()`으로 닫으면 내부에서 연 I/O도 정리된다. 앱이 넘긴 커스텀 I/O는 앱이 소유한다. 출력에서 앱이 `avio_open()`으로 연 핸들은 `avio_closep()`로 닫고 포맷 컨텍스트를 해제한다. [FFmpeg AVFormatContext 문서](https://ffmpeg.org/doxygen/trunk/structAVFormatContext.html)

```bash
# 코덱 압축을 다시 하지 않고 컨테이너만 변경하는 대표 형태
ffmpeg -i input.mp4 -map 0 -c copy output.mkv
```

모든 컨테이너가 모든 코덱 조합을 지원하는 것은 아니다. MP4에서 AVI처럼 호환이 맞지 않으면 stream copy가 실패할 수 있다. 재인코딩은 호환성을 높일 수 있지만 화질·속도·CPU 사용에 영향을 준다.

## 3. 주요 libavformat 구조체

- `AVFormatContext`: 입력/출력 파일/스트림 단위 문맥, stream 목록과 metadata를 보관한다.
- `AVInputFormat`/`AVOutputFormat`: 읽기용 demuxer와 쓰기용 muxer의 포맷 구현을 나타낸다.
- `AVStream`: 개별 오디오·비디오·자막 스트림과 시간축 정보.
- `AVPacket`: 압축 데이터와 stream index, timestamp를 포함한다.

API와 필드 이름은 FFmpeg 버전에서 바뀔 수 있다. 오래된 예제를 복사하기보다 설치한 헤더와 현재 공식 예제를 기준으로 빌드한다.

## 연습과 답

`-c copy` remux 뒤에도 영상이 재생되지 않는 두 이유를 제안하라.

**답:** 대상 컨테이너가 codec/stream 조합을 지원하지 않을 수 있다. 또는 stream 매핑·타임스탬프(time base)·컨테이너 index/trailer가 올바르지 않을 수 있다. codec 재인코딩이나 적합한 muxer, 명시적 `-map`을 검토한다.

## 용어

- **demux**: 컨테이너에서 stream과 압축 packet을 읽어내는 과정.
- **mux**: 여러 stream/packet을 컨테이너에 넣어 파일 구조를 작성하는 과정.
- **remux**: 압축 데이터는 유지하고 컨테이너만 바꾸는 작업.
- **packet/frame**: 압축된 데이터 단위와 디코딩된 원시 미디어 단위.
- **time base**: timestamp 한 단위가 실제 시간에서 차지하는 비율.

## 원문에서 확인한 범위

- [FFmpeg I/O·AVIOContext·URLProtocol](https://lvynote.blog.csdn.net/article/details/149451181)
- [libavformat 컨테이너·재포장](https://lvynote.blog.csdn.net/article/details/149469173)
