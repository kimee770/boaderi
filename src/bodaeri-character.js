/**
 * <bodaeri-character> — 보대리 캐릭터 웹 컴포넌트 (원본 이미지 그대로, 2D)
 *
 * 원본 캐릭터 이미지를 몸·손·눈 레이어로 나눠 움직입니다. 캐릭터 모양은 원본과 똑같습니다.
 *   - 처음 나타날 때 하늘에서 떨어져 쿵 착지 → 웅크렸다가 일어나서 손 인사
 *   - 마우스(손가락)를 따라 눈동자와 몸이 살짝 움직임
 *   - 가끔 눈을 깜빡이고, 숨 쉬듯 들썩임
 *   - 캐릭터를 누르면 다시 손 인사
 *
 * 사용법
 *   <script type="module" src="/bodaeri/bodaeri-character.min.js"></script>
 *   <bodaeri-character src="/bodaeri/character/" style="height: 600px"></bodaeri-character>
 *
 * 속성
 *   src       레이어 이미지 폴더 (base.png, hand.png, eye-l.png, eye-r.png). 기본 "character/"
 *   alt       캐릭터 설명 (스크린 리더용). 기본 "손을 흔들며 인사하는 보대리 캐릭터"
 *   autoplay  "false"면 처음 인사를 하지 않음
 *   intro     처음 등장 방식. "drop"(기본, 하늘에서 착지) 또는 "pop"(제자리에서 통 튀어나옴)
 *
 * 크기: 높이(height)만 정하면 너비는 원본 비율(630:776)로 맞춰집니다.
 *
 * 이벤트: ready(이미지 준비 완료), land(등장 착지 순간), wave(인사 시작)
 * 메서드: wave()  다시 손 인사
 */

// 원본 이미지(630x776) 기준 좌표. tools/split-character.py와 같아야 합니다.
const SIZE = { w: 630, h: 776 };
const HAND_PIVOT = '23.81% 50%';          // 손목
const EYES = [
  { name: 'eye-l', origin: '47.05% 32.08%' },
  { name: 'eye-r', origin: '68.32% 37.04%' },
];
const LOOK = { eyeX: 7, eyeY: 5, bodyTurn: 2.2, bodyShift: 6 }; // 마우스를 따라가는 정도 (원본 px, 도)

const TEMPLATE = `
  <style>
    :host { display: inline-block; position: relative; aspect-ratio: ${SIZE.w} / ${SIZE.h}; height: 100%; }
    .stage { position: absolute; inset: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }
    /* 바닥 그림자: 넓고 옅은 바닥 그림자 + 발바닥마다 진한 접지 그림자.
       캐릭터가 비스듬히 서 있어서 왼발(뒤쪽, 원본 y≈726)이 오른발(y≈749)보다 높게 닿습니다. */
    .shadow { position: absolute; inset: 0; pointer-events: none; transition: transform .3s; transform-origin: 58% 95%; }
    .shadow i { position: absolute; display: block; border-radius: 50%; }
    .shadow .floor { left: 24%; width: 62%; top: 90.5%; height: 9%; background: radial-gradient(closest-side, rgba(0,35,35,.42), rgba(0,35,35,.18) 60%, rgba(0,35,35,0)); }
    .shadow .foot-l { left: 32%; width: 24.5%; top: 91.3%; height: 4.6%; background: radial-gradient(closest-side, rgba(0,25,25,.78), rgba(0,25,25,.42) 55%, rgba(0,25,25,0)); }
    .shadow .foot-r { left: 57.5%; width: 23.5%; top: 94.1%; height: 4.8%; background: radial-gradient(closest-side, rgba(0,25,25,.8), rgba(0,25,25,.45) 55%, rgba(0,25,25,0)); }
    /* 착지 효과: 바닥 충격파 + 먼지 */
    .fx { position: absolute; inset: 0; pointer-events: none; }
    .fx i { position: absolute; display: block; border-radius: 50%; opacity: 0; }
    .fx .ring { left: 16%; width: 76%; top: 88.5%; height: 12%; border: 3px solid rgba(255,255,255,.75); box-sizing: border-box; }
    .fx .dust { width: 13%; aspect-ratio: 1; background: radial-gradient(closest-side, rgba(255,255,255,.95), rgba(225,245,244,.6) 45%, rgba(225,245,244,0)); }
    .look, .breathe, .bounce { position: absolute; inset: 0; transform-origin: 50% 100%; }
    .breathe { animation: breathe 3.4s ease-in-out infinite; }
    img { position: absolute; inset: 0; width: 100%; height: 100%; user-select: none; -webkit-user-drag: none; pointer-events: none; }
    .eyes { position: absolute; inset: 0; }
    .hand { transform-origin: ${HAND_PIVOT}; }
    .stage { opacity: 0; }
    :host([data-state="ready"]) .stage { opacity: 1; }
    @keyframes breathe { 0%, 100% { transform: scale(1, 1); } 50% { transform: scale(1.006, 1.014); } }
    @media (prefers-reduced-motion: reduce) { .breathe { animation: none; } }
  </style>
  <div class="stage" role="img">
    <div class="shadow"><i class="floor"></i><i class="foot-l"></i><i class="foot-r"></i></div>
    <div class="fx"><i class="ring"></i>${'<i class="dust"></i>'.repeat(8)}</div>
    <div class="look">
      <div class="bounce">
        <div class="breathe">
          <img class="base" alt="" />
          <div class="eyes">${EYES.map((e) => `<img class="eye" data-name="${e.name}" style="transform-origin:${e.origin}" alt="" />`).join('')}</div>
          <img class="hand" alt="" />
        </div>
      </div>
    </div>
  </div>
`;

