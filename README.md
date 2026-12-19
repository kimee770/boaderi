# 보대리 히어로 3D 캐릭터

메인 화면 히어로 영역에서 캐릭터가 **멀리서 걸어 나와 앞에서 손을 흔들며 인사**합니다.

## 파일 구성

| 파일 | 역할 |
|---|---|
| `index.html` | 헤더 + 히어로 영역 |
| `css/style.css` | 레이아웃, 모바일 대응, 2D 대체 화면 |
| `js/hero3d.js` | 3D 장면 (걷기 → 인사 → 대기) |
| `vendor/three/` | Three.js r170 (외부 CDN 없이 동작) |
| `assets/character.png` | 원본 캐릭터 이미지 (로딩 전·3D 불가 시 사용) |
| `assets/character.glb` | 리깅된 3D 캐릭터 + 걷기(Casual_Walk) 애니메이션. Meshy 7(Higgsfield)로 생성했고, 텍스처를 1024px WebP로 줄여 2.1MB |
| `assets/character-wave.glb` | (선택) 손 흔들기 애니메이션 |

## 동작 방식

1. `character.glb`를 불러와 화면 안쪽 멀리(안개 속)에서 시작합니다.
2. 걷기 애니메이션을 재생하면서 앞으로 걸어 나오고, 도착할 때쯤 천천히 멈춥니다.
3. 손을 흔들어 인사합니다.
   - `character-wave.glb`가 있으면 그 애니메이션을 씁니다.
   - 없으면 오른팔 뼈를 코드로 움직여 인사합니다.
4. 이후에는 숨 쉬듯 서 있고, 마우스 쪽으로 몸을 살짝 돌립니다. 캐릭터를 누르면 다시 인사합니다.

WebGL을 쓸 수 없거나 모델 파일이 없으면 `character.png`로 2D 걸어오기 애니메이션을 보여 줍니다.
`prefers-reduced-motion`(동작 줄이기) 설정을 켠 사용자에게는 걸어오는 연출 없이 바로 서 있는 모습을 보여 줍니다.

## 설정 바꾸기 (`js/hero3d.js` 맨 위 `CONFIG`)

- `startZ`: 얼마나 멀리서 출발할지 (기본 -9)
- `walkDuration`: 걸어오는 시간(초)
- `waveDuration`: 인사 시간(초)
- `offsetX`: 넓은 화면에서 캐릭터를 오른쪽으로 옮기는 정도
- `modelRotationY`: 모델이 뒤돌아 있으면 `Math.PI`
- `bgColor`: 배경색. 바꾸면 `css/style.css`의 `--teal`도 같이 바꿉니다.

## 로컬에서 보기

ES 모듈이라 파일을 더블클릭하면 열리지 않습니다. 간단한 서버로 여세요.

```bash
python3 -m http.server 8000
```

그리고 http://localhost:8000 에 접속합니다.

## 기존 사이트에 붙이기

1. `vendor/`, `js/hero3d.js`, `assets/`를 사이트에 올립니다.
2. 히어로 섹션에 `id="hero"`, 그 안에 `<canvas id="hero-canvas" class="hero-canvas">`와 `.hero-fallback` 블록을 넣습니다.
3. `index.html` 하단의 `importmap`과 `<script type="module">` 두 줄을 붙입니다.
