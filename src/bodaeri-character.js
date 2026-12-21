/**
 * <bodaeri-character> — 보대리 3D 캐릭터 웹 컴포넌트
 *
 * 캐릭터가 멀리서 걸어 나와 앞에서 손을 흔들며 인사하고, 이후에는 가만히 서서
 * 마우스 쪽으로 몸을 살짝 돌립니다. 캐릭터를 누르면 다시 인사합니다.
 *
 * 사용법
 *   <script type="module" src="/bodaeri/bodaeri-character.min.js"></script>
 *   <bodaeri-character
 *     src="/bodaeri/character.glb"
 *     poster="/bodaeri/character.png"
 *     style="position:absolute; inset:0;">
 *   </bodaeri-character>
 *
 * 속성 (모두 선택, 괄호 안은 기본값)
 *   src            3D 모델 GLB 경로 (character.glb)
 *   wave-src       손 흔들기 애니메이션 GLB 경로. 없으면 팔을 코드로 움직여 인사
 *   poster         3D를 못 쓸 때 보여 줄 이미지 (character.png)
 *   bg-color       배경색. 멀리 있을 때 이 색에 묻혀 보이게 합니다 (#367c7c)
 *   offset-x       넓은 화면에서 캐릭터를 오른쪽으로 옮기는 정도 (0.28, 0이면 가운데)
 *   start-z        출발 거리. 음수일수록 멀리 (-9)
 *   walk-duration  걸어오는 시간(초) (4.2)
 *   wave-duration  인사 시간(초) (2.8)
 *   model-rotation 모델이 뒤를 보고 있으면 180 (0)
 *   autoplay       "false"면 자동으로 시작하지 않음. 스크립트에서 play() 호출 (true)
 *
 * 이벤트
 *   ready     3D 준비 완료 (걸어오기 시작)
 *   arrived   앞에 도착해 인사 시작
 *   fallback  3D를 못 써서 2D 이미지로 대체함
 *
 * 메서드
 *   play()    처음부터 다시 걸어오기
 *   wave()    그 자리에서 다시 인사
 */
