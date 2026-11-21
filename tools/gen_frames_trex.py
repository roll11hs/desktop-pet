"""Membuat semua frame animasi untuk karakter T-REX dari SATU gambar (assets/characters/trex/character.png).
Sama seperti gen_frames.py (Melody): gambar asli digeser/diregangkan, hanya MATA yang diganti (inpaint + gambar sederhana);
mulut yang menganga dibiarkan seperti aslinya (mata sedih + mulut menganga = menangis kencang, mata bahagia = mengaum riang).
Jalankan:  python tools/gen_frames_trex.py   (butuh pillow, numpy, scipy, opencv-python)"""
import json, math, os
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CDIR = os.path.join(ROOT, 'assets', 'characters', 'trex')
SRC = os.path.join(CDIR, 'character.png')
OUT = os.path.join(CDIR, 'frames')
CW, CH, FEET = 520, 480, 14
TARGET_W = 376                                          # lebar karakter di kanvas = sama dengan karakter lain (ukuran jendela tidak berubah)
INK = (66, 34, 36, 255)
S = 4

src = Image.open(SRC).convert('RGBA')
a = np.array(src)
ys, xs = np.where(a[..., 3] > 20)
X0, X1, Y0, Y1 = xs.min(), xs.max(), ys.min(), ys.max()
char = src.crop((X0, Y0, X1 + 1, Y1 + 1))
K = TARGET_W / char.size[0]
char = char.resize((TARGET_W, round(char.size[1] * K)), Image.LANCZOS)
cw, chh = char.size
ox, oy = (CW - cw) // 2, CH - FEET - chh
base = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); base.alpha_composite(char, (ox, oy))
PX, PY, H = CW / 2, CH - FEET, chh
toC = lambda x, y: ((x - X0) * K + ox, (y - Y0) * K + oy)   # koordinat gambar asli -> kanvas

# mata (koordinat gambar asli): pusat & setengah lebar/tinggi. Mata kanan lebih besar (karakter menghadap sedikit ke kiri).
def eye(cx, cy, rx, ry):
    c = toC(cx, cy); return {'c': c, 'rx': rx * K, 'ry': ry * K}
EYE_L = eye(117, 160, 21, 26.5); EYE_R = eye(278, 173, 31, 30)
EYES = [EYE_L, EYE_R]

arr = np.array(base)
dark = (arr[..., 0] < 120) & (arr[..., 1] < 90) & (arr[..., 2] < 100) & (arr[..., 3] > 200)
def eye_mask(E):
    cx, cy = E['c']; box = np.zeros(dark.shape, bool)
    box[int(cy - E['ry'] * 1.5):int(cy + E['ry'] * 1.5), int(cx - E['rx'] * 1.5):int(cx + E['rx'] * 1.5)] = True
    return ndi.binary_dilation(ndi.binary_fill_holes(dark & box), iterations=4)
M_EYES = eye_mask(EYE_L) | eye_mask(EYE_R)

def inpaint(img, mask):
    rgb = cv2.cvtColor(np.array(img)[..., :3], cv2.COLOR_RGB2BGR)
    out = cv2.inpaint(rgb, (mask * 255).astype(np.uint8), 5, cv2.INPAINT_TELEA)
    res = np.array(img).copy(); res[..., :3] = cv2.cvtColor(out, cv2.COLOR_BGR2RGB)
    return Image.fromarray(res)
CLEAN_E = inpaint(base, M_EYES)

# ---------- alat gambar (supersampled) ----------
class Layer:
    def __init__(self): self.im = Image.new('RGBA', (CW * S, CH * S), (0, 0, 0, 0)); self.d = ImageDraw.Draw(self.im)
    def P(self, x, y): return (x * S, y * S)
    def ell(self, cx, cy, rx, ry, fill, outline=None, w=0):
        self.d.ellipse([(cx - rx) * S, (cy - ry) * S, (cx + rx) * S, (cy + ry) * S], fill=fill, outline=outline, width=int(w * S))
    def line(self, pts, w, color=INK):
        P = [self.P(*p) for p in pts]; self.d.line(P, fill=color, width=int(w * S), joint='curve')
        r = w * S / 2
        for p in (P[0], P[-1]): self.d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=color)
    def arc(self, cx, cy, rx, ry, a0, a1, w, color=INK):
        pts = [(cx + rx * math.cos(math.radians(t)), cy + ry * math.sin(math.radians(t))) for t in np.linspace(a0, a1, 40)]
        self.line(pts, w, color)
    def poly(self, pts, fill, outline=None, w=0):
        self.d.polygon([self.P(*p) for p in pts], fill=fill)
        if outline: self.line(pts + [pts[0]], w, outline)
    def apply(self, img):
        out = img.copy(); out.alpha_composite(self.im.resize((CW, CH), Image.LANCZOS)); return out

