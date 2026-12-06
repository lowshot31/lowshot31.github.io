export const voryveSnippets = [
  {
    "title": "이미 담긴 녹음을 거르고 가수별 한도를 적용한다",
    "path": "shared/src/commonMain/kotlin/com/music/laya/playback/QueueBuilder.kt",
    "firstLine": 60,
    "language": "Kotlin",
    "code": "        for (candidate in ordered) {\n            if (out.size >= limit) break\n            if (taken.any { isSameRecording(it, candidate) }) continue\n\n            val artists = artistSet(candidate.artist)\n            val key = artists.minOrNull()\n            if (key != null) {\n                val cap = if (artists.any { it in seedArtists }) {\n                    SEED_ARTIST_LIMIT\n                } else {\n                    PER_ARTIST_LIMIT\n                }\n                val played = perArtist[key] ?: 0\n                if (played >= cap) continue\n                perArtist[key] = played + 1\n            }",
    "explanation": "기존 대기열과 겹치는 녹음은 건너뛴다. 가수 집합이 기준 가수와 겹치면 네 곡, 그 외 가수는 두 곡까지 이번 묶음에 들어간다. 같은 후보 일곱 곡에서 추가 수가 달라진 이유다."
  },
  {
    "title": "선언된 길이와 받은 바이트 수를 비교한다",
    "path": "shared/src/commonMain/kotlin/com/music/laya/data/sources/AudioFileValidation.kt",
    "firstLine": 15,
    "language": "Kotlin",
    "code": "        require(written > 0) { \"Nothing was downloaded\" }\n        require(expected == null || written == expected) {\n            \"Incomplete download: received $written of $expected bytes\"\n        }\n        val container = detect(head) ?: error(\"The server returned no supported audio file\")",
    "explanation": "1,000바이트가 온다고 한 응답에서 900바이트만 받으면 여기서 중단된다. 길이를 알 수 없는 응답도 수신량이 0보다 커야 하며, 다음 줄에서 헤더를 읽어 오디오 컨테이너를 판별한다."
  }
];