import {
  WebGLRenderer, Scene, Fog, Color, PerspectiveCamera, HemisphereLight, DirectionalLight,
  Mesh, PlaneGeometry, ShadowMaterial, Box3, Vector3, Group, Quaternion, AnimationMixer,
  LoopOnce, Clock, MathUtils, SRGBColorSpace, ACESFilmicToneMapping, PCFSoftShadowMap,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const TEMPLATE = `
  <style>
    :host { display: block; position: relative; overflow: hidden; }
    canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: pointer; }
    .fallback {
      display: none; position: absolute; inset: 0;
      align-items: flex-end; justify-content: center; pointer-events: none;
    }
    :host([data-state="fallback"]) canvas { display: none; }
    :host([data-state="fallback"]) .fallback { display: flex; }
    .fallback img {
      height: 76%; max-height: 660px; max-width: 90%; object-fit: contain;
      transform-origin: 50% 100%;
      animation: walk-in 3.2s cubic-bezier(.25,.7,.35,1) both, hello 1.6s ease-in-out 3.2s 2;
    }
    @keyframes walk-in {
      0%   { transform: translateY(-34%) scale(.22); opacity: 0; filter: blur(3px); }
      15%  { opacity: 1; }
      20%  { transform: translateY(-28%) scale(.30) rotate(-3deg); }
      35%  { transform: translateY(-21%) scale(.42) rotate(3deg); }
      50%  { transform: translateY(-14%) scale(.56) rotate(-3deg); }
      65%  { transform: translateY(-8%)  scale(.71) rotate(2deg); }
      80%  { transform: translateY(-3%)  scale(.86) rotate(-1deg); }
      100% { transform: none; opacity: 1; filter: none; }
    }
    @keyframes hello {
      0%, 100% { transform: none; }
      25% { transform: rotate(-3deg) translateY(-6px); }
      75% { transform: rotate(3deg) translateY(-6px); }
    }
    @media (prefers-reduced-motion: reduce) { .fallback img { animation: none; } }
  </style>
  <canvas part="canvas"></canvas>
  <div class="fallback" part="fallback"><img alt="" /></div>
`;

const CHARACTER_HEIGHT = 1.6;

class BodaeriCharacter extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = TEMPLATE;
    this._canvas = this.shadowRoot.querySelector('canvas');
    this._img = this.shadowRoot.querySelector('img');
    this._cleanup = [];
    this._api = null;
  }

  // ---------- 속성 읽기 ----------
  _num(name, fallback) {
    const v = parseFloat(this.getAttribute(name));
    return Number.isFinite(v) ? v : fallback;
  }
  get _config() {
    return {
      src: this.getAttribute('src') || 'character.glb',
      waveSrc: this.getAttribute('wave-src'),
      poster: this.getAttribute('poster') || 'character.png',
      bgColor: this.getAttribute('bg-color') || '#367c7c',
      offsetX: this._num('offset-x', 0.28),
      startZ: this._num('start-z', -9),
      walkDuration: this._num('walk-duration', 4.2),
      waveDuration: this._num('wave-duration', 2.8),
      modelRotation: MathUtils.degToRad(this._num('model-rotation', 0)),
      autoplay: this.getAttribute('autoplay') !== 'false',
    };
  }

  play() { this._api?.play(); }
  wave() { this._api?.wave(); }

  connectedCallback() {
    const config = this._config;
    this._img.src = config.poster;
    const token = (this._token = {});
    this._init(config, token).catch((err) => {
      if (token !== this._token) return; // 이미 화면에서 빠진 경우
      this._useFallback(err);
    });
  }

  disconnectedCallback() {
    // React·Vue 등에서 컴포넌트가 빠질 때 메모리·GPU를 정리
    this._token = null;
    this._cleanup.forEach((fn) => fn());
    this._cleanup = [];
    this._api = null;
    this.removeAttribute('data-state');
  }

  _useFallback(reason) {
    console.warn('[bodaeri-character] 2D 이미지로 대체합니다:', reason);
    this._cleanup.forEach((fn) => fn());
    this._cleanup = [];
    this.setAttribute('data-state', 'fallback');
    this.dispatchEvent(new CustomEvent('fallback', { detail: reason }));
  }

  async _init(config, token) {
    const canvas = this._canvas;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    this._cleanup.push(() => { renderer.setAnimationLoop(null); renderer.dispose(); });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;

    const scene = new Scene();
    scene.fog = new Fog(new Color(config.bgColor), 7, 17);
    const camera = new PerspectiveCamera(28, 1, 0.1, 100);

    scene.add(new HemisphereLight(0xffffff, 0x2b6767, 1.6));
    const key = new DirectionalLight(0xffffff, 2.2);
    key.position.set(2.5, 5, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, far: 20 });
    key.shadow.radius = 6;
    scene.add(key);
    const rim = new DirectionalLight(0xbff7ff, 1.4);
    rim.position.set(-3, 3, -4);
    scene.add(rim);

    const ground = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: 0.22 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // ---------- 모델 ----------
    const loader = new GLTFLoader();
    const [gltf, waveGltf] = await Promise.all([
      loader.loadAsync(config.src),
      config.waveSrc ? loader.loadAsync(config.waveSrc).catch(() => null) : null,
    ]);
    if (token !== this._token) return; // 불러오는 사이 화면에서 빠짐

    const model = gltf.scene;
    model.rotation.y = config.modelRotation;
    model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    this._cleanup.push(() => model.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      [].concat(o.material).forEach((m) => {
        Object.values(m).forEach((v) => v?.isTexture && v.dispose());
        m.dispose();
      });
    }));

    const box = new Box3().setFromObject(model);
    model.scale.setScalar(CHARACTER_HEIGHT / box.getSize(new Vector3()).y);
    box.setFromObject(model);
    const center = box.getCenter(new Vector3());
    model.position.set(model.position.x - center.x, model.position.y - box.min.y, model.position.z - center.z);

    const actor = new Group();
    actor.add(model);
    scene.add(actor);

    // ---------- 뼈대 ----------
    const bones = [];
    model.traverse((o) => { if (o.isBone) bones.push(o); });
    const findBone = (patterns) => {
      for (const p of patterns) {
        const b = bones.find((bone) => p.test(bone.name));
        if (b) return b;
      }
      return null;
    };
    const hips = findBone([/hips$/i, /pelvis/i, /root/i]) || bones[0] || null;
    const rUpperArm = findBone([/right_?arm$/i, /rightupperarm/i, /upperarm[_.]?r$/i, /arm[_.]r$/i]);
    const rForeArm = findBone([/right_?fore_?arm$/i, /rightlowerarm/i, /(lower|fore)arm[_.]?r$/i]);
    const rHand = findBone([/right_?hand$/i, /hand[_.]?r$/i]);
    const lUpperArm = findBone([/left_?arm$/i, /leftupperarm/i, /upperarm[_.]?l$/i, /arm[_.]l$/i]);
    const lForeArm = findBone([/left_?fore_?arm$/i, /leftlowerarm/i, /(lower|fore)arm[_.]?l$/i]);
    const lHand = findBone([/left_?hand$/i, /hand[_.]?l$/i]);

    // ---------- 애니메이션 ----------
    const mixer = new AnimationMixer(model);
    const stripRootMotion = (clip) => {
      if (!hips) return clip;
      for (const track of clip.tracks) {
        if (track.name === `${hips.name}.position`) {
          const v = track.values;
          const x0 = v[0], z0 = v[2];
          for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; }
        }
      }
      return clip;
    };
    const pickClip = (clips, re) => clips.find((c) => re.test(c.name)) || null;
    const walkClip = gltf.animations.length
      ? stripRootMotion(pickClip(gltf.animations, /walk/i) || gltf.animations[0])
      : null;
    const waveClip = waveGltf?.animations?.length
      ? stripRootMotion(waveGltf.animations[0])
      : pickClip(gltf.animations, /wave|hello/i);
    const idleClip = pickClip(gltf.animations, /idle|breath/i);

    const walkAction = walkClip ? mixer.clipAction(walkClip) : null;
    const waveAction = waveClip ? mixer.clipAction(waveClip) : null;
    const idleAction = idleClip ? mixer.clipAction(idleClip) : null;
    if (waveAction) { waveAction.setLoop(LoopOnce, 1); waveAction.clampWhenFinished = true; }

    const restPose = new Map(bones.map((b) => [b, b.quaternion.clone()]));
    const restorePose = (w) => { for (const [b, q] of restPose) b.quaternion.slerp(q, w); };

    // ---------- 코드로 팔 움직이기 ----------
    const tmpA = new Vector3(), tmpB = new Vector3();
    const tmpQ = new Quaternion(), tmpQ2 = new Quaternion(), parentQ = new Quaternion();
    const aimBone = (bone, child, dirWorld, weight) => {
      if (!bone || !child || weight <= 0) return;
      bone.updateWorldMatrix(true, true);
      bone.getWorldPosition(tmpA);
      child.getWorldPosition(tmpB);
      const delta = tmpQ.setFromUnitVectors(tmpB.sub(tmpA).normalize(), dirWorld);
      const worldQ = bone.getWorldQuaternion(tmpQ2).premultiply(delta);
      bone.parent.getWorldQuaternion(parentQ);
      bone.quaternion.slerp(parentQ.invert().multiply(worldQ), weight);
      bone.updateWorldMatrix(false, true);
    };
    // 방향은 캐릭터 기준: 캐릭터는 +Z를 보고, 캐릭터의 오른쪽은 -X
    const dir = new Vector3();
    const modelQ = new Quaternion();
    const toWorld = (x, y, z) => dir.set(x, y, z).normalize().applyQuaternion(modelQ);
    const childOf = (bone, hand) => hand || bone?.children.find((c) => c.isBone) || null;
    const standPose = () => {
      aimBone(rUpperArm, rForeArm, toWorld(-0.2, -1, 0.04), 1);
      aimBone(rForeArm, childOf(rForeArm, rHand), toWorld(-0.08, -1, 0.14), 1);
      aimBone(lUpperArm, lForeArm, toWorld(0.2, -1, 0.04), 1);
      aimBone(lForeArm, childOf(lForeArm, lHand), toWorld(0.08, -1, 0.14), 1);
    };
    // 인사 자세: 팔꿈치를 굽혀 손을 앞쪽 볼 옆으로 올리고, 팔뚝을 좌우로 흔듭니다.
    // 머리가 크고 팔이 짧은 캐릭터라 손을 머리 위·옆으로 올리면 어색해서 앞쪽에서 흔듭니다.
    // fore는 흔들 때 얼굴에 가장 가까운 위치. 여기서 바깥쪽(-X)으로만 swing만큼 흔들어 손이 얼굴을 파고들지 않게 합니다.
    const WAVE = { upper: [-0.7, -0.05, 0.72], fore: [-0.32, 0.9, 0.42], swing: 0.3, speed: 9 };
    const proceduralWave = (t, weight) => {
      if (!rUpperArm || !rForeArm || weight <= 0) return;
      const swing = -(0.5 + 0.5 * Math.sin(t * WAVE.speed)) * WAVE.swing;
      aimBone(rUpperArm, rForeArm, toWorld(...WAVE.upper), weight);
      aimBone(rForeArm, childOf(rForeArm, rHand), toWorld(WAVE.fore[0] + swing, WAVE.fore[1], WAVE.fore[2]), weight);
    };

    // ---------- 크기 ----------
    const lookTarget = new Vector3();
    const resize = () => {
      const w = this.clientWidth || 1, h = this.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const narrow = camera.aspect < 0.9; // 세로로 긴 화면(모바일)
      camera.fov = narrow ? 34 : 28;
      camera.position.set(0, narrow ? 1.5 : 1.0, narrow ? 8.2 : 5.6);
      lookTarget.set(0, narrow ? 1.45 : 1.05, 0);
      actor.position.x = narrow ? 0 : config.offsetX;
      camera.lookAt(lookTarget);
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(this);
    this._cleanup.push(() => ro.disconnect());
    resize();

    const pointer = { x: 0 };
    const onPointer = (e) => { pointer.x = (e.clientX / window.innerWidth) * 2 - 1; };
    window.addEventListener('pointermove', onPointer);
    this._cleanup.push(() => window.removeEventListener('pointermove', onPointer));

    // ---------- 진행: walk → wave → idle ----------
    let phase = 'idle';
    let phaseTime = 0;
    let elapsed = 0;
    const easeOut = (x) => 1 - Math.pow(1 - x, 2.2);

    const startWalk = () => {
      phase = 'walk';
      phaseTime = 0;
      actor.position.z = config.startZ;
      idleAction?.fadeOut(0.2);
      waveAction?.stop();
      walkAction?.reset().setEffectiveWeight(1).play();
    };
    const startWave = () => {
      phase = 'wave';
      phaseTime = 0;
      walkAction?.fadeOut(0.45);
      idleAction?.fadeOut(0.3);
      waveAction?.reset().fadeIn(0.35).play();
      this.dispatchEvent(new CustomEvent('arrived'));
    };
    const startIdle = () => {
      phase = 'idle';
      phaseTime = 0;
      waveAction?.fadeOut(0.5);
      idleAction?.reset().fadeIn(0.5).play();
    };

    this._api = {
      play: () => (reduceMotion ? startWave() : startWalk()),
      wave: () => { if (phase !== 'walk') startWave(); },
    };

    actor.position.z = 0;
    if (config.autoplay && !reduceMotion) startWalk();
    else idleAction?.play();

    const onClick = () => this._api?.wave();
    canvas.addEventListener('click', onClick);
    this._cleanup.push(() => canvas.removeEventListener('click', onClick));

    let visible = true;
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(this);
    this._cleanup.push(() => io.disconnect());

    this.setAttribute('data-state', 'ready');
    this.dispatchEvent(new CustomEvent('ready'));

    const clock = new Clock();
    renderer.setAnimationLoop(() => {
      const dt = Math.min(clock.getDelta(), 0.05);
      if (!visible) return;
      elapsed += dt;
      phaseTime += dt;

      let waveWeight = 0;
      let turnFollow = 0;

      if (phase === 'walk') {
        const p = Math.min(phaseTime / config.walkDuration, 1);
        actor.position.z = MathUtils.lerp(config.startZ, 0, easeOut(p));
        actor.position.y = walkAction ? 0 : Math.abs(Math.sin(phaseTime * 9)) * 0.05;
        actor.rotation.z = walkAction ? 0 : Math.sin(phaseTime * 9) * 0.04;
        if (walkAction) walkAction.timeScale = 1.15 * (1 - 0.6 * Math.pow(p, 3));
        if (p >= 1) startWave();
      } else if (phase === 'wave') {
        if (!waveAction) {
          const up = Math.min(phaseTime / 0.35, 1);
          const down = Math.min(Math.max((config.waveDuration - phaseTime) / 0.5, 0), 1);
          waveWeight = Math.min(up, down);
        }
        // 인사하는 동안 손 쪽으로 몸을 살짝 기울이고, 흔드는 박자에 맞춰 통통 튀기
        const ease = waveAction ? 1 : waveWeight;
        actor.rotation.z = 0.07 * ease;
        actor.position.y = Math.abs(Math.sin(phaseTime * WAVE.speed)) * 0.012 * ease;
        turnFollow = 0.3;
        if (phaseTime >= (waveAction ? waveClip.duration : config.waveDuration)) startIdle();
      } else {
        actor.position.y = Math.sin(elapsed * 2) * 0.012;
        actor.rotation.z *= 1 - Math.min(dt * 6, 1);
        turnFollow = 1;
      }

      const targetRotY = pointer.x * 0.35 * turnFollow;
      actor.rotation.y += (targetRotY - actor.rotation.y) * Math.min(dt * 4, 1);

      mixer.update(dt);
      const anyClipPlaying = [walkAction, waveAction, idleAction].some(
        (a) => a && a.isRunning() && a.getEffectiveWeight() > 0.01
      );
      model.getWorldQuaternion(modelQ);
      if (!anyClipPlaying) {
        restorePose(Math.min(dt * 6, 1));
        standPose();
      }
      proceduralWave(phaseTime, waveWeight);

      renderer.render(scene, camera);
    });
  }
}

if (!customElements.get('bodaeri-character')) {
  customElements.define('bodaeri-character', BodaeriCharacter);
}

export { BodaeriCharacter };