def eye_open(L, cx, cy, sx=1.0, sy=1.0, dx=0, dy=0):
    rx, ry = RX * sx, RY * sy; cx += dx; cy += dy
    L.ell(cx, cy, rx, ry, INK)
    L.ell(cx, cy + ry * 0.38, rx * 0.8, ry * 0.5, (125, 86, 64, 255))      # bagian bawah sedikit lebih terang
    L.ell(cx, cy - ry * 0.12, rx, ry * 0.9, INK)                            # tutup sambungan
    L.ell(cx - rx * 0.28, cy - ry * 0.42, 4.6 * sx, 4.6 * sx, (255, 255, 255, 255))
def eye_happy(L, cx, cy, w=1.0):  L.arc(cx, cy + 6, 11 * w, 9 * w, 200, 340, 5.2)      # ^
def eye_sleepy(L, cx, cy):        L.arc(cx, cy - 4, 11, 8, 20, 160, 5.2)               # ‿
def heart(L, cx, cy, r, color=(255, 82, 130, 255)):
    pts = []
    for t in np.linspace(0, 2 * math.pi, 60):
        x = 16 * math.sin(t) ** 3; y = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
        pts.append((cx + x * r / 16, cy + y * r / 16 + r * 0.1))
    L.poly(pts, color); L.ell(cx - r * 0.35, cy - r * 0.3, r * 0.18, r * 0.14, (255, 205, 220, 255))
def star(L, cx, cy, r, fill=(255, 214, 64, 255), edge=(224, 148, 20, 255)):
    pts = [(cx + (r if i % 2 == 0 else r * 0.46) * math.sin(i * math.pi / 5), cy - (r if i % 2 == 0 else r * 0.46) * math.cos(i * math.pi / 5)) for i in range(10)]
    L.poly(pts, fill, edge, 2.2); L.ell(cx - r * 0.2, cy - r * 0.2, r * 0.13, r * 0.13, (255, 255, 255, 230))
def spiral(L, cx, cy, r):
    pts = [(cx + (r * t / (5 * math.pi)) * math.cos(t), cy + (r * t / (5 * math.pi)) * math.sin(t)) for t in np.linspace(0.3, 5 * math.pi, 80)]
    L.line(pts, 3.2)
def sparkle(L, cx, cy, r, color=(255, 226, 90, 255)):
    pts = []
    for i in range(8):
        rr = r if i % 2 == 0 else r * 0.28; ang = i * math.pi / 4
        pts.append((cx + rr * math.sin(ang), cy - rr * math.cos(ang)))
    L.poly(pts, color); 
def tear(L, cx, cy, r=6):
    L.poly([(cx, cy - r * 1.6), (cx - r, cy + r * 0.2), (cx, cy + r * 1.1), (cx + r, cy + r * 0.2)], (150, 205, 255, 255)); L.ell(cx, cy + r * 0.2, r, r, (150, 205, 255, 255))
def anger(L, cx, cy, r=15):
    c = (226, 48, 60, 255)
    for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        L.arc(cx + sx * r * 0.55, cy + sy * r * 0.55, r * 0.55, r * 0.55, {(-1, -1): 0, (1, -1): 90, (-1, 1): 270, (1, 1): 180}[(sx, sy)], {(-1, -1): 90, (1, -1): 180, (-1, 1): 360, (1, 1): 270}[(sx, sy)], 3.6, c)
def blush(L, strength=70):
    for c in (CHL, CHR): L.ell(c[0], c[1], 17, 12, (255, 96, 110, strength))


# ---- gambar mata (relatif terhadap ukuran tiap mata) ----
def eye_open(L, E, sx=1.0, sy=1.0, dx=0, dy=0):
    cx, cy = E['c']; rx, ry = E['rx'] * sx * 0.92, E['ry'] * sy * 0.92; cx += dx; cy += dy
    L.ell(cx, cy, rx, ry, INK)
    L.ell(cx, cy + ry * 0.4, rx * 0.8, ry * 0.5, (112, 62, 58, 255))
    L.ell(cx, cy - ry * 0.12, rx, ry * 0.9, INK)
    L.ell(cx - rx * 0.28, cy - ry * 0.38, rx * 0.22, rx * 0.22, (255, 255, 255, 255))
def eye_happy(L, E, w=1.0):  cx, cy = E['c']; L.arc(cx, cy + E['ry'] * 0.25, E['rx'] * 0.95 * w, E['ry'] * 0.7 * w, 200, 340, 6.2)
def eye_sleepy(L, E):        cx, cy = E['c']; L.arc(cx, cy - E['ry'] * 0.3, E['rx'] * 0.95, E['ry'] * 0.6, 20, 160, 6.2)
def brow_sad(L, E, s):       # s=+1 mata kiri, -1 mata kanan: ujung dalam lebih tinggi
    cx, cy = E['c']; rx, ry = E['rx'], E['ry']
    L.line([(cx - s * rx * 0.95, cy - ry * 0.85), (cx + s * rx * 0.85, cy - ry * 1.3)], 5.6)

