/**
 * 사이트 전체 모션 (jeton.com을 따라 합니다)
 *
 * 1. 부드러운 스크롤: jeton.com과 같은 Lenis를 씁니다.
 * 2. 두 번째 섹션(.feature): jeton.com 두 번째 블록(Introduction)과 같은 움직임.
 *    섹션 맨 위를 T, 화면 높이를 vh라고 하면
 *    - 제목: T-0.1vh ~ T+1.5vh 동안 2배 → 0.3배로 줄고, T+1.15vh ~ T+1.3vh 동안 사라집니다.
 *    - 카드 5개: T-0.05vh ~ T+1.5vh 동안 FROM 위치에서 TO 위치로 화면을 가로질러 날아갑니다(power2.inOut).
 *    - 마우스를 움직이면 카드마다 정해진 만큼 반대쪽으로 살짝 움직입니다(패럴랙스).
 *    - 이어지는 문구 줄은 각자 고정되기 직전 반 화면 동안 아래에서 올라오며(100%→0) 진해집니다(0.8→1).
 *    수치는 jeton.com을 1440x900 화면에서 잰 값입니다(kimee770/test 클론의 HeroIntroduction.tsx).
 *
 * 모션 줄이기 설정이면 부드러운 스크롤도, 섹션 모션도 끄고 디자인 배치 그대로 둡니다.
 */
import Lenis from 'lenis';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- 작은 도우미 ----------
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const progress = (y, start, end) => clamp((y - start) / (end - start));
const power2InOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const docTop = (el) => el.getBoundingClientRect().top + window.scrollY;

// ---------- 매 프레임 스크롤 위치를 알려 주는 스케줄러 ----------
const listeners = new Set();
const onFrame = (fn) => listeners.add(fn);

