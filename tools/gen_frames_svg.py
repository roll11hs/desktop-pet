"""Membuat 40 frame animasi untuk karakter berbasis SVG (assets/characters/<id>/).
Karakter digambar sebagai SVG berkurva Bezier (tools/<id>_svg.py), dirender oleh Chromium milik Electron (tools/svg_render.js)
menjadi PNG beresolusi tinggi (2x) untuk tiap ekspresi, lalu skrip ini menggeser/meregangkannya menjadi frame gerakan.
Jalankan:  python tools/gen_frames_svg.py <id>      mis. dragon, phoenix, wolf, robot   (butuh pillow, numpy, opencv-python; dan `npm install` sudah dijalankan)"""
import importlib, json, math, os, subprocess, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ID = sys.argv[1]
try:
    ds = importlib.import_module(f'{ID}_img')              # karakter dari gambar ilustrasi (mis. tools/dragon_img.py): wajah digambar ulang di atas gambar
except ModuleNotFoundError:
    ds = importlib.import_module(f'{ID}_svg')

ROOT = os.path.join(HERE, '..')
CDIR = os.path.join(ROOT, 'assets', 'characters', ID)
OUT = os.path.join(CDIR, 'frames')
WORK = os.path.join(HERE, '_build', ID)
CW, CH, FEET = 520, 480, 14
TARGET_W = 376                                      # lebar karakter di kanvas (sama dengan karakter lain: ukuran jendela tetap)
INK = (38, 32, 52, 255)
S = 4
SC = 2                                              # skala render SVG (jendela Chromium dibatasi ukuran layar, jadi 2x sudah cukup halus)

# ---------- 1) tulis SVG tiap ekspresi, lalu render jadi PNG ----------
svg_dir, png_dir = os.path.join(WORK, 'svg'), os.path.join(WORK, 'png')
os.makedirs(svg_dir, exist_ok=True)
for k in ['blank'] + ds.KINDS:
    open(os.path.join(svg_dir, f'{k}.svg'), 'w', encoding='utf-8').write(ds.build(k))
electron = os.path.join(ROOT, 'node_modules', 'electron', 'dist', 'electron.exe' if os.name == 'nt' else 'electron')
env = {k: v for k, v in os.environ.items() if k != 'ELECTRON_RUN_AS_NODE'}
subprocess.run([electron, os.path.join(HERE, 'svg_render.js'), '--', svg_dir, png_dir, str(SC)], check=True, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=300)
if hasattr(ds, 'post'):
    ds.post(png_dir, SC)                                # karakter dari gambar: tempelkan overlay wajah ke gambar yang sudah ditambal -> PNG akhir tiap ekspresi

blank_hi = Image.open(os.path.join(png_dir, 'blank.png')).convert('RGBA')
ys, xs = np.where(np.array(blank_hi)[..., 3] > 20)
X0, X1, Y0, Y1 = xs.min(), xs.max(), ys.min(), ys.max()
MAX_H = 350                                          # karakter yang tinggi dibatasi agar puncak (tanduk/jambul) tidak terpotong saat melompat
TARGET_W = min(TARGET_W, round(MAX_H * (X1 - X0 + 1) / (Y1 - Y0 + 1)))
K = TARGET_W / (X1 - X0 + 1)                         # skala dari PNG ke kanvas frame


def place(img):
    ch = img.crop((X0, Y0, X1 + 1, Y1 + 1)); ch = ch.resize((TARGET_W, round(ch.size[1] * K)), Image.LANCZOS)
    cv = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); cv.alpha_composite(ch, ((CW - ch.size[0]) // 2, CH - FEET - ch.size[1])); return cv, ch.size
_, (cw, chh) = place(blank_hi)
PX, PY, H = CW / 2, CH - FEET, chh
FACE = {k: place(Image.open(os.path.join(png_dir, f'{k}.png')).convert('RGBA'))[0] for k in ds.KINDS}


# ---------- 2) efek kecil yang digambar setelah gerakan (zzz, kilau) ----------
class Layer:
    def __init__(self): self.im = Image.new('RGBA', (CW * S, CH * S), (0, 0, 0, 0)); self.d = ImageDraw.Draw(self.im)
    def poly(self, pts, fill): self.d.polygon([(x * S, y * S) for x, y in pts], fill=fill)
    def apply(self, img):
        out = img.copy(); out.alpha_composite(self.im.resize((CW, CH), Image.LANCZOS)); out.params = getattr(img, 'params', None); return out
def sparkle(L, cx, cy, r, color=(255, 226, 90, 255)):
    L.poly([(cx + (r if i % 2 == 0 else r * 0.28) * math.sin(i * math.pi / 4), cy - (r if i % 2 == 0 else r * 0.28) * math.cos(i * math.pi / 4)) for i in range(8)], color)
def _font(size):
    for p in ('C:/Windows/Fonts/arialbd.ttf', 'C:/Windows/Fonts/segoeuib.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'):
        if os.path.exists(p): return ImageFont.truetype(p, int(size * S))
    return ImageFont.load_default()
def zzz(n):
    def f(L):
        for (x, y, t, s) in getattr(ds, 'ZZZ', [(418, 118, 'z', 34), (450, 66, 'Z', 48)])[:n]:
            L.d.text((x * S, y * S), t, font=_font(s), fill=(150, 175, 235, 255), stroke_width=3 * S, stroke_fill=INK)
    return f
def sparkles(k):
    def f(L):
        for x, y, r in getattr(ds, 'SPARKLES', [(70, 190, 20), (452, 150, 24), (92, 96, 13), (420, 72, 15)])[:k]: sparkle(L, x, y, r)
    return f
def fx(img, draw):
    L = Layer(); draw(L); return L.apply(img)


# ---------- 3) gerakan ----------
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
    res = Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), alo], axis=2).astype(np.uint8), 'RGBA')
    res.params = (dx, dy, rot, sx, sy, bend)          # dicatat untuk menempelkan aksesori pada frame ini
    return res