EC = [EYE_L, EYE_R]
def make(kind):
    L = Layer()
    if kind == 'open': return base.copy()
    img = CLEAN_E
    if kind == 'sleepy':   [eye_sleepy(L, E) for E in EC]
    elif kind == 'happy':  [eye_happy(L, E) for E in EC]
    elif kind == 'angry':
        img = base.copy(); anger(L, toC(318, 90)[0], toC(318, 90)[1], 27)
    elif kind in ('sad', 'sad2'):
        ty = 0 if kind == 'sad' else 16
        for E, s in ((EYE_L, 1), (EYE_R, -1)):
            eye_open(L, E, 1.05, 1.0); brow_sad(L, E, s)
            cx, cy = E['c']
            tear(L, cx - s * E['rx'] * 0.35, cy + E['ry'] * 1.2 + ty, 6.5)
    elif kind == 'surprise':
        [eye_open(L, E, 1.15, 1.15) for E in EC]; ex, ey = toC(330, 100)
        L.poly([(ex - 7, ey - 24), (ex + 7, ey - 24), (ex + 4, ey + 10), (ex - 4, ey + 10)], (255, 120, 40, 255)); L.ell(ex, ey + 22, 6, 6, (255, 120, 40, 255))
    elif kind == 'heart':  [heart(L, E['c'][0], E['c'][1] + 1, E['ry'] * 0.95) for E in EC]
    elif kind == 'star':   [star(L, E['c'][0], E['c'][1], E['ry'] * 0.95) for E in EC]
    elif kind == 'laugh':
        [eye_happy(L, E, 1.05) for E in EC]
        tear(L, EYE_L['c'][0] - 22, EYE_L['c'][1] + 24); tear(L, EYE_R['c'][0] + 30, EYE_R['c'][1] + 28)
    elif kind == 'bleh':   eye_happy(L, EYE_L); eye_open(L, EYE_R, 1.0, 1.0); sparkle(L, toC(330, 112)[0], toC(330, 112)[1], 14)
    elif kind == 'dizzy':  [spiral(L, E['c'][0], E['c'][1], E['ry'] * 0.85) for E in EC]
    elif kind == 'derp':   eye_open(L, EYE_L, dx=7); eye_open(L, EYE_R, dx=-9)
    elif kind == 'kiss':
        eye_open(L, EYE_L); eye_sleepy(L, EYE_R)
        for (x, y, r) in ((372, 120, 15), (338, 70, 11)): heart(L, *toC(x, y), r * K * 1.3, (235, 52, 104, 255))
    else: raise ValueError(kind)
    return L.apply(img)
FACE = {k: make(k) for k in ['open', 'sleepy', 'happy', 'angry', 'sad', 'sad2', 'surprise', 'heart', 'star', 'laugh', 'bleh', 'dizzy', 'derp', 'kiss']}

# ---------- gerakan ----------
yy_g, xx_g = np.mgrid[0:CH, 0:CW].astype(np.float32)
def warp(img, dx=0, dy=0, rot=0, sx=1, sy=1, bend=0):
    arr = np.array(img).astype(np.float32); al = arr[..., 3:4] / 255.0
    pm = np.concatenate([arr[..., :3] * al, arr[..., 3:4]], axis=2)
    th = np.deg2rad(rot); X = xx_g - PX - dx; Y = yy_g - PY - dy
    h = np.clip(-Y / H, 0, 1.6); X = X - bend * h * h
    u = (X * np.cos(th) - Y * np.sin(th)) / sx; v = (X * np.sin(th) + Y * np.cos(th)) / sy
    out = cv2.remap(pm, (u + PX).astype(np.float32), (v + PY).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    alo = np.clip(out[..., 3:4], 0, 255)
    rgb = np.where(alo > 0.5, out[..., :3] / np.maximum(alo / 255.0, 1e-3), 0)
    return Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), alo], axis=2).astype(np.uint8), 'RGBA')

def fx(img, draw):
    L = Layer(); draw(L); return L.apply(img)
def zzz(n):
    font = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(s * S))
    def f(L):
        for (x, y, t, s) in [(372, 140, 'z', 34), (410, 92, 'Z', 48)][:n]:
            L.d.text((x * S, y * S), t, font=font(s), fill=(150, 175, 235, 255), stroke_width=3 * S, stroke_fill=INK)
    return f
def sparkles(k):
    def f(L):
        pts = [(118, 150, 20), (410, 120, 24), (150, 96, 13), (372, 78, 15)][:k]
        for x, y, r in pts: sparkle(L, x, y, r)
    return f

