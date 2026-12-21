"""원본 캐릭터 이미지를 애니메이션용 레이어로 나눕니다.

assets/character.png 하나에서
  assets/2d/base.png   손과 눈을 뺀 몸 (빈 자리는 주변 색으로 채움)
  assets/2d/hand.png   흔들 손 (장갑 + 손목 띠)
  assets/2d/eye-l.png  왼쪽 눈 (화면 기준)
  assets/2d/eye-r.png  오른쪽 눈
  assets/2d/eye-l-pupil.png, eye-r-pupil.png  눈동자(피부 테두리 없는 검은 부분)
  assets/2d/eye-l-ball.png, eye-r-ball.png  눈 바탕(하이라이트를 지우고 살짝 밝힌 홍채색).
      화면에서는 눈 바탕을 고정하고, 그 위의 눈(검은 동공 + 하이라이트)을 줄여서
      눈 모양 안에서만 움직이게 해 '눈동자'가 굴러가는 것처럼 보이게 합니다.
을 만듭니다. 모든 레이어는 원본과 같은 크기(630x776)라 그대로 겹치면 원본과 똑같습니다.
"""
import numpy as np, cv2
from PIL import Image

SRC, OUT = 'assets/character.png', 'assets/2d/'
im = np.array(Image.open(SRC).convert('RGBA'))
H, W = im.shape[:2]
alpha = im[..., 3]

# ---------- 손: 장갑 + 손목 띠 ----------
# 손목 띠 아래 가장자리 (여기를 경계로 소매와 나뉨)
cuff_edge = [(98, 390), (115, 396), (150, 396), (172, 388), (185, 374), (194, 356), (202, 346)]
hand_poly = np.array([(10, 190), (166, 190), (166, 257), (199, 257), (199, 320), (212, 320), (212, 343), *cuff_edge[::-1], (60, 386), (10, 386)], np.int32)
poly = np.zeros((H, W), np.uint8)
cv2.fillPoly(poly, [hand_poly], 1)
hand_mask = (poly > 0) & (alpha > 0)
# 손끝이 닿아 있는 귀(청록색)는 빼고 흰 장갑만: 손목 띠(아래쪽)는 청록색이라 위쪽에만 적용
rgbi = im[..., :3].astype(int)
teal = (rgbi[..., 1] > rgbi[..., 0] + 25) | (rgbi[..., :3].mean(-1) < 90)
upper = np.zeros((H, W), bool); upper[:300, 150:] = True
hand_mask &= ~(teal & upper)
# 장갑에서 떨어져 나온 작은 조각 제거
n_, lab_, st_, _ = cv2.connectedComponentsWithStats(hand_mask.astype(np.uint8))
keep = 1 + int(np.argmax(st_[1:, 4]))
hand_mask = lab_ == keep

hand = im.copy()
hand[~hand_mask] = 0

# ---------- 눈 ----------
lum = im[..., :3].astype(int).mean(-1)
dark = ((lum < 45) & (alpha > 200)).astype(np.uint8)
dark[:200] = 0; dark[330:] = 0; dark[:, :260] = 0
n, lab, st, _ = cv2.connectedComponentsWithStats(dark)
eyes = sorted([i for i in range(1, n) if 1000 < st[i, 4] < 2000], key=lambda i: st[i, 0])
assert len(eyes) == 2, eyes
eye_masks = []
pupil_masks = []  # 피부 테두리 없이 까만 부분만 (움직이는 눈동자용)
for i in eyes:
    m = (lab == i).astype(np.uint8)
    # 안쪽 하이라이트(흰 점)까지 포함하도록 구멍 메우기
    ff = m.copy(); h2 = np.zeros((H + 2, W + 2), np.uint8)
    cv2.floodFill(ff, h2, (0, 0), 1)
    filled = m | (1 - ff)
    eye_masks.append(cv2.dilate(filled, np.ones((5, 5), np.uint8)) > 0)
    pupil_masks.append(filled > 0)