function startLoop() {
  const lenis = reduceMotion ? null : new Lenis({ autoRaf: false });
  document.documentElement.classList.toggle('lenis', !!lenis);
  let last = '';
  const tick = (t) => {
    lenis?.raf(t);
    const f = { y: window.scrollY, vw: window.innerWidth, vh: window.innerHeight };
    const key = `${f.y}|${f.vw}|${f.vh}`;
    if (key !== last) {
      last = key;
      listeners.forEach((fn) => fn(f));
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ---------- 두 번째 섹션 ----------
// 카드 순서: 태블릿(왼쪽 위), 제안서 비교(오른쪽 위), 상담(오른쪽 아래), 청록 블록(가운데 아래), AI 도우미(왼쪽 아래)
// jeton.com의 카드 5개와 같은 자리·같은 순서입니다.
const FROM = [
  [-244.06, -213],
  [264.43, -242],
  [424, 232.38],
  [-207, 271],
  [-232, -2.5],
];
const TO = [
  [352, 315.5],
  [-375.5, 315],
  [-409, -157],
  [166.5, -277.5],
  [591.5, 11.5],
];
/** 마우스 패럴랙스 세기 (화면 끝에서의 px) */
const PARALLAX = [
  [-24, -40],
  [20, -12],
  [18, -24],
  [0, 0],
  [-24, -24],
];

function setupFeature() {
  const section = document.querySelector('.feature');
  if (!section) return;
  const title = section.querySelector('.feature-title');
  const items = [...section.querySelectorAll('.feature-item')];
  const flies = items.map((li) => li.querySelector('.feature-fly'));

  // 처음엔 카드를 숨겼다가 섹션에 들어오면 보여 줍니다
  flies.forEach((f) => { f.style.opacity = '0'; });

  window.addEventListener('pointermove', (e) => {
    const nx = e.clientX / window.innerWidth - 0.5;
    const ny = e.clientY / window.innerHeight - 0.5;
    items.forEach((li, i) => {
      li.style.transform = `translate(${(PARALLAX[i][0] * nx * 2).toFixed(2)}px, ${(PARALLAX[i][1] * ny * 2).toFixed(2)}px)`;
    });
  }, { passive: true });

  // 문구 줄: 각 줄이 고정되기 직전 반 화면 동안 아래(100%)에서 제자리로 올라오며 진해집니다
  const tagLis = [...section.querySelectorAll('.feature-taglines li:not(.tagline-end)')];
  const tagRows = tagLis.map((li) => li.querySelector('.tagline'));
  let tagTops = [];
  const measure = () => {
    // sticky가 풀린 원래 자리(문서 기준 top)를 잽니다
    tagTops = tagLis.map((li) => {
      li.style.position = 'relative';
      const t = docTop(li);
      li.style.position = '';
      return t;
    });
  };
  measure();
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  tagRows.forEach((r) => { r.style.transform = 'translate(0%, 100%)'; r.style.opacity = '0.8'; });

  onFrame(({ y, vw, vh }) => {
    tagRows.forEach((r, i) => {
      const t = progress(y, tagTops[i] - 0.5 * vh, tagTops[i]);
      r.style.transform = t >= 1 ? 'translate(0px, 0px)' : `translate(0%, ${((1 - t) * 100).toFixed(3)}%)`;
      r.style.opacity = String(lerp(0.8, 1, t));
    });

    const T = docTop(section);
    const end = T + 1.5 * vh;

    const s = lerp(2, 0.3, progress(y, T - 0.1 * vh, end));
    const o = 1 - progress(y, T + 1.15 * vh, T + 1.3 * vh);
    title.style.transform = `scale(${s.toFixed(4)})`;
    title.style.opacity = String(o);

    const sx = vw / 1440;
    const sy = vh / 900;
    const p = power2InOut(progress(y, T - 0.05 * vh, end));
    const visible = y > T - 0.05 * vh;
    flies.forEach((f, i) => {
      const x = lerp(FROM[i][0], TO[i][0], p) * sx;
      const yy = lerp(FROM[i][1], TO[i][1], p) * sy;
      f.style.transform = `translate(${x.toFixed(2)}px, ${yy.toFixed(2)}px)`;
      f.style.opacity = visible ? '1' : '0';
    });
  });
}

// ---------- 세 번째 섹션: 숫자 드럼 ----------
// 마스터카드 businessoutcomes의 Impact Highlights와 같은 움직임입니다.
//   - 섹션(400vh)이 화면에 고정된 동안 스크롤 1/4마다 다음 숫자로 넘어갑니다.
//   - 숫자는 원통처럼 굴러갑니다: 칸마다 rotateX 30도, 투명도 1 - 0.7×|거리|.
//   - 오른쪽 글도 함께 바뀌고, 화살표를 누르면 다음 숫자 자리로 스크롤합니다.
const REEL_STEP = { deg: 30, px: 222 }; // 한 칸마다 기울기와 이동 거리 (원본 px). 위·아래 숫자가 Figma처럼 반쯤 보이게 맞춤

function setupCount() {
  const section = document.querySelector('.count');
  if (!section) return;
  const drum = section.querySelector('.count-drum');
  const lis = [...section.querySelectorAll('.count-reel li')];
  const texts = [...section.querySelectorAll('.count-side--right p')];
  const arrow = section.querySelector('.count-arrow');
  const n = lis.length;
  const scale = () => Math.min(Math.min(window.innerWidth, 1440) / 1440, window.innerHeight / 980);

  const place = (current) => {
    const s = scale();
    lis.forEach((li, i) => {
      const p = i - current; // 0 = 가운데, -1 = 위 칸, 1 = 아래 칸
      li.style.transform = `rotateX(${(-REEL_STEP.deg * p).toFixed(3)}deg) translateY(${(REEL_STEP.px * p * s).toFixed(2)}px)`;
      li.style.opacity = String(clamp(1 - 0.7 * Math.abs(p)));
    });
  };

  let active = -1;
  const setActive = (i) => {
    if (i === active) return;
    active = i;
    texts.forEach((t, k) => {
      t.classList.toggle('is-active', k === i);
      t.classList.toggle('is-prev', k < i);
    });
    drum.setAttribute('aria-label', lis[i].textContent + texts[i].textContent);
  };

  setActive(0);
  place(0);
  if (reduceMotion) return;

  // 스크롤 위치 → 몇 번째 숫자인지
  const stepAt = (y, vh) => {
    const T = docTop(section);
    const t = progress(y, T, T + section.offsetHeight - vh);
    return Math.min(n - 1, Math.floor(t * n));
  };
  // 드럼은 목표 칸까지 부드럽게 따라갑니다
  let cur = 0, raf = 0;
  const glide = () => {
    cur += (active - cur) * 0.1;
    if (Math.abs(active - cur) < 0.001) cur = active;
    place(cur);
    raf = cur === active ? 0 : requestAnimationFrame(glide);
  };
  onFrame(({ y, vh }) => {
    setActive(stepAt(y, vh));
    if (!raf) raf = requestAnimationFrame(glide);
  });
  window.addEventListener('resize', () => place(cur));

  // 화살표: 다음 숫자가 나오는 스크롤 위치로 이동 (마지막이면 섹션 아래로)
  arrow.addEventListener('click', () => {
    const vh = window.innerHeight;
    const T = docTop(section);
    const range = section.offsetHeight - vh;
    const next = active + 1;
    const target = next < n ? T + (range * (next + 0.5)) / n : T + section.offsetHeight;
    window.scrollTo({ top: target, behavior: 'smooth' });
  });
}

// ---------- 네 번째 섹션: 엑셀 종이를 휴지통에 ----------
// 장면이 고정된 동안(진행률 p 0→1)
//   - 0~0.72: 구겨진 엑셀 종이가 포물선을 그리며 날아가 휴지통 안으로 쏙 들어갑니다(앞쪽 테두리 뒤로).
//   - 0.72~0.97: 문구가 차례로 나타납니다: "잘가요" → "엑셀" → 마지막에 👋🏻가 톡 튀어나와
//     바이바이 하듯 손을 흔듭니다.
// 좌표는 Figma 판(1440 기준) px입니다. 출발은 디자인 위치(종이 가운데 479.5, 326.5),
// 도착은 휴지통 가운데 안쪽. 경로는 2차 베지어 곡선(조절점이 휴지통 위 높은 곳)이라
// 위로 솟았다가 휴지통 입구로 거의 수직으로 떨어집니다.
const TOSS = { from: [479.5, 326.5], ctrl: [927.5, -60], to: [927.5, 360] };
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function setupBye() {
  const scene = document.querySelector('.bye-scene');
  if (!scene) return;
  const ball = scene.querySelector('.bye-excel');
  const sticky = scene.querySelector('.bye-sticky');
  const [hello, wave, excel] = scene.querySelectorAll('.bye-title span');
  // [요소, 시작 p, 끝 p]
  const parts = [[hello, 0.72, 0.8], [excel, 0.8, 0.88]];
  onFrame(({ vw }) => {
    const r = scene.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height - sticky.offsetHeight));
    const s = Math.min(vw, 1440) / 1440;

    const t = easeInOut(clamp(p / 0.72));
    const u = 1 - t;
    const x = u * u * TOSS.from[0] + 2 * u * t * TOSS.ctrl[0] + t * t * TOSS.to[0];
    const y = u * u * TOSS.from[1] + 2 * u * t * TOSS.ctrl[1] + t * t * TOSS.to[1];
    const fall = clamp((t - 0.6) / 0.4);
    ball.style.transform =
      `translate(${((x - TOSS.from[0]) * s).toFixed(2)}px, ${((y - TOSS.from[1]) * s).toFixed(2)}px) rotate(${(t * 400).toFixed(2)}deg) scale(${(1 - 0.12 * fall).toFixed(4)})`;

    parts.forEach(([el, a, b]) => {
      const k = power2InOut(progress(p, a, b));
      el.style.opacity = String(k);
      el.style.transform = `translateY(${((1 - k) * 30 * s).toFixed(2)}px)`;
    });
    // 이모티콘: 작게 숨어 있다가 살짝 크게 튀어나온 뒤 제 크기로 (back-out)
    const w = progress(p, 0.88, 0.97);
    const pop = w === 0 ? 0 : 1 + 2.2 * (w - 1) ** 3 + 1.2 * (w - 1) ** 2;
    wave.style.opacity = String(clamp(w * 3));
    wave.style.transform = `scale(${pop.toFixed(4)})`;
    wave.classList.toggle('is-waving', w >= 1);
  });
}

// ---------- 네 번째 섹션: 고리 그래프 ----------
// 고리 장면이 고정된 동안 스크롤한 만큼 시간이 0분 → 86분으로 흐릅니다(Design 캔버스의 "가는 선 고리 + 스크롤 연동").
//   - 안쪽 선(엑셀): 지난 시간만큼 그려집니다. 한 바퀴 = 86분.
//   - 바깥 선(보대리): 5분까지만 그려지고, 5분이 되면 "보대리는 5분 안에 완료"가 나타납니다.
//   - 가운데: 지난 분과 지금 하고 있는 엑셀 작업.
const EXCEL_STEPS = [
  ['자료 열고 기본 정보 입력', 6],
  ['담보 243개 읽고 분류', 26],
  ['PDF와 엑셀 오가기', 8],
  ['담보 찾아 금액 입력', 18],
  ['겹치는 담보 확인·합산', 8],
  ['보험료 합산, 표 편집', 8],
  ['빠진 것·오타 검수', 12],
];
const RING = { total: 86, bodaeri: 5, inner: 2 * Math.PI * 150, outer: 2 * Math.PI * 180 };

function setupRing() {
  const scene = document.querySelector('.bye-ring-scene');
  if (!scene) return;
  const sticky = scene.querySelector('.bye-sticky');
  const excel = scene.querySelector('.ring-excel');
  const bodaeri = scene.querySelector('.ring-bodaeri');
  const time = scene.querySelector('.ring-time');
  const task = scene.querySelector('.ring-task');
  const done = scene.querySelector('.ring-done');
  let last = -1;
  onFrame(() => {
    const r = scene.getBoundingClientRect();
    // 장면 고정 구간의 처음 10%는 0분에 머물고, 끝 10%는 86분에 머뭅니다
    const p = clamp((-r.top / Math.max(1, r.height - sticky.offsetHeight) - 0.1) / 0.8);
    const t = p * RING.total;
    if (t === last) return;
    last = t;
    excel.setAttribute('stroke-dasharray', `${((t / RING.total) * RING.inner).toFixed(2)} 2000`);
    bodaeri.setAttribute('stroke-dasharray', `${((Math.min(t, RING.bodaeri) / RING.total) * RING.outer).toFixed(2)} 2000`);
    // 길이 0인 선도 둥근 끝 때문에 점이 남으므로 숨깁니다
    excel.style.opacity = t > 0 ? '1' : '0';
    bodaeri.style.opacity = t > 0 ? '1' : '0';
    time.textContent = `${Math.floor(t)}분`;
    let sum = 0;
    let label = '엑셀 작업 끝';
    for (const [name, min] of EXCEL_STEPS) {
      if (t < sum + min) { label = `엑셀: ${name}`; break; }
      sum += min;
    }
    task.textContent = label;
    done.style.opacity = t >= RING.bodaeri ? '1' : '0';
  });
}

setupCount();
if (!reduceMotion) { setupBye(); setupRing(); }
if (!reduceMotion) {
  setupFeature();
  startLoop();
}