F = {}
O, SL, HP = FACE['open'], FACE['sleepy'], FACE['happy']
F['idle_0'] = warp(O); F['idle_1'] = warp(O, sy=1.02, sx=0.992, bend=2); F['blink'] = warp(SL)
# jalan: hanya terangkat + miring kiri/kanan (ukuran badan tetap, tidak membesar-mengecil)
F['walk_0'] = warp(O, dy=-12, rot=4); F['walk_1'] = warp(O, dy=0, rot=0)
F['walk_2'] = warp(O, dy=-12, rot=-4); F['walk_3'] = warp(O, dy=0, rot=0)
F['hop_0'] = warp(O, sy=0.88, sx=1.08); F['hop_1'] = warp(O, dy=-34, sy=1.08, sx=0.95, bend=3)
F['hop_2'] = warp(HP, dy=-78, sy=1.03, sx=0.98, rot=-3, bend=-5); F['hop_3'] = warp(HP, dy=-40, sy=1.05, sx=0.96, rot=2, bend=4)
F['hop_4'] = warp(O, sy=0.86, sx=1.09); F['hop_5'] = warp(O, sy=1.02, sx=0.99)
F['sleep_0'] = fx(warp(SL, rot=-3, sy=0.985, bend=-3), zzz(1)); F['sleep_1'] = fx(warp(SL, rot=-3, sy=1.0, bend=-3), zzz(2))
# marah (bergetar)
A = FACE['angry']
F['angry_0'] = warp(A, dx=-5, rot=-2.5, sy=0.99, sx=1.01); F['angry_1'] = warp(A, dx=5, rot=2.5, sy=1.0)
# sedih (menunduk pelan, air mata turun)
F['sad_0'] = warp(FACE['sad'], dy=3, sy=0.975, sx=1.01, bend=-2); F['sad_1'] = warp(FACE['sad2'], dy=5, sy=0.965, sx=1.015, bend=-3)
# meregang berdiri
F['stretch_0'] = warp(HP, sy=0.86, sx=1.09)
F['stretch_1'] = fx(warp(HP, sy=1.17, sx=0.90, dy=-4, bend=-4), sparkles(2))
F['stretch_2'] = fx(warp(HP, sy=1.22, sx=0.88, dy=-6, rot=3, bend=4), sparkles(4))
F['stretch_3'] = fx(warp(HP, sy=1.22, sx=0.88, dy=-6, rot=-3, bend=-4), sparkles(3))
F['stretch_4'] = warp(O, sy=0.93, sx=1.04)
# ekspresi lucu (2 frame tiap ekspresi, bergoyang)
for k in ['bleh', 'dizzy', 'kiss', 'surprise', 'heart', 'star', 'laugh', 'derp']:
    f = FACE[k]
    if k == 'dizzy':  F[f'fun_{k}_0'] = warp(f, rot=6, dx=-4);  F[f'fun_{k}_1'] = warp(f, rot=-6, dx=4)
    elif k == 'surprise': F[f'fun_{k}_0'] = warp(f, dy=-22, sy=1.07, sx=0.96); F[f'fun_{k}_1'] = warp(f, dy=-6, sy=1.02)
    elif k == 'laugh': F[f'fun_{k}_0'] = warp(f, dy=-10, sy=0.97, sx=1.03); F[f'fun_{k}_1'] = warp(f, dy=0, sy=1.02, sx=0.99)
    else: F[f'fun_{k}_0'] = warp(f, rot=3.5, dy=-8, bend=4); F[f'fun_{k}_1'] = warp(f, rot=-3.5, dy=-2, bend=-4)

os.makedirs(OUT, exist_ok=True)
for fn in os.listdir(OUT):
    if fn.endswith('.png'): os.remove(os.path.join(OUT, fn))
for k, v in F.items(): v.save(os.path.join(OUT, f'{k}.png'), optimize=True)
names = list(F)
json.dump({'canvasW': CW, 'canvasH': CH, 'charW': cw, 'charH': chh, 'names': names}, open(os.path.join(CDIR, 'meta.json'), 'w'))
face = src.crop((40, 30, 370, 360)).resize((128, 128), Image.LANCZOS); face.save(os.path.join(CDIR, 'avatar.png'))
face.resize((32, 32), Image.LANCZOS).save(os.path.join(CDIR, 'tray.png'))
cols = 10; cell = (150, 138); rows = math.ceil(len(names) / cols)
sheet = Image.new('RGBA', (cols * cell[0], rows * cell[1]), (190, 220, 255, 255))
for i, n in enumerate(names):
    sheet.alpha_composite(F[n].resize(cell, Image.LANCZOS), ((i % cols) * cell[0], (i // cols) * cell[1]))
sheet.convert('RGB').save(os.path.join(ROOT, '..', 'sheet_trex.png'))
print(len(names), 'frame')
