# 보대리 캐릭터 `<bodaeri-character>`

원본 캐릭터 이미지를 그대로 쓰고, 몸·손·눈을 레이어로 나눠 움직이는 웹 컴포넌트입니다.

- 처음 나타날 때 하늘에서 떨어져 쿵 착지하고, 웅크렸다가 일어나서 손을 흔들며 인사합니다.
- 마우스를 따라 눈동자와 몸이 살짝 움직이고, 가끔 눈을 깜빡입니다.
- 캐릭터를 누르면 다시 손 인사를 합니다.

어떤 사이트(일반 HTML, React, Next.js, Vue)에도 태그 하나로 넣을 수 있습니다.

## 사이트에 올릴 파일 (`dist/`)

```
dist/
├─ bodaeri-character.min.js   컴포넌트 (약 6KB)
└─ character/                 캐릭터 레이어 이미지
   ├─ base.png                몸 (손·눈을 뺀 원본)
   ├─ hand.png                흔드는 손
   ├─ eye-l.png, eye-r.png    눈동자
```

`dist` 폴더를 통째로 사이트에 올리면 됩니다. 아래 예시는 `/bodaeri/`에 올렸다고 가정합니다.

## 1. 일반 HTML

```html
<bodaeri-character src="/bodaeri/character/" style="height: 600px"></bodaeri-character>

<script type="module" src="/bodaeri/bodaeri-character.min.js"></script>
```

캐릭터 크기는 **높이**로 정합니다. 너비는 원본 비율(630:776)에 맞춰 자동으로 정해집니다.
높이를 따로 주지 않으면 부모 요소의 높이(`height: 100%`)를 따라갑니다.

## 2. React (Vite, CRA 등)

`dist` 폴더를 `public/bodaeri/`에 넣고:

```jsx
import { useEffect, useRef } from 'react';

let loading;
function loadBodaeri() {
  loading ??= import(/* @vite-ignore */ '/bodaeri/bodaeri-character.min.js');
  return loading;
}

export default function Hero() {
  const ref = useRef(null);

  useEffect(() => {
    loadBodaeri();
    const el = ref.current;
    const onWave = () => console.log('인사!');
    el.addEventListener('wave', onWave);
    return () => el.removeEventListener('wave', onWave);
  }, []);

  return (
    <section className="hero">
      <bodaeri-character ref={ref} src="/bodaeri/character/" style={{ height: 600 }} />
    </section>
  );
}
```

CRA처럼 `import()`로 public 파일을 못 부르는 환경이라면 `index.html`에
`<script type="module" src="/bodaeri/bodaeri-character.min.js"></script>`를 넣어도 됩니다.

## 3. Next.js (App Router)

`dist` 폴더를 `public/bodaeri/`에 넣고:

```jsx
import Script from 'next/script';

export default function Page() {
  return (
    <section className="hero">
      <bodaeri-character src="/bodaeri/character/" style={{ height: 600 }} />
      <Script type="module" src="/bodaeri/bodaeri-character.min.js" strategy="afterInteractive" />
    </section>
  );
}
```

## 4. Vue

`vite.config.js`에서 이 태그를 Vue 컴포넌트로 해석하지 않도록 알려 줍니다.

```js
vue({ template: { compilerOptions: { isCustomElement: (tag) => tag === 'bodaeri-character' } } })
```

```vue
<template>
  <bodaeri-character src="/bodaeri/character/" style="height: 600px" @wave="onWave" />
</template>

<script setup>
import { onMounted } from 'vue';
onMounted(() => import(/* @vite-ignore */ '/bodaeri/bodaeri-character.min.js'));
const onWave = () => console.log('인사!');
</script>
```

## 속성

| 속성 | 기본값 | 설명 |
|---|---|---|
| `src` | `character/` | 레이어 이미지 4장이 있는 폴더 주소 (끝에 `/`) |
| `alt` | `손을 흔들며 인사하는 보대리 캐릭터` | 화면 낭독기용 설명 |
| `autoplay` | (켜짐) | `autoplay="false"`면 처음 등장할 때 인사하지 않음 |
| `intro` | `drop` | 처음 등장 방식. `drop`: 하늘에서 착지, `pop`: 제자리에서 통 튀어나옴 |

## 이벤트와 메서드

| 이름 | 설명 |
|---|---|
| `ready` 이벤트 | 이미지를 다 불러와 캐릭터가 나타날 때 |
| `land` 이벤트 | 등장하며 바닥에 착지하는 순간 (글자 등장 타이밍 맞추기용) |
| `wave` 이벤트 | 손 인사를 시작할 때 (처음 인사, 클릭, `wave()` 모두) |
| `el.wave()` | 코드로 손 인사를 시킵니다 |

## 알아서 처리되는 것

- 움직임 줄이기 설정을 켠 사용자에게는 숨쉬기·흔들기 같은 움직임을 멈춥니다.
- 태그가 화면에서 빠지면 마우스 감지·타이머를 모두 정리합니다(React/Vue 재마운트 안전).

## 개발

```bash
npm install
npm run build   # src → dist/bodaeri-character.min.js, assets/2d → dist/character/
npm run serve   # http://localhost:8000 에서 데모 보기
```

캐릭터 원본(`assets/character.png`)을 바꿨다면 `npm run split`(Python, numpy, OpenCV 필요)으로
레이어를 다시 만든 뒤 빌드합니다. 손·눈 위치가 달라졌다면 `tools/split-character.py`의 좌표와
`src/bodaeri-character.js`의 회전 중심(`HAND_PIVOT`, `EYES`)을 함께 맞춰 주세요.
