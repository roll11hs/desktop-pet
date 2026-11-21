"""Naga biru dari GAMBAR ILUSTRASI (tools/src_img/dragon.png), diubah jadi karakter animasi seperti Rexy:
- ekspresi bawaan 'open' = gambar asli apa adanya (garang, mulut terbuka bergigi);
- ekspresi lain: mata & alis asli DITAMBAL (inpaint), lalu mata/alis/hiasan baru digambar sebagai overlay SVG dengan gaya yang sama;
- mulut tidak digambar ulang (tetap terbuka seperti Rexy).
Dipakai oleh tools/gen_frames_svg.py dragon (modul <id>_img diutamakan atas <id>_svg).
Ruang koordinat = kanvas SVG virtual 540x460 (gambar diletakkan/diskalakan ke sana), sama dengan karakter SVG lain."""
import os, sys
import numpy as np, cv2
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from svgkit import svg_doc, Face, KINDS

W, H = 540, 460
SRC = os.path.join(HERE, 'src_img', 'dragon.png')

# ---- muat gambar & bersihkan noise transparan ----
_a = np.array(Image.open(SRC).convert('RGBA'))
_a[..., 3] = np.where(_a[..., 3] < 14, 0, _a[..., 3]); _a[_a[..., 3] == 0, :3] = 0
IMG = Image.fromarray(_a, 'RGBA')
_ys, _xs = np.where(_a[..., 3] > 20)
BX0, BX1, BY0, BY1 = _xs.min(), _xs.max(), _ys.min(), _ys.max()
SU = min(488 / (BX1 - BX0 + 1), 424 / (BY1 - BY0 + 1))          # piksel sumber -> unit SVG
TX, TY = 270 - (BX0 + BX1) / 2 * SU, 444 - BY1 * SU
U = lambda x, y: (TX + x * SU, TY + y * SU)

# ---- geometri pada gambar sumber (piksel): pusat mata, jari-jari; garis tengah alis ----
E1S, E2S = (306, 346, 42, 64), (598, 346, 74, 71)                 # mata kiri (jauh, kecil) & kanan (dekat, besar)
BROWS = (((268, 224), (350, 304)), ((520, 286), (670, 202)))        # ujung diperpanjang agar sisa alis tidak tertinggal
E1 = (*U(E1S[0], E1S[1]), E1S[2] * SU, E1S[3] * SU)
E2 = (*U(E2S[0], E2S[1]), E2S[2] * SU, E2S[3] * SU)
EL, ER = E1[:2], E2[:2]
EYE_RX, EYE_RY = E1[2], E1[3]

SIDE = True
EYES = [E1, E2]
ACC_SCALE = 0.8                                                   # kepala gambar ini lebih kecil dari karakter SVG: aksesori diperkecil
_hl, _hr, _ht, _hb = U(166, 0)[0], U(880, 0)[0], U(0, 115)[1], U(0, 690)[1]
HEAD_BOX = (_hl, _ht, _hr, _hb)
ANCHORS = {'head_top': (*U(480, 118),), 'eyes': ((EL[0] + ER[0]) / 2, (EL[1] + ER[1]) / 2), 'neck': (*U(600, 700),), 'horn_l': (*U(640, 80),), 'horn_r': (*U(820, 110),)}
AVATAR = (40, 20, 360, 340)
ZZZ = [(70, 150, 'z', 34), (36, 100, 'Z', 48)]
SPARKLES = [(86, 210, 20), (440, 150, 24), (100, 110, 13), (400, 70, 15)]
SIZE = 1.0

INK_BROW = '#16204a'
DEFS = '''<defs>
<radialGradient id="gEye" cx=".5" cy=".82" r=".85"><stop offset="0" stop-color="#37c1ff"/><stop offset=".22" stop-color="#1f6fd8"/><stop offset=".55" stop-color="#121a45"/><stop offset="1" stop-color="#090c26"/></radialGradient>
</defs>'''


REXY_INK, REXY_LOW = '#422224', '#704040'          # warna mata Rexy: (66,34,36) dan bagian bawah (112,64,64)