F = {}
O, SL, HP = FACE['open'], FACE['sleepy'], FACE['happy']
F['idle_0'] = warp(O); F['idle_1'] = warp(O, sy=1.02, sx=0.992, bend=2); F['blink'] = warp(SL)
F['walk_0'] = warp(O, dy=-12, rot=4); F['walk_1'] = warp(O, dy=0, rot=0)
F['walk_2'] = warp(O, dy=-12, rot=-4); F['walk_3'] = warp(O, dy=0, rot=0)
F['hop_0'] = warp(O, sy=0.88, sx=1.08); F['hop_1'] = warp(O, dy=-34, sy=1.08, sx=0.95, bend=3)
F['hop_2'] = warp(HP, dy=-78, sy=1.03, sx=0.98, rot=-3, bend=-5); F['hop_3'] = warp(HP, dy=-40, sy=1.05, sx=0.96, rot=2, bend=4)
F['hop_4'] = warp(O, sy=0.86, sx=1.09); F['hop_5'] = warp(O, sy=1.02, sx=0.99)
F['sleep_0'] = fx(warp(SL, rot=-3, sy=0.985, bend=-3), zzz(1)); F['sleep_1'] = fx(warp(SL, rot=-3, sy=1.0, bend=-3), zzz(2))
A = FACE['angry']
F['angry_0'] = warp(A, dx=-5, rot=-2.5, sy=0.99, sx=1.01); F['angry_1'] = warp(A, dx=5, rot=2.5, sy=1.0)
F['sad_0'] = warp(FACE['sad'], dy=3, sy=0.975, sx=1.01, bend=-2); F['sad_1'] = warp(FACE['sad2'], dy=5, sy=0.965, sx=1.015, bend=-3)
F['stretch_0'] = warp(HP, sy=0.86, sx=1.09)
F['stretch_1'] = fx(warp(HP, sy=1.17, sx=0.90, dy=-4, bend=-4), sparkles(2))
F['stretch_2'] = fx(warp(HP, sy=1.22, sx=0.88, dy=-6, rot=3, bend=4), sparkles(4))
F['stretch_3'] = fx(warp(HP, sy=1.22, sx=0.88, dy=-6, rot=-3, bend=-4), sparkles(3))
F['stretch_4'] = warp(O, sy=0.93, sx=1.04)
for k in ['bleh', 'dizzy', 'kiss', 'surprise', 'heart', 'star', 'laugh', 'derp']:
    f = FACE[k]
    if k == 'dizzy':  F[f'fun_{k}_0'] = warp(f, rot=6, dx=-4);  F[f'fun_{k}_1'] = warp(f, rot=-6, dx=4)
    elif k == 'surprise': F[f'fun_{k}_0'] = warp(f, dy=-22, sy=1.07, sx=0.96); F[f'fun_{k}_1'] = warp(f, dy=-6, sy=1.02)
    elif k == 'laugh': F[f'fun_{k}_0'] = warp(f, dy=-10, sy=0.97, sx=1.03); F[f'fun_{k}_1'] = warp(f, dy=0, sy=1.02, sx=0.99)
    else: F[f'fun_{k}_0'] = warp(f, rot=3.5, dy=-8, bend=4); F[f'fun_{k}_1'] = warp(f, rot=-3.5, dy=-2, bend=-4)

# ---------- 3b) jangkar & aksesori ----------
import acc_svg
OX = (CW - TARGET_W) // 2
OY = CH - FEET - chh
def to_canvas(px, py):                               # koordinat SVG -> koordinat kanvas frame (posisi diam)
    return ((px * SC - X0) * K + OX, (py * SC - Y0) * K + OY)
def anchor_affine(params, ax, ay):
    """Transformasi affine [a,b,c,d,e,f] (gaya ctx.transform) yang memindahkan titik di kanvas frame diam ke posisinya setelah warp()."""
    dx, dy, rot, sx, sy, bend = params
    th = math.radians(rot); co, si = math.cos(th), math.sin(th)
    a, c_, b, d = sx * co, sy * si, -sx * si, sy * co
    u, v = ax - PX, ay - PY
    Yp = b * u + d * v
    h = min(max(-Yp / H, 0.0), 1.6)
    X = dx + a * u + c_ * v + bend * h * h
    Y = dy + Yp
    return [round(a, 5), round(b, 5), round(c_, 5), round(d, 5), round(PX + X - (a * ax + c_ * ay), 3), round(PY + Y - (b * ax + d * ay), 3)]
