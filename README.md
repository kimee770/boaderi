# 보대리 3D 캐릭터 `<bodaeri-character>`

히어로 영역에서 캐릭터가 **멀리서 걸어 나와 앞에서 손을 흔들며 인사**합니다.
도착한 뒤에는 가만히 서서 마우스 쪽으로 몸을 살짝 돌리고, 캐릭터를 누르면 다시 인사합니다.

어떤 프레임워크(일반 HTML, React, Next.js, Vue 등)에서도 쓸 수 있는 **웹 컴포넌트 하나**로 만들었습니다.
Three.js가 함께 묶여 있어 따로 설치할 것이 없습니다.

## 사이트에 올릴 파일 (`dist/`)

| 파일 | 크기 | 설명 |
|---|---|---|
| `bodaeri-character.min.js` | 570KB (전송 시 gzip 약 140KB) | 컴포넌트 + Three.js |
| `character.glb` | 2.1MB | 리깅된 3D 캐릭터 + 걷기 애니메이션 |
| `character.png` | 380KB | 3D를 못 쓰는 환경에서 보여 줄 이미지 |

이 세 파일을 사이트의 정적 파일 폴더(예: `public/bodaeri/`)에 그대로 복사하세요.
아래 예시는 모두 `/bodaeri/` 경로에 올렸다고 가정합니다.

## 1. 일반 HTML

```html
<section class="hero" style="position: relative;">
  <!-- 히어로 전체를 덮고, 글자 뒤에 깔리게 -->
  <bodaeri-character
    src="/bodaeri/character.glb"
    poster="/bodaeri/character.png"
    style="position: absolute; inset: 0; z-index: 0;">
  </bodaeri-character>

  <div class="hero-content" style="position: relative; z-index: 1; pointer-events: none;">
    <h1>클로징까지 단, 5분!</h1>
    <a href="/trial" style="pointer-events: auto;">무료체험 신청하기</a>
  </div>
</section>

<script type="module" src="/bodaeri/bodaeri-character.min.js"></script>
```

글자 영역에 `pointer-events: none`을 주면 캐릭터를 눌러 다시 인사하게 할 수 있습니다. 버튼과 링크에는 `pointer-events: auto`를 다시 주세요.

## 2. React (Vite, CRA 등)

```jsx
import { useEffect, useRef } from 'react';

// 컴포넌트 스크립트를 한 번만 불러옵니다
function loadBodaeri() {
  if (customElements.get('bodaeri-character') || document.querySelector('script[data-bodaeri]')) return;
  const script = document.createElement('script');
  script.type = 'module';
  script.src = '/bodaeri/bodaeri-character.min.js';
  script.dataset.bodaeri = '';
  document.head.appendChild(script);
}

export default function HeroCharacter({ onReady }) {
  const ref = useRef(null);

  useEffect(() => {
    loadBodaeri();
    const el = ref.current;
    const handle = () => onReady?.();
    el.addEventListener('ready', handle);
    el.addEventListener('fallback', handle);
    return () => {
      el.removeEventListener('ready', handle);
      el.removeEventListener('fallback', handle);
    };
  }, [onReady]);

  return (
    <bodaeri-character
      ref={ref}
      src="/bodaeri/character.glb"
      poster="/bodaeri/character.png"
      style={{ position: 'absolute', inset: 0, zIndex: 0 }}
    />
  );
}
```

`loadBodaeri()` 대신 `index.html`에 `<script type="module" src="/bodaeri/bodaeri-character.min.js"></script>`를 한 줄 넣어도 됩니다.
TypeScript에서 `bodaeri-character` 태그 오류가 나면 아래 선언을 추가하세요.

```ts
// src/bodaeri-character.d.ts
declare namespace JSX {
  interface IntrinsicElements {
    'bodaeri-character': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
      src?: string; poster?: string; 'bg-color'?: string; 'offset-x'?: string;
    };
  }
}
```

## 3. Next.js (App Router)

파일들은 `public/bodaeri/`에 둡니다.

```jsx
// app/components/HeroCharacter.jsx
'use client';
import Script from 'next/script';

export default function HeroCharacter() {
  return (
    <>
      <Script src="/bodaeri/bodaeri-character.min.js" type="module" strategy="afterInteractive" />
      <bodaeri-character
        src="/bodaeri/character.glb"
        poster="/bodaeri/character.png"
        style={{ position: 'absolute', inset: 0, zIndex: 0 }}
      />
    </>
  );
}
```

