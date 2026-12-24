/**
 * <bodaeri-character> — 보대리 캐릭터 웹 컴포넌트 (원본 이미지 그대로, 2D)
 *
 * 원본 캐릭터 이미지를 몸·손·눈 레이어로 나눠 움직입니다. 캐릭터 모양은 원본과 똑같습니다.
 *   - 처음 나타날 때 통 튀어나오며 손을 흔들어 인사
 *   - 마우스(손가락)를 따라 눈동자와 몸이 살짝 움직임
 *   - 가끔 눈을 깜빡이고, 숨 쉬듯 들썩임
 *   - 캐릭터를 누르면 다시 손 인사
 *
 * 사용법
 *   <script type="module" src="/bodaeri/bodaeri-character.min.js"></script>
 *   <bodaeri-character src="/bodaeri/character/" style="height: 600px"></bodaeri-character>
 *
 * 속성
 *   src       레이어 이미지 폴더 (base.png, hand.png, eye-l.png, eye-r.png, eye-l-ball.png, eye-r-ball.png, eye-l-pupil.png, eye-r-pupil.png). 기본 "character/"
 *   alt       캐릭터 설명 (스크린 리더용). 기본 "손을 흔들며 인사하는 보대리 캐릭터"
 *   autoplay  "false"면 처음 인사를 하지 않음
 *   intro     "none"이면 등장 애니메이션 없이 바로 서 있음 (영상 끝 프레임과 이어 붙일 때)
 *   crop      "head"면 머리만 보여 줌 (손·그림자·손 인사 없음, 눈동자는 마우스를 따라감). 비율 466:376
 *
 * 크기: 높이(height)만 정하면 너비는 원본 비율(630:776)로 맞춰집니다.
 *
 * 이벤트: ready(이미지 준비 완료), wave(인사 시작)
 * 메서드: wave()  다시 손 인사
 */

// 원본 이미지(630x776) 기준 좌표. tools/split-character.py와 같아야 합니다.
const SIZE = { w: 630, h: 776 };
const HAND_PIVOT = '23.81% 50%';          // 손목
const EYES = [
  { name: 'eye-l', origin: '47.05% 32.08%' },
  { name: 'eye-r', origin: '68.32% 37.04%' },
];
// 마우스를 따라가는 정도 (원본 px, 도). 눈 모양은 그대로 두고 눈동자만 눈 안에서 움직입니다.
const LOOK = { pupilX: 5.5, pupilY: 6, bodyTurn: 2.2, bodyShift: 6 };
const PUPIL_SCALE = 0.9; // 눈 안에서 움직일 눈동자 크기 (눈 전체 대비)
// crop="head"일 때 보여 줄 머리 영역 (원본 px)
const HEAD = { x: 150, y: 14, w: 466, h: 376, fadeFrom: 318 };
const pct = (v, of) => `${+(v / of * 100).toFixed(3)}%`;