# ---------- 몸(base) ----------
base = im.copy()
# 손 자리는 투명하게
base[hand_mask] = 0
# 손목 띠 아래에서 손이 움직일 때 틈이 보이지 않게, 띠 자리를 소매로 채움(띠 아래 소매를 위로 뒤집어 복사)
edge = np.full(W, -1)
pts = np.array(cuff_edge)
for x in range(pts[0, 0], pts[-1, 0] + 1):
    edge[x] = int(round(np.interp(x, pts[:, 0], pts[:, 1])))
for x in range(W):
    e = edge[x]
    if e < 0: continue
    # 오른쪽 끝은 경계가 비스듬해 위아래로 뒤집어 복사하면 바깥에 점이 생기므로 얕게만 채움
    for y in range(e - (22 if x < 186 else 3), e + 3):
        src = 2 * (e + 3) - y
        if 0 <= src < H and hand_mask[y, x] and im[src, x, 3] > 250:
            base[y, x] = im[src, x]
# 눈 자리는 피부색으로 채움
eye_any = np.zeros((H, W), np.uint8)
for m in eye_masks: eye_any |= m.astype(np.uint8)
bgr = cv2.cvtColor(base[..., :3], cv2.COLOR_RGB2BGR)
filled = cv2.inpaint(bgr, cv2.dilate(eye_any, np.ones((3, 3), np.uint8)), 9, cv2.INPAINT_TELEA)
base[..., :3] = cv2.cvtColor(filled, cv2.COLOR_BGR2RGB)

Image.fromarray(base).save(OUT + 'base.png', optimize=True)
Image.fromarray(hand).save(OUT + 'hand.png', optimize=True)
for name, m, pm in zip(('eye-l', 'eye-r'), eye_masks, pupil_masks):
    e = im.copy(); e[~m] = 0
    Image.fromarray(e).save(OUT + name + '.png', optimize=True)
    # 눈 바탕: 하이라이트(밝은 점)를 어두운 색으로 메우고, 가운데가 조금 밝은 홍채 톤으로
    ball = e.copy()
    rgb = ball[..., :3].astype(np.float32)
    ys, xs = np.nonzero(m)
    cy, cx = ys.mean(), xs.mean()
    ry, rx = (ys.max() - ys.min()) / 2, (xs.max() - xs.min()) / 2
    yy, xx = np.mgrid[0:H, 0:W]
    d = np.sqrt(((yy - cy) / ry) ** 2 + ((xx - cx) / rx) ** 2)
    iris = np.array([84, 58, 44], np.float32)      # 짙은 갈색 홍채
    rim = np.array([30, 20, 16], np.float32)       # 가장자리는 거의 검정
    t = np.clip(d, 0, 1)[..., None]
    col = iris * (1 - t) + rim * t
    inside = m & (ball[..., 3] > 0)
    keep_edge = inside & (rgb.mean(-1) > 120) & (d > 0.85)   # 피부와 닿는 바깥 테두리는 원본 유지
    fill = inside & ~keep_edge
    rgb[fill] = col[fill]
    ball[..., :3] = rgb.astype(np.uint8)
    Image.fromarray(ball).save(OUT + name + '-ball.png', optimize=True)
    # 눈동자: 피부 테두리를 뺀 검은 부분 + 하이라이트, 가장자리는 부드럽게
    pupil = im.copy()
    a = cv2.GaussianBlur(cv2.erode(pm.astype(np.uint8) * 255, np.ones((3, 3), np.uint8)), (0, 0), 0.8)
    pupil[..., 3] = np.minimum(pupil[..., 3], a)
    pupil[a == 0] = 0
    Image.fromarray(pupil).save(OUT + name + '-pupil.png', optimize=True)
    ys, xs = np.nonzero(m)
    print(name, 'center', round(xs.mean() / W * 100, 2), '%', round(ys.mean() / H * 100, 2), '%')
print('hand pivot (wrist)', round(150 / W * 100, 2), '%', round(388 / H * 100, 2), '%')