히어로 섹션에 `position: relative`를 주고, 그 안에 `<HeroCharacter />`를 넣으면 됩니다.

## 4. Vue

```vue
<script setup>
import { onMounted } from 'vue';

// 컴포넌트 스크립트를 한 번만 불러옵니다
function loadBodaeri() {
  if (customElements.get('bodaeri-character') || document.querySelector('script[data-bodaeri]')) return;
  const script = document.createElement('script');
  script.type = 'module';
  script.src = '/bodaeri/bodaeri-character.min.js';
  script.dataset.bodaeri = '';
  document.head.appendChild(script);
}

onMounted(loadBodaeri);
</script>

<template>
  <bodaeri-character
    src="/bodaeri/character.glb"
    poster="/bodaeri/character.png"
    style="position: absolute; inset: 0; z-index: 0"
  />
</template>
```

`vite.config`의 Vue 플러그인에 `template.compilerOptions.isCustomElement: (tag) => tag === 'bodaeri-character'`를 추가하세요.

## 속성

| 속성 | 기본값 | 설명 |
|---|---|---|
| `src` | `character.glb` | 3D 모델 경로 |
| `poster` | `character.png` | 3D를 못 쓸 때 보여 줄 이미지 |
| `wave-src` | 없음 | 손 흔들기 애니메이션 GLB. 없으면 팔을 코드로 움직여 인사 |
| `bg-color` | `#367c7c` | 히어로 배경색. 멀리 있을 때 이 색에 묻혀 흐릿하게 보입니다 |
| `offset-x` | `0.28` | 넓은 화면에서 캐릭터를 오른쪽으로 옮기는 정도 (`0`이면 가운데) |
| `start-z` | `-9` | 출발 거리. 음수일수록 멀리서 출발 |
| `walk-duration` | `4.2` | 걸어오는 시간(초) |
| `wave-duration` | `2.8` | 인사 시간(초) |
| `model-rotation` | `0` | 모델이 뒤를 보고 있으면 `180` |
| `autoplay` | `true` | `false`면 자동으로 시작하지 않음 (스크립트에서 `play()` 호출) |

속성은 처음 화면에 붙을 때 읽습니다. 바꾼 뒤에는 요소를 다시 붙여야 적용됩니다.

## 이벤트와 메서드

```js
const el = document.querySelector('bodaeri-character');
el.addEventListener('ready', () => {});    // 3D 준비 완료, 걷기 시작
el.addEventListener('arrived', () => {});  // 앞에 도착해 인사 시작
el.addEventListener('fallback', () => {}); // 3D를 못 써서 2D 이미지로 대체
el.play();  // 처음부터 다시 걸어오기
el.wave();  // 그 자리에서 다시 인사
```

예를 들어 `arrived` 때 "무료체험 신청하기" 버튼을 띄우면 캐릭터가 버튼을 소개하는 느낌을 낼 수 있습니다.

## 알아서 처리되는 것

- **3D를 못 쓰는 환경**(오래된 기기, WebGL 꺼짐, 모델 로딩 실패)에서는 `poster` 이미지로 걸어오는 2D 애니메이션을 보여 줍니다.
- **'동작 줄이기' 설정**(`prefers-reduced-motion`)을 켠 사용자에게는 걸어오는 연출 없이 서 있는 모습만 보여 줍니다.
- **화면 밖으로 스크롤하면** 그리기를 멈춰 배터리를 아낍니다.
- **세로로 긴 화면(모바일)** 에서는 카메라를 뒤로 빼서 캐릭터가 화면 아래쪽 1/3에 오도록 합니다.
- **React·Vue에서 컴포넌트가 빠질 때** GPU 메모리와 이벤트를 정리합니다.

## 개발

```bash
npm install
npm run build   # src/bodaeri-character.js → dist/
npm run serve   # http://localhost:8000 에서 데모 페이지(index.html) 보기
```

- `src/bodaeri-character.js`: 컴포넌트 소스
- `assets/`: 원본 모델과 이미지. 모델은 Meshy 7(Higgsfield)로 생성했고, 텍스처를 1024px WebP로 줄였습니다.
- `tools/fix-head-weights.mjs`: 자동 리깅이 헬멧·귀를 어깨·팔 뼈에 잘못 연결해, 팔을 들면 귀가 찌그러지던 문제를 고친 스크립트입니다. 목 위쪽을 모두 머리 뼈에 다시 연결합니다. 모델을 새로 만들면 `npm run fix-weights` 후 `npm run build`를 하세요.
- `index.html`, `css/style.css`: 데모 히어로 페이지