class BodaeriCharacter extends HTMLElement {
  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = TEMPLATE;
    this.$ = (s) => root.querySelector(s);
    this._stage = this.$('.stage');
    this._look = this.$('.look');
    this._bounce = this.$('.bounce');
    this._eyes = this.$('.eyes');
    this._eyeImgs = [...root.querySelectorAll('.eye')];
    this._hand = this.$('.hand');
    this._shadow = this.$('.shadow');
    this._cleanup = [];
  }

  connectedCallback() {
    const dir = (this.getAttribute('src') || 'character/').replace(/\/?$/, '/');
    this._stage.setAttribute('aria-label', this.getAttribute('alt') || '손을 흔들며 인사하는 보대리 캐릭터');
    const imgs = [
      [this.$('.base'), 'base.png'],
      [this._hand, 'hand.png'],
      ...this._eyeImgs.map((img) => [img, `${img.dataset.name}.png`]),
    ];
    imgs.forEach(([img, file]) => { img.src = dir + file; });
    const token = (this._token = {});
    Promise.all(imgs.map(([img]) => img.decode())).then(() => {
      if (token !== this._token) return; // 그사이 화면에서 빠짐
      this._whenVisible(() => this._start());
    }).catch((err) => console.warn('[bodaeri-character] 이미지를 불러오지 못했습니다:', err));
  }

  // 캐릭터가 화면에 30% 이상 보일 때 등장을 시작합니다 (스크롤 아래에 있으면 보일 때까지 대기)
  _whenVisible(fn) {
    if (!('IntersectionObserver' in window)) return fn();
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); fn(); }
    }, { threshold: 0.3 });
    io.observe(this);
    this._cleanup.push(() => io.disconnect());
  }

  disconnectedCallback() {
    this._token = null;
    this._cleanup.forEach((fn) => fn());
    this._cleanup = [];
    this.removeAttribute('data-state');
  }

  _start() {
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.setAttribute('data-state', 'ready');
    this.dispatchEvent(new CustomEvent('ready'));

    // ---------- 마우스 따라 보기 ----------
    const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
    let raf = 0;
    const onPointer = (e) => {
      const r = this.getBoundingClientRect();
      if (!r.width) return;
      // 얼굴 가운데(위에서 35%)를 기준으로 방향을 잽니다
      const cx = r.left + r.width * 0.55, cy = r.top + r.height * 0.35;
      const reach = Math.max(r.width, 320);
      target.x = Math.max(-1, Math.min(1, (e.clientX - cx) / reach));
      target.y = Math.max(-1, Math.min(1, (e.clientY - cy) / reach));
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onLeave = () => { target.x = 0; target.y = 0; if (!raf) raf = requestAnimationFrame(tick); };
    const tick = () => {
      cur.x += (target.x - cur.x) * 0.12;
      cur.y += (target.y - cur.y) * 0.12;
      const px = this.clientHeight / SIZE.h; // 원본 1px이 화면에서 몇 px인지
      this._eyes.style.transform = `translate(${cur.x * LOOK.eyeX * px}px, ${cur.y * LOOK.eyeY * px}px)`;
      this._look.style.transform =
        `translateX(${cur.x * LOOK.bodyShift * px}px) rotate(${cur.x * LOOK.bodyTurn}deg)`;
      this._shadow.style.transform = `translateX(${cur.x * LOOK.bodyShift * 0.6 * px}px)`;
      const settled = Math.abs(target.x - cur.x) < 0.001 && Math.abs(target.y - cur.y) < 0.001;
      raf = settled ? 0 : requestAnimationFrame(tick);
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    this._cleanup.push(() => {
      window.removeEventListener('pointermove', onPointer);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      cancelAnimationFrame(raf);
    });

    // ---------- 눈 깜빡임 ----------
    let blinkTimer = 0;
    const blink = () => {
      this._eyeImgs.forEach((img) => img.animate(
        [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0.08)' }, { transform: 'scaleY(1)' }],
        { duration: 170, easing: 'ease-in-out' }
      ));
      blinkTimer = setTimeout(blink, 2600 + Math.random() * 3200);
    };
    if (!reduceMotion) blinkTimer = setTimeout(blink, 2200);
    this._cleanup.push(() => clearTimeout(blinkTimer));

    // ---------- 클릭하면 다시 인사 ----------
    const onClick = () => this.wave();
    this._stage.addEventListener('click', onClick);
    this._cleanup.push(() => this._stage.removeEventListener('click', onClick));

    // ---------- 처음 등장 ----------
    const land = () => this.dispatchEvent(new CustomEvent('land'));
    if (reduceMotion) { land(); return; }
    const drop = this.getAttribute('intro') !== 'pop';
    const waveDelay = drop ? this._introDrop(land) : this._introPop(land);
    if (this.getAttribute('autoplay') !== 'false') {
      const t = setTimeout(() => this.wave(), waveDelay);
      this._cleanup.push(() => clearTimeout(t));
    }
  }

  // 제자리에서 통 튀어나오기. 인사 시작까지 걸리는 시간(ms)을 돌려줍니다.
  _introPop(land) {
    this._bounce.animate(
      [
        { transform: 'translateY(6%) scale(0.86)', opacity: 0 },
        { transform: 'translateY(-2%) scale(1.03)', opacity: 1, offset: 0.6 },
        { transform: 'translateY(0) scale(1)', opacity: 1 },
      ],
      { duration: 650, easing: 'cubic-bezier(.3,.7,.4,1)' }
    );
    const t = setTimeout(land, 400);
    this._cleanup.push(() => clearTimeout(t));
    return 450;
  }

  // 하늘에서 떨어져 쿵 → 웅크림(눈 감음) → 천천히 일어나기. 인사 시작까지 걸리는 시간(ms)을 돌려줍니다.
  _introDrop(land) {
    const D = 1500, IMPACT = 0.28;                 // 전체 길이, 착지 시점(비율)
    const r = this.getBoundingClientRect();
    const fall = -(Math.max(r.bottom, r.height) + 40); // 화면 위쪽 밖에서 출발
    const easeIn = 'cubic-bezier(.55,0,1,.45)', easeOut = 'cubic-bezier(.2,.8,.3,1)';

    // 몸: 낙하(세로로 늘어남) → 착지하며 꾹 눌림 → 웅크린 채 버팀 → 일어나며 살짝 늘었다 제자리
    this._bounce.animate([
      { transform: `translateY(${fall}px) scale(0.92, 1.1)`, easing: easeIn },
      { transform: 'translateY(0) scale(0.92, 1.1)', offset: IMPACT, easing: easeOut },
      { transform: 'translateY(0) scale(1.22, 0.68)', offset: 0.36 },
      { transform: 'translateY(0) scale(1.17, 0.73)', offset: 0.42 },
      { transform: 'translateY(0) scale(1.15, 0.75)', offset: 0.6, easing: easeOut },
      { transform: 'translateY(0) scale(0.96, 1.06)', offset: 0.83 },
      { transform: 'translateY(0) scale(1.02, 0.98)', offset: 0.92 },
      { transform: 'translateY(0) scale(1, 1)' },
    ], { duration: D });

    // 웅크린 동안 눈을 꼭 감았다가 일어나며 뜸
    this._eyeImgs.forEach((img) => img.animate([
      { transform: 'scaleY(1)' },
      { transform: 'scaleY(1)', offset: IMPACT },
      { transform: 'scaleY(0.1)', offset: 0.33 },
      { transform: 'scaleY(0.1)', offset: 0.62 },
      { transform: 'scaleY(1)', offset: 0.7 },
      { transform: 'scaleY(1)' },
    ], { duration: D }));

    // 그림자: 떨어질수록 커지고 진해짐, 착지 때 퍼짐
    this._shadow.animate([
      { scale: '0.25', opacity: 0.15, easing: easeIn },
      { scale: '1.05', opacity: 1, offset: IMPACT },
      { scale: '1.18', opacity: 1, offset: 0.36 },
      { scale: '1.12', opacity: 1, offset: 0.6 },
      { scale: '1', opacity: 1, offset: 0.85 },
      { scale: '1', opacity: 1 },
    ], { duration: D });

    // 착지 순간: 충격파 + 먼지 + 흔들림
    const impactAt = D * IMPACT;
    const fx = { delay: impactAt, easing: 'cubic-bezier(.1,.7,.3,1)' };
    const ring = this.$('.ring');
    ring.style.borderWidth = `${Math.max(2, this.clientHeight * 0.006)}px`;
    ring.animate(
      [{ transform: 'scale(0.3)', opacity: 0.95 }, { transform: 'scale(1.6)', opacity: 0 }],
      { ...fx, duration: 700 }
    );
    const h = this.clientHeight;
    const feet = [[0.44, 0.93], [0.69, 0.965]];       // 왼발·오른발 위치 (가로, 세로 비율)
    this.shadowRoot.querySelectorAll('.dust').forEach((d, i) => {
      const [fx0, fy0] = feet[i % 2];
      const dir = i % 4 < 2 ? -1 : 1;                 // 반은 왼쪽, 반은 오른쪽으로
      const spread = 0.12 + (i % 3) * 0.07;
      d.style.left = `${fx0 * 100 - 6.5}%`;
      d.style.top = `${fy0 * 100 - 7}%`;
      d.animate([
        { transform: 'translate(0,0) scale(0.5)', opacity: 0.9 },
        { transform: `translate(${dir * spread * h}px, ${-(0.03 + (i % 3) * 0.025) * h}px) scale(${1.4 + (i % 2) * 0.6})`, opacity: 0 },
      ], { ...fx, duration: 650 + (i % 3) * 120 });
    });
    const k = h / 600;                               // 캐릭터 크기에 비례한 흔들림
    this._stage.animate([
      { translate: '0 0' },
      { translate: `${-5 * k}px ${4 * k}px` },
      { translate: `${4 * k}px ${-3 * k}px` },
      { translate: `${-3 * k}px ${2 * k}px` },
      { translate: `${2 * k}px 0` },
      { translate: '0 0' },
    ], { duration: 320, delay: impactAt });

    const t = setTimeout(land, impactAt);
    this._cleanup.push(() => clearTimeout(t));
    return D - 50;                                   // 다 일어나자마자 손 인사
  }

  wave() {
    if (this.getAttribute('data-state') !== 'ready' || this._waving) return;
    this._waving = true;
    this.dispatchEvent(new CustomEvent('wave'));
    // 손목을 축으로 바깥쪽(+)·안쪽(-)으로 흔들기. 각도는 손목 이음새가 보이지 않는 범위
    const hand = this._hand.animate(
      [
        { transform: 'rotate(0deg)' },
        { transform: 'rotate(11deg)', offset: 0.14 },
        { transform: 'rotate(-5deg)', offset: 0.3 },
        { transform: 'rotate(11deg)', offset: 0.46 },
        { transform: 'rotate(-5deg)', offset: 0.62 },
        { transform: 'rotate(9deg)', offset: 0.78 },
        { transform: 'rotate(0deg)' },
      ],
      { duration: 1500, easing: 'ease-in-out' }
    );
    // 인사하는 동안 몸도 살짝 들썩이기
    this._bounce.animate(
      [
        { transform: 'translateY(0) rotate(0deg)' },
        { transform: 'translateY(-1.6%) rotate(-1.2deg)', offset: 0.2 },
        { transform: 'translateY(0) rotate(0deg)', offset: 0.45 },
        { transform: 'translateY(-1%) rotate(-0.8deg)', offset: 0.7 },
        { transform: 'translateY(0) rotate(0deg)' },
      ],
      { duration: 1500, easing: 'ease-in-out' }
    );
    hand.finished.finally(() => { this._waving = false; });
  }
}

if (!customElements.get('bodaeri-character')) {
  customElements.define('bodaeri-character', BodaeriCharacter);
}

export { BodaeriCharacter };
