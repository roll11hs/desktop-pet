"""Membuat semua frame animasi dari SATU gambar karakter (assets/characters/melody/character.png).
Karakter tidak digambar ulang: gambar asli digeser/diregangkan, mata & mulut diganti (inpaint + gambar sederhana).
Jalankan:  python tools/gen_frames.py   (butuh pillow, numpy, scipy, opencv-python)"""
import json, math, os, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CDIR = os.path.join(ROOT, 'assets', 'characters', 'melody')
SRC = os.path.join(CDIR, 'character.png')
OUT = os.path.join(CDIR, 'frames')
CW, CH, FEET = 520, 480, 14
INK = (95, 66, 52, 255)
S = 4  # supersampling untuk gambar vektor

src = Image.open(SRC).convert('RGBA')
a = np.array(src)
ys, xs = np.where(a[..., 3] > 20)
X0, X1, Y0, Y1 = xs.min(), xs.max(), ys.min(), ys.max()
char = src.crop((X0, Y0, X1 + 1, Y1 + 1))
cw, chh = char.size
ox, oy = (CW - cw) // 2, CH - FEET - chh
base = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); base.alpha_composite(char, (ox, oy))
PX, PY, H = CW / 2, CH - FEET, chh
toC = lambda x, y: (x - X0 + ox, y - Y0 + oy)          # koordinat gambar asli -> kanvas

# titik penting (koordinat gambar asli)
EL = toC(222.5, 267.5); ER = toC(329.5, 267.5)
MO = toC(276, 289.5)
CHL = toC(207, 292); CHR = toC(347, 292)
RX, RY = 12.5, 17.0

# ---------- mask mata & mulut (dari piksel cokelat tua) ----------
arr = np.array(base)
brown = (arr[..., 0] < 170) & (arr[..., 1] < 125) & (arr[..., 2] < 120) & (arr[..., 3] > 200)
def region_mask(cx, cy, hw, hh, grow=3):
    box = np.zeros(brown.shape, bool)
    box[int(cy - hh):int(cy + hh), int(cx - hw):int(cx + hw)] = True
    m = ndi.binary_fill_holes(brown & box)
    return ndi.binary_dilation(m, iterations=grow)
M_EYES = region_mask(*EL, 22, 28) | region_mask(*ER, 22, 28)
M_MOUTH = region_mask(*MO, 24, 12, 3)

def inpaint(img, mask):
    rgb = cv2.cvtColor(np.array(img)[..., :3], cv2.COLOR_RGB2BGR)
    out = cv2.inpaint(rgb, (mask * 255).astype(np.uint8), 5, cv2.INPAINT_TELEA)
    res = np.array(img).copy(); res[..., :3] = cv2.cvtColor(out, cv2.COLOR_BGR2RGB)
    return Image.fromarray(res)

CLEAN_E = inpaint(base, M_EYES)                      # tanpa mata
CLEAN_EM = inpaint(base, M_EYES | M_MOUTH)           # tanpa mata & mulut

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

mx, my = MO
def mouth_smile(L, w=1.0, big=False): L.arc(mx, my - 6, 13 * w, 9 * w, 25, 155, 4.4)
def mouth_frown(L):                   L.arc(mx, my + 9, 12, 8, 205, 335, 4.4)
def mouth_o(L, rx=6, ry=8):
    L.ell(mx, my + 4, rx, ry, INK); L.ell(mx, my + 4 + ry * 0.35, rx * 0.65, ry * 0.5, (240, 120, 130, 255))
def mouth_D(L, w=17, h=17):
    L.poly([(mx - w, my - 5), (mx + w, my - 5)] + [(mx + w * math.cos(t), my - 5 + h * math.sin(t) * 1.0) for t in np.linspace(0, math.pi, 24)], INK)
    L.ell(mx, my - 5 + h * 0.72, w * 0.55, h * 0.36, (244, 116, 132, 255))
def mouth_wavy(L): L.line([(mx - 14 + i * 4.7, my + 2 + (3.2 if i % 2 else -3.2)) for i in range(7)], 3.8)
def tongue(L, dx=2, dy=0, w=9, h=13):
    L.ell(mx + dx, my + 2 + h * 0.6 + dy, w, h, (255, 122, 144, 255)); L.line([(mx + dx, my + 3 + dy), (mx + dx, my + 3 + h * 0.9 + dy)], 1.8, (222, 82, 110, 255))

