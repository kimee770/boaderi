/**
 * 보대리 히어로 3D 캐릭터
 * 캐릭터가 멀리서 걸어 나와 화면 앞에서 손을 흔들며 인사합니다.
 *
 * 필요한 파일
 *   assets/character.glb       리깅된 3D 캐릭터 (걷기 애니메이션 포함 권장)
 *   assets/character-wave.glb  (선택) 같은 캐릭터의 손 흔들기 애니메이션
 *
 * 손 흔들기 애니메이션 파일이 없으면 오른팔 뼈를 코드로 움직여 인사합니다.
 * WebGL을 못 쓰거나 모델을 못 불러오면 2D 이미지 애니메이션으로 바뀝니다.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const CONFIG = {
  modelUrl: 'assets/character.glb',
  waveUrl: 'assets/character-wave.glb',
  characterHeight: 1.6,   // 화면 안에서의 캐릭터 키 (장면 단위)
  startZ: -9,             // 출발 위치 (음수일수록 멀리)
  endZ: 0,                // 도착 위치
  walkDuration: 4.2,      // 걸어오는 시간 (초)
  waveDuration: 2.8,      // 인사 시간 (초)
  bgColor: 0x367c7c,      // 히어로 배경색 (안개 색과 맞춤)
  modelRotationY: 0,      // 모델이 뒤를 보고 있으면 Math.PI 로 바꾸세요
  offsetX: 0.28,          // 넓은 화면에서 캐릭터를 오른쪽으로 옮기는 정도 (글자와 겹치지 않게)
};

const hero = document.getElementById('hero');
const canvas = document.getElementById('hero-canvas');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function useFallback(reason) {
  console.warn('[hero3d] 2D 대체 화면을 씁니다:', reason);
  hero.classList.add('no-3d', 'is-ready');
}

// ---------- 렌더러 · 장면 ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
} catch (err) {
  useFallback(err);
}

if (renderer) init().catch(useFallback);

async function init() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  // 멀리 있을 때는 배경색에 묻혀 흐릿하다가 다가오며 선명해지도록
  scene.fog = new THREE.Fog(CONFIG.bgColor, 7, 17);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

  // 조명: 부드러운 전체광 + 위쪽 키라이트(그림자) + 뒤쪽 림라이트
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2b6767, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(2.5, 5, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -3;
  key.shadow.camera.right = 3;
  key.shadow.camera.top = 3;
  key.shadow.camera.bottom = -3;
  key.shadow.camera.far = 20;
  key.shadow.radius = 6;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xbff7ff, 1.4);
  rim.position.set(-3, 3, -4);
  scene.add(rim);

  // 바닥 그림자만 보이는 투명 바닥
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.ShadowMaterial({ opacity: 0.22 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // ---------- 모델 불러오기 ----------
  const loader = new GLTFLoader();
  const [gltf, waveGltf] = await Promise.all([
    loader.loadAsync(CONFIG.modelUrl),
    loader.loadAsync(CONFIG.waveUrl).catch(() => null), // 없어도 됨
  ]);

  const model = gltf.scene;
  model.rotation.y = CONFIG.modelRotationY;
  model.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.frustumCulled = false; // 스킨 메시가 화면 끝에서 잘리는 것 방지
    }
  });

  // 크기를 맞추고 발이 바닥(y=0)에 닿도록
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const scale = CONFIG.characterHeight / size.y;
  model.scale.setScalar(scale);
  box.setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.y -= box.min.y;
  model.position.z -= center.z;

  // 걸어오는 동안 움직일 부모 그룹
  const actor = new THREE.Group();
  actor.add(model);
  scene.add(actor);

  // ---------- 뼈대 찾기 ----------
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

  // ---------- 애니메이션 클립 ----------
  const mixer = new THREE.AnimationMixer(model);
  const stripRootMotion = (clip) => {
    // 클립 안의 앞뒤 이동은 지우고(제자리 걷기) 위아래 흔들림만 남김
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
  if (walkAction) walkAction.timeScale = 1.15;
  if (waveAction) { waveAction.setLoop(THREE.LoopOnce, 1); waveAction.clampWhenFinished = true; }

  // 바인드 포즈(기본 자세) 저장: 애니메이션이 멈춘 뒤 돌아갈 자세
  const restPose = new Map(bones.map((b) => [b, b.quaternion.clone()]));
  const restorePose = (weight) => {
    for (const [b, q] of restPose) b.quaternion.slerp(q, weight);
  };

  // ---------- 코드로 손 흔들기 (wave 클립이 없을 때) ----------
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion(), tmpQ2 = new THREE.Quaternion();
  const aimBone = (bone, child, dirWorld, weight) => {
    if (!bone || !child || weight <= 0) return;
    bone.updateWorldMatrix(true, true);
    bone.getWorldPosition(tmpA);
    child.getWorldPosition(tmpB);
    const cur = tmpB.sub(tmpA).normalize();
    const delta = tmpQ.setFromUnitVectors(cur, dirWorld);
    const worldQ = bone.getWorldQuaternion(tmpQ2).premultiply(delta);
    const parentQ = new THREE.Quaternion();
    bone.parent.getWorldQuaternion(parentQ);
    const targetLocal = parentQ.invert().multiply(worldQ);
    bone.quaternion.slerp(targetLocal, weight);
    bone.updateWorldMatrix(false, true);
  };
  // 방향은 '캐릭터 기준'으로 적습니다: 캐릭터는 +Z를 보고, 캐릭터의 오른쪽은 -X
  const dir = new THREE.Vector3();
  const modelQ = new THREE.Quaternion();
  const toWorld = (x, y, z) => dir.set(x, y, z).normalize().applyQuaternion(modelQ);
  const childOf = (bone, hand) => hand || bone?.children.find((c) => c.isBone) || null;

  // 클립이 없을 때 기본 자세(T/A 포즈) 대신 팔을 자연스럽게 내린 서 있는 자세
  const standPose = () => {
    aimBone(rUpperArm, rForeArm, toWorld(-0.2, -1, 0.04), 1);
    aimBone(rForeArm, childOf(rForeArm, rHand), toWorld(-0.08, -1, 0.14), 1);
    aimBone(lUpperArm, lForeArm, toWorld(0.2, -1, 0.04), 1);
    aimBone(lForeArm, childOf(lForeArm, lHand), toWorld(0.08, -1, 0.14), 1);
  };
  const proceduralWave = (t, weight) => {
    if (!rUpperArm || !rForeArm || weight <= 0) return;
    const swing = Math.sin(t * 10) * 0.42;
    aimBone(rUpperArm, rForeArm, toWorld(-0.85, 0.32, 0.25), weight);
    aimBone(rForeArm, childOf(rForeArm, rHand), toWorld(-0.05 + swing, 1, 0.25), weight);
  };

  // ---------- 화면 크기 ----------
  const lookTarget = new THREE.Vector3();
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // 좁은 화면(모바일)에서는 조금 더 멀리서 찍어 캐릭터가 잘리지 않게
    const narrow = camera.aspect < 0.9;
    camera.fov = narrow ? 34 : 28;
    // 좁은 화면에서는 캐릭터가 아래쪽 1/3에 오도록 (위쪽은 글자·버튼 자리)
    camera.position.set(0, narrow ? 1.5 : 1.0, narrow ? 8.2 : 5.6);
    lookTarget.set(0, narrow ? 1.45 : 1.05, 0);
    actor.position.x = narrow ? 0 : CONFIG.offsetX;
    camera.lookAt(lookTarget);
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  // ---------- 마우스 쪽으로 살짝 고개(몸) 돌리기 ----------
  const pointer = { x: 0, y: 0 };
  window.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  });

  // ---------- 장면 진행 ----------
  // phase: walk → wave → idle
  let phase = reduceMotion ? 'idle' : 'walk';
  let phaseTime = 0;
  let elapsed = 0;
  const easeOut = (x) => 1 - Math.pow(1 - x, 2.2);

  const startWave = () => {
    phase = 'wave';
    phaseTime = 0;
    if (walkAction) walkAction.fadeOut(0.45);
    if (idleAction) idleAction.fadeOut(0.3);
    if (waveAction) waveAction.reset().fadeIn(0.35).play();
  };
  const startIdle = () => {
    phase = 'idle';
    phaseTime = 0;
    if (waveAction) waveAction.fadeOut(0.5);
    if (idleAction) idleAction.reset().fadeIn(0.5).play();
  };

  if (phase === 'walk') {
    actor.position.z = CONFIG.startZ;
    walkAction?.play();
  } else {
    actor.position.z = CONFIG.endZ;
    idleAction?.play();
  }

  // 캐릭터를 누르면 다시 인사
  canvas.addEventListener('click', () => { if (phase === 'idle') startWave(); });

  hero.classList.add('is-ready');

  // 화면 밖에 있으면 그리기를 멈춰 배터리 절약
  let visible = true;
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(hero);

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!visible) return;
    elapsed += dt;
    phaseTime += dt;

    let waveWeight = 0;
    let turnFollow = 0;

    if (phase === 'walk') {
      const p = Math.min(phaseTime / CONFIG.walkDuration, 1);
      actor.position.z = THREE.MathUtils.lerp(CONFIG.startZ, CONFIG.endZ, easeOut(p));
      // 걷기 클립이 없으면 통통 튀는 걸음으로 대신
      actor.position.y = walkAction ? 0 : Math.abs(Math.sin(phaseTime * 9)) * 0.05;
      actor.rotation.z = walkAction ? 0 : Math.sin(phaseTime * 9) * 0.04;
      if (walkAction) walkAction.timeScale = 1.15 * (1 - 0.6 * Math.pow(p, 3));
      if (p >= 1) startWave();
    } else if (phase === 'wave') {
      actor.position.y = 0;
      actor.rotation.z = 0;
      if (!waveAction) {
        // 올렸다가(0.35초) 흔들고 내리기(마지막 0.5초)
        const up = Math.min(phaseTime / 0.35, 1);
        const down = Math.min(Math.max((CONFIG.waveDuration - phaseTime) / 0.5, 0), 1);
        waveWeight = Math.min(up, down);
      }
      const duration = waveAction ? waveClip.duration : CONFIG.waveDuration;
      turnFollow = 0.3;
      if (phaseTime >= duration) startIdle();
    } else {
      // 숨 쉬듯 살짝 들썩이기
      actor.position.y = Math.sin(elapsed * 2) * 0.012;
      turnFollow = 1;
    }

    // 마우스 방향으로 몸을 살짝 돌림
    const targetRotY = pointer.x * 0.35 * turnFollow;
    actor.rotation.y += (targetRotY - actor.rotation.y) * Math.min(dt * 4, 1);

    mixer.update(dt);

    // 재생 중인 클립이 없을 때는 기본 자세로 부드럽게 돌아가기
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