const TEMPLATE = `
  <style>
    :host { display: inline-block; position: relative; aspect-ratio: ${SIZE.w} / ${SIZE.h}; height: 100%; }
    .stage { position: absolute; inset: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }
    /* 바닥 그림자: 넓고 옅은 바닥 그림자 + 발바닥마다 진한 접지 그림자.
       캐릭터가 비스듬히 서 있어서 왼발(뒤쪽, 원본 y≈726)이 오른발(y≈749)보다 높게 닿습니다. */
    .shadow { position: absolute; inset: 0; pointer-events: none; transition: transform .3s; }
    .shadow i { position: absolute; display: block; border-radius: 50%; }
    .shadow .floor { left: 24%; width: 62%; top: 90.5%; height: 9%; background: radial-gradient(closest-side, rgba(0,35,35,.42), rgba(0,35,35,.18) 60%, rgba(0,35,35,0)); }
    .shadow .foot-l { left: 32%; width: 24.5%; top: 91.3%; height: 4.6%; background: radial-gradient(closest-side, rgba(0,25,25,.78), rgba(0,25,25,.42) 55%, rgba(0,25,25,0)); }
    .shadow .foot-r { left: 57.5%; width: 23.5%; top: 94.1%; height: 4.8%; background: radial-gradient(closest-side, rgba(0,25,25,.8), rgba(0,25,25,.45) 55%, rgba(0,25,25,0)); }
    .look, .breathe, .bounce { position: absolute; inset: 0; transform-origin: 50% 100%; }
    .breathe { animation: breathe 3.4s ease-in-out infinite; }
    img { position: absolute; inset: 0; width: 100%; height: 100%; user-select: none; -webkit-user-drag: none; pointer-events: none; }
    .eyes, .eye { position: absolute; inset: 0; }
    /* 눈 모양(eye-*.png) 밖으로는 눈동자가 보이지 않게 잘라냅니다 */
    .eye { -webkit-mask-size: 100% 100%; mask-size: 100% 100%; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; }
    .hand { transform-origin: ${HAND_PIVOT}; }
    .stage { opacity: 0; }
    :host([data-state="ready"]) .stage { opacity: 1; }
    /* 머리만: 머리 영역이 요소를 꽉 채우도록 무대를 키워 옮기고, 목 아래는 부드럽게 사라지게 */
    :host([crop="head"]) { aspect-ratio: ${HEAD.w} / ${HEAD.h}; overflow: hidden; }
    :host([crop="head"]) .stage {
      inset: auto; left: -${pct(HEAD.x, HEAD.w)}; top: -${pct(HEAD.y, HEAD.h)};
      width: ${pct(SIZE.w, HEAD.w)}; height: ${pct(SIZE.h, HEAD.h)}; cursor: default;
      -webkit-mask-image: linear-gradient(#000 ${pct(HEAD.fadeFrom, SIZE.h)}, transparent ${pct(HEAD.y + HEAD.h, SIZE.h)});
      mask-image: linear-gradient(#000 ${pct(HEAD.fadeFrom, SIZE.h)}, transparent ${pct(HEAD.y + HEAD.h, SIZE.h)});
    }
    :host([crop="head"]) .hand, :host([crop="head"]) .shadow { display: none; }
    :host([crop="head"]) .look { transform-origin: 60% 40%; }
    @keyframes breathe { 0%, 100% { transform: scale(1, 1); } 50% { transform: scale(1.006, 1.014); } }
    @media (prefers-reduced-motion: reduce) { .breathe { animation: none; } }
  </style>
  <div class="stage" role="img">
    <div class="shadow"><i class="floor"></i><i class="foot-l"></i><i class="foot-r"></i></div>
    <div class="look">
      <div class="bounce">
        <div class="breathe">
          <img class="base" alt="" />
          <div class="eyes">${EYES.map((e) => `<div class="eye" data-name="${e.name}" style="transform-origin:${e.origin}"><img class="ball" alt="" /><img class="pupil" style="transform-origin:${e.origin}; transform:scale(${PUPIL_SCALE})" alt="" /></div>`).join('')}</div>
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
    this._eyeEls = [...root.querySelectorAll('.eye')];
    this._pupils = [...root.querySelectorAll('.pupil')];
    this._hand = this.$('.hand');
    this._shadow = this.$('.shadow');
    this._cleanup = [];
  }

  connectedCallback() {
    const dir = (this.getAttribute('src') || 'character/').replace(/\/?$/, '/');
    this._stage.setAttribute('aria-label', this.getAttribute('alt') || (this._headOnly ? '보대리 캐릭터 얼굴' : '손을 흔들며 인사하는 보대리 캐릭터'));
    const imgs = [
      [this.$('.base'), 'base.png'],
      [this._hand, 'hand.png'],
      ...this._eyeEls.flatMap((el) => [
        [el.querySelector('.ball'), `${el.dataset.name}-ball.png`],
        [el.querySelector('.pupil'), `${el.dataset.name}-pupil.png`],
      ]),
    ];
    imgs.forEach(([img, file]) => { img.src = dir + file; });
    this._eyeEls.forEach((el) => {
      const url = `url("${dir}${el.dataset.name}.png")`;
      el.style.webkitMaskImage = url;
      el.style.maskImage = url;
    });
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

  get _headOnly() { return this.getAttribute('crop') === 'head'; }

  _start() {
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.setAttribute('data-state', 'ready');
    this.dispatchEvent(new CustomEvent('ready'));

    // ---------- 마우스 따라 보기 ----------
    const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
    let raf = 0;
    const onPointer = (e) => {
      const r = this._stage.getBoundingClientRect();
      if (!r.width) return;
      // 얼굴 가운데(위에서 35%)를 기준으로 방향을 잽니다
      const cx = r.left + r.width * 0.55, cy = r.top + r.height * 0.35;
      const reach = Math.max(this.getBoundingClientRect().width, 320);
      target.x = Math.max(-1, Math.min(1, (e.clientX - cx) / reach));
      target.y = Math.max(-1, Math.min(1, (e.clientY - cy) / reach));
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onLeave = () => { target.x = 0; target.y = 0; if (!raf) raf = requestAnimationFrame(tick); };
    const tick = () => {
      cur.x += (target.x - cur.x) * 0.12;
      cur.y += (target.y - cur.y) * 0.12;
      const px = this._stage.clientHeight / SIZE.h; // 원본 1px이 화면에서 몇 px인지
      const pupil = `translate(${cur.x * LOOK.pupilX * px}px, ${cur.y * LOOK.pupilY * px}px) scale(${PUPIL_SCALE})`;
      this._pupils.forEach((p) => { p.style.transform = pupil; });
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
      this._eyeEls.forEach((el) => el.animate(
        [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0.08)' }, { transform: 'scaleY(1)' }],
        { duration: 170, easing: 'ease-in-out' }
      ));
      blinkTimer = setTimeout(blink, 2600 + Math.random() * 3200);
    };
    if (!reduceMotion) blinkTimer = setTimeout(blink, 2200);
    this._cleanup.push(() => clearTimeout(blinkTimer));

    // ---------- 클릭하면 다시 인사 ----------
    const onClick = () => { if (!this._headOnly) this.wave(); };
    this._stage.addEventListener('click', onClick);
    this._cleanup.push(() => this._stage.removeEventListener('click', onClick));

    // ---------- 처음 등장: 통 튀어나와 인사 ----------
    if (reduceMotion) return;
    this._bounce.animate(
      [
        { transform: 'translateY(6%) scale(0.86)', opacity: 0 },
        { transform: 'translateY(-2%) scale(1.03)', opacity: 1, offset: 0.6 },
        { transform: 'translateY(0) scale(1)', opacity: 1 },
      ],
      { duration: 650, easing: 'cubic-bezier(.3,.7,.4,1)' }
    );
    if (this.getAttribute('autoplay') !== 'false' && !this._headOnly) {
      const t = setTimeout(() => this.wave(), 450);
      this._cleanup.push(() => clearTimeout(t));
    }
  }

  wave() {
    if (this.getAttribute('data-state') !== 'ready' || this._waving || this._headOnly) return;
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
