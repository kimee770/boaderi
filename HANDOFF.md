# 보대리(BODAERI) 랜딩 작업 인수인계

이 문서는 "캐릭터를 3D로 변환하기" 세션에서 한 작업을 다른 대화에서 이어가기 위한 요약입니다.

## 어디에 있나

- 저장소: `kimee770/boaderi`, 브랜치 `claude/jolly-ritchie-jl0xac` (모든 작업 푸시 완료)
- 메인 사이트(히어로 + 헤더): https://claude.ai/artifact/EsgqYwTMndiEEjCiGpntUf
- 등장 영상 단독 페이지: https://claude.ai/artifact/QSc4oZQJMu7acfuwJ9GEYv
- Figma: 파일 `PTiwIJTnUveKQi8NoSdPzP`, 히어로 노드 `1:89`, 헤더(GNB) 노드 `1:46`

## 파일 구성

| 파일 | 내용 |
|---|---|
| `index.html` | 메인 페이지. 헤더(GNB) + 히어로. 스크립트 import는 `?v=13` (바꾸면 숫자를 올려 캐시 무효화) |
| `css/style.css` | 색 토큰: `--teal: #0f9f95`(배경, 등장 영상 배경색과 같음), `--primary: #0f9f95`(버튼 글자), `--yellow: #fff67f` |
| `src/bodaeri-character.js` | 웹 컴포넌트 `<bodaeri-character>` 원본. `npm run build`로 `dist/`에 빌드 |
| `tools/split-character.py` | 원본 `assets/character.png`를 레이어로 나눔 (`npm run split`) |
| `assets/2d/`, `dist/character/` | 레이어: base, hand, eye-l/r(눈 모양), eye-l/r-ball(갈색 홍채 바탕), eye-l/r-pupil(움직이는 동공) |
| `intro.html` | 등장 영상 단독 페이지(1920×1080 무대, 소리 켜고 재생 버튼) |
| `assets/intro/landing-final.mp4` | 등장 영상 4K + 해리 목소리 + 효과음 (단독 페이지용) |
| `assets/intro/landing-hero.mp4` | 같은 영상 2560×1440 (메인 히어로용) |
| `assets/intro/landing-gemini-raw.mp4` | Higgsfield 원본 (Gemini Omni Flash 1.2, 4K, 8초) |
| `assets/intro/voice.mp3` | "클로징까지 단 5분! 보대리에게 맡겨주세요~!" (ElevenLabs, Harry `wMrz30qBeYiSkAtnZGtn`) |
| `assets/intro/start-frame.png`, `end-frame.png` | 영상 생성에 쓴 시작·끝 프레임 |

## 캐릭터 컴포넌트 `<bodaeri-character>`

- 속성: `src`(레이어 폴더), `alt`, `autoplay="false"`(등장 시 인사 안 함), `intro="none"`(튀어나오는 등장 생략)
- 이벤트: `ready`, `wave` / 메서드: `wave()`
- 동작: 숨쉬기, 눈 깜빡임, 클릭하면 손 인사, 마우스 따라보기
- 마우스 따라보기: 몸은 살짝 기울고, 눈은 모양을 고정한 채 동공만 움직임
  (`PUPIL_SCALE = 0.9`, 이동 폭 `pupilX 5.5 / pupilY 6` 원본 px)

## 히어로 등장 흐름 (`index.html` 스크립트)

1. 히어로가 30% 보이면 영상이 음소거로 자동 재생 (캐릭터 위치·크기에 맞춰 영상을 배치)
2. 2.4초가 지나면 글자 등장
3. 영상이 끝나면 영상을 숨기고 웹 캐릭터로 교체, "🔊 소리 켜고 다시 보기" 버튼 표시
4. 자동 재생 실패, 모션 줄이기 설정, 4초 안에 재생이 안 되면 영상 없이 바로 캐릭터 표시
5. 영상 가장자리는 CSS mask로 흐리게 해서 배경과 경계가 보이지 않음

## 영상 제작 메모

- 지금 영상: Higgsfield `gemini_omni_flash_1_2`, image-to-video, 4K, 8초, 54크레딧. 시작·끝 프레임 사용
- Seedance 2.6은 Plus 요금제 이상이 필요해서 Starter 계정에서는 생성 안 됨
- 색: 원본은 BT.601 태그라 BT.709로 변환하고 G −2, B −1 보정해 페이지 배경(#0F9F95)과 맞춤.
  브라우저에서 색이 달라지지 않게 반드시 `-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv` 태그를 붙여 인코딩
- 소리: 영상 자체 효과음 ×0.55 + 목소리 3초 지연 ×1.6 (`amix normalize=0`)
- Higgsfield 새 생성은 크레딧을 쓰므로 사용자 승인 후 진행

## 남은 일 / 알려진 점

- 모바일에서 "소리 켜고 다시 보기" 버튼이 캐릭터 발과 겹침
- 웹 캐릭터 눈에 갈색 홍채 톤이 생겨, 새까만 영상 속 눈과 전환 순간 약간 다름
- 투명 배경 영상은 시도하지 않기로 함
- 다음 작업 후보: jeton.com 헤더 모션을 참고한 헤더 움직임 (이 작업 환경에서는 jeton.com 접속 불가)