EC = [EL, ER]
def make(kind):
    """Mengembalikan kanvas dengan ekspresi tertentu (belum digerakkan)."""
    L = Layer()
    if kind == 'open': return base.copy()
    if kind == 'sleepy':  img = CLEAN_E; [eye_sleepy(L, *c) for c in EC]
    elif kind == 'happy': img = CLEAN_E; [eye_happy(L, *c) for c in EC]
    elif kind == 'angry':
        img = CLEAN_EM; blush(L, 95)
        for (cx, cy), s in ((EL, 1), (ER, -1)):
            eye_open(L, cx, cy + 3, 1.0, 0.78)
            L.line([(cx - s * 20, cy - 22), (cx + s * 15, cy - 11)], 6.2)
        mouth_frown(L); anger(L, ER[0] + 38, ER[1] - 62, 15)
    elif kind in ('sad', 'sad2'):
        img = CLEAN_EM; blush(L, 35)
        ty = 0 if kind == 'sad' else 14
        for (cx, cy), s in ((EL, 1), (ER, -1)):
            eye_open(L, cx, cy + 2, 1.08, 0.95)
            L.line([(cx - s * 19, cy - 13), (cx + s * 14, cy - 25)], 5.4)        # alis miring ke bawah di sisi luar
            tear(L, cx - s * 6, cy + 24 + ty, 5.2)
        mouth_frown(L)
    elif kind == 'surprise':
        img = CLEAN_EM; [eye_open(L, cx, cy, 1.22, 1.18) for cx, cy in EC]; mouth_o(L, 6.5, 9); blush(L, 40)
    elif kind == 'heart':
        img = CLEAN_E; [heart(L, cx, cy + 1, 17) for cx, cy in EC]
    elif kind == 'star':
        img = CLEAN_EM; [star(L, cx, cy, 17) for cx, cy in EC]; mouth_D(L, 14, 14)
    elif kind == 'laugh':
        img = CLEAN_EM; [eye_happy(L, cx, cy, 1.05) for cx, cy in EC]; mouth_D(L, 18, 19)
        tear(L, EL[0] - 22, EL[1] + 8); tear(L, ER[0] + 22, ER[1] + 8); blush(L, 60)
    elif kind == 'bleh':
        img = CLEAN_EM; [eye_happy(L, cx, cy) for cx, cy in EC]; mouth_smile(L, 0.9); tongue(L, 0, 5); blush(L, 50)
    elif kind == 'dizzy':
        img = CLEAN_EM; [spiral(L, cx, cy, 15) for cx, cy in EC]; mouth_wavy(L)
    elif kind == 'derp':
        img = CLEAN_EM; eye_open(L, EL[0], EL[1], dx=6); eye_open(L, ER[0], ER[1], dx=-6); mouth_smile(L, 0.8); tongue(L, 8, 1, 8, 11)
    elif kind == 'kiss':
        img = CLEAN_EM; eye_open(L, *EL); eye_sleepy(L, *ER); mouth_o(L, 4.2, 5.4); heart(L, mx + 86, my - 22, 13, (235, 52, 104, 255)); blush(L, 70)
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

# berkas pendukung: daftar frame (renderer & main) + avatar + ikon tray
names = list(F)
json.dump({'canvasW': CW, 'canvasH': CH, 'charW': cw, 'charH': chh, 'names': names}, open(os.path.join(CDIR, 'meta.json'), 'w'))
open(os.path.join(ROOT, 'src', 'frames.js'), 'w').write('// dibuat otomatis oleh tools/gen_frames.py\nwindow.FRAME_NAMES = ' + json.dumps(names) + ';\n')
face = src.crop((150, 125, 400, 375)).resize((128, 128), Image.LANCZOS); face.save(os.path.join(CDIR, 'avatar.png'))
face.resize((32, 32), Image.LANCZOS).save(os.path.join(CDIR, 'tray.png'))

sheet_names = [n for n in names]
cols = 10; cell = (150, 138); rows = math.ceil(len(sheet_names) / cols)
sheet = Image.new('RGBA', (cols * cell[0], rows * cell[1]), (190, 220, 255, 255))
for i, n in enumerate(sheet_names):
    sheet.alpha_composite(F[n].resize(cell, Image.LANCZOS), ((i % cols) * cell[0], (i // cols) * cell[1]))
sheet.convert('RGB').save(os.path.join(ROOT, '..', 'sheet2.png'))
print(len(names), 'frame')