class ImgFace(Face):
    def mouth(self, kind):      # mulut asli gambar dipertahankan (terbuka, bergigi)
        return ''

    def eye_open(self, c, sx=1.0, sy=1.0, dx=0, dy=0):
        """Mata gaya Rexy: elips gelap, bagian bawah sedikit lebih terang, satu sorot putih di kiri-atas (susunan lapisan sama dengan gen_frames_trex.py)."""
        r0x, r0y = self._r(c)
        cx, cy = c[0] + dx, c[1] + dy; rx, ry = r0x * sx * .95, r0y * sy * .95
        return (f'<ellipse cx="{cx}" cy="{cy}" rx="{rx:.1f}" ry="{ry:.1f}" fill="{REXY_INK}"/>'
                f'<ellipse cx="{cx}" cy="{cy + ry * .4:.1f}" rx="{rx * .8:.1f}" ry="{ry * .5:.1f}" fill="{REXY_LOW}"/>'
                f'<ellipse cx="{cx}" cy="{cy - ry * .12:.1f}" rx="{rx:.1f}" ry="{ry * .9:.1f}" fill="{REXY_INK}"/>'
                f'<circle cx="{cx - rx * .28:.1f}" cy="{cy - ry * .38:.1f}" r="{rx * .24:.1f}" fill="#fff"/>')

    def face(self, kind):
        if kind == 'open':      # garang bawaan: mata sedikit menyipit + alis marah (mulut asli gambar tetap)
            return (self.eye_open(self.EL, 1, .92, 0, 2) + self.eye_open(self.ER, 1, .92, 0, 2)
                    + self.brow_line(self.EL, 1, 'angry') + self.brow_line(self.ER, -1, 'angry'))
        return super().face(kind)


_ax, _ay = U(820, 150)
FACE = ImgFace(EL, ER, E1[2], E1[3], rx2=E2[2], ry2=E2[3], mouth=(150, 190), ink=REXY_INK, eye_fill='url(#gEye)', brow=INK_BROW, brow_angry=INK_BROW,
               tear_fill='#9fd4ff', tear_edge='#6fb2ef', deco={'anger': (_ax, _ay), 'excl': U(770, 110), 'hearts': [(44, 150, 17), (28, 108, 12)]})


def build(kind):
    """Overlay wajah (SVG transparan) untuk ekspresi selain 'open'; 'open' & 'blank' tanpa overlay."""
    if kind == 'blank':
        return svg_doc(DEFS, '')
    return svg_doc(DEFS, FACE.face(kind))


def post(png_dir, SC):
    """Buat PNG akhir tiap ekspresi: gambar yang mata & alisnya sudah ditambal + overlay wajah. 'open' = gambar asli."""
    size = (round(IMG.width * SU * SC), round(IMG.height * SU * SC))
    pos = (round(TX * SC), round(TY * SC))
    base = Image.new('RGBA', (W * SC, H * SC), (0, 0, 0, 0)); base.alpha_composite(IMG.resize(size, Image.LANCZOS), pos)
    # mask area mata + alis di ruang sumber, lalu dipindah ke ruang hi-res yang sama
    m = Image.new('L', IMG.size, 0); d = ImageDraw.Draw(m)
    for cx, cy, rx, ry in (E1S, E2S): d.ellipse([cx - rx - 16, cy - ry - 16, cx + rx + 16, cy + ry + 16], fill=255)
    for p, q in BROWS:
        d.line([p, q], fill=255, width=52)
        for x, y in (p, q): d.ellipse([x - 26, y - 26, x + 26, y + 26], fill=255)
    mask = Image.new('L', base.size, 0); mask.paste(m.resize(size, Image.LANCZOS), pos)
    mk = cv2.dilate((np.array(mask) > 40).astype(np.uint8) * 255, np.ones((3, 3), np.uint8), iterations=2)
    arr = np.array(base)
    bgr = cv2.cvtColor(arr[..., :3], cv2.COLOR_RGB2BGR)
    fill = cv2.cvtColor(cv2.inpaint(bgr, mk, 9, cv2.INPAINT_TELEA), cv2.COLOR_BGR2RGB)
    clean = arr.copy(); sel = mk > 0; clean[sel, :3] = fill[sel]
    clean = Image.fromarray(clean, 'RGBA')
    base.save(os.path.join(png_dir, 'original.png')); clean.save(os.path.join(png_dir, 'blank.png'))
    for k in KINDS:
        ov = Image.open(os.path.join(png_dir, f'{k}.png')).convert('RGBA')
        out = clean.copy(); out.alpha_composite(ov); out.save(os.path.join(png_dir, f'{k}.png'))


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for k in ['blank'] + KINDS:
        open(os.path.join(out, f'{k}.svg'), 'w', encoding='utf-8').write(build(k))
    print('svg ditulis:', len(KINDS) + 1)
