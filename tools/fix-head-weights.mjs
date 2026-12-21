// 목 위쪽(헬멧·얼굴·귀)의 점들을 머리 뼈에만 붙게 다시 연결합니다.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const [,, input, output] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
const skin = doc.getRoot().listSkins()[0];
const names = skin.listJoints().map((j) => j.getName());
const HEAD = names.indexOf('Head');
const headFamily = new Set(['Head', 'headfront', 'head_end'].map((n) => names.indexOf(n)));
const Y0 = 0.50, Y1 = 0.545; // 이 사이는 부드럽게 섞고, Y1 위는 머리에 100%
let changed = 0;
for (const prim of doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) {
  const pos = prim.getAttribute('POSITION'), J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0');
  const p = [], j = [], w = [];
  for (let i = 0; i < pos.getCount(); i++) {
    pos.getElement(i, p);
    if (p[1] < Y0) continue;
    const t = Math.min((p[1] - Y0) / (Y1 - Y0), 1);
    J.getElement(i, j); W.getElement(i, w);
    let moved = 0;
    for (let k = 0; k < 4; k++) {
      if (w[k] > 0 && !headFamily.has(j[k])) { const d = w[k] * t; w[k] -= d; moved += d; }
    }
    if (moved < 1e-4) continue;
    // 머리 뼈 칸에 더하거나, 없으면 가장 작은 칸을 머리 뼈로 바꿈
    let slot = j.findIndex((jj, k) => jj === HEAD && w[k] > 0);
    if (slot < 0) { slot = w.indexOf(Math.min(...w)); moved += w[slot]; j[slot] = HEAD; w[slot] = 0; }
    w[slot] += moved;
    const sum = w.reduce((a, b) => a + b, 0);
    for (let k = 0; k < 4; k++) w[k] /= sum;
    J.setElement(i, j); W.setElement(i, w);
    changed++;
  }
}
await io.write(output, doc);
console.log('re-weighted vertices:', changed);