ANCH = {t: to_canvas(*acc_svg.anchor_point(t, ds)) for t in ('top', 'face', 'neck')}
FR_ANCH = {n: {t: anchor_affine(F[n].params, *ANCH[t]) for t in ANCH} for n in F if getattr(F[n], 'params', None)}
acc_dir = os.path.join(CDIR, 'acc'); os.makedirs(acc_dir, exist_ok=True)
acc_svg_dir, acc_png_dir = os.path.join(WORK, 'acc_svg'), os.path.join(WORK, 'acc_png')
os.makedirs(acc_svg_dir, exist_ok=True)
for fn in os.listdir(acc_dir):
    if fn.endswith('.png'): os.remove(os.path.join(acc_dir, fn))
for item_id, _n, _lv, _anc in acc_svg.ITEMS:
    open(os.path.join(acc_svg_dir, f'{item_id}.svg'), 'w', encoding='utf-8').write(acc_svg.build(item_id, ds))
subprocess.run([electron, os.path.join(HERE, 'svg_render.js'), '--', acc_svg_dir, acc_png_dir, str(SC)], check=True, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=300)
ITEMS_META = {}
for item_id, _n, _lv, anc in acc_svg.ITEMS:
    big = Image.open(os.path.join(acc_png_dir, f'{item_id}.png')).convert('RGBA')
    sm = big.resize((max(1, round(big.width * K)), max(1, round(big.height * K))), Image.LANCZOS)
    box = sm.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    sm = sm.crop(box)
    sm.save(os.path.join(acc_dir, f'{item_id}.png'), optimize=True)
    ITEMS_META[item_id] = {'anchor': anc, 'x': round(-X0 * K + OX + box[0], 2), 'y': round((-acc_svg.EXTRA * SC - Y0) * K + OY + box[1], 2), 'w': sm.width, 'h': sm.height}
json.dump({'items': ITEMS_META, 'frames': FR_ANCH}, open(os.path.join(CDIR, 'acc.json'), 'w'))

# ---------- 4) simpan ----------
os.makedirs(OUT, exist_ok=True)
for fn in os.listdir(OUT):
    if fn.endswith('.png'): os.remove(os.path.join(OUT, fn))
for k, v in F.items(): v.save(os.path.join(OUT, f'{k}.png'), optimize=True)
names = list(F)
# Ukuran tampil disamakan lewat LUAS PIKSEL TERLIHAT terhadap T-Rex (karakter dengan sayap/ekor lebar tidak lagi tampak lebih kecil,
# dan karakter yang padat tidak tampak lebih besar). charW = lebar "efektif": makin besar charW, makin kecil karakter tampil pada ukuran yang sama.
def _area(img): return int((np.array(img.convert('RGBA'))[..., 3] > 20).sum())
REF_AREA = _area(Image.open(os.path.join(ROOT, 'assets', 'characters', 'trex', 'frames', 'idle_0.png')))
EFF_W = round(376 * math.sqrt(_area(F['idle_0']) / REF_AREA) / getattr(ds, 'SIZE', 1.0))      # 376 = lebar acuan T-Rex (bukan TARGET_W yang bisa dibatasi tinggi)
json.dump({'canvasW': CW, 'canvasH': CH, 'charW': EFF_W, 'charH': chh, 'names': names}, open(os.path.join(CDIR, 'meta.json'), 'w'))
print(f'{ID}: charW efektif {EFF_W} (luas {_area(F["idle_0"]) / REF_AREA * 100:.0f}% dari T-Rex)')
ref = Image.open(os.path.join(png_dir, 'open.png')).convert('RGBA')
ref.resize((ref.width // SC, ref.height // SC), Image.LANCZOS).save(os.path.join(CDIR, 'character.png'))
AV = getattr(ds, 'AVATAR', (90, 10, 450, 370))
face = ref.crop((AV[0] * SC, AV[1] * SC, AV[2] * SC, AV[3] * SC)).resize((128, 128), Image.LANCZOS); face.save(os.path.join(CDIR, 'avatar.png'))
face.resize((32, 32), Image.LANCZOS).save(os.path.join(CDIR, 'tray.png'))
for old in ('character_blank.png',):
    try: os.remove(os.path.join(CDIR, old))
    except OSError: pass
cols = 10; cell = (150, 138); rows = math.ceil(len(names) / cols)
sheet = Image.new('RGBA', (cols * cell[0], rows * cell[1]), (190, 220, 255, 255))
for i, n in enumerate(names):
    sheet.alpha_composite(F[n].resize(cell, Image.LANCZOS), ((i % cols) * cell[0], (i // cols) * cell[1]))
sheet.convert('RGB').save(os.path.join(ROOT, '..', f'sheet_{ID}.png'))
print(ID, ':', len(names), 'frame')
