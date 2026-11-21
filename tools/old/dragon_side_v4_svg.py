"""Naga biru (tampak SAMPING menghadap kiri, tampang garang) sebagai SVG berkurva Bezier, disusun seperti Rexy:
warna datar-matte, rahang krem, alis hitam tebal, gigi segitiga rapi, tangan & kaki bercakar krem, duri kecil membulat.
Dirender oleh tools/svg_render.js; frame dibuat oleh tools/gen_frames_svg.py dragon. Kanvas 540x460.
(Versi lama: tools/old/dragon_front_svg.py (depan), tools/old/dragon_side_v3_svg.py (samping, mengilap).)"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from svgkit import ribbon, svg_doc, Face, KINDS

W, H = 540, 460
E1 = (134, 150, 19, 25)          # mata kiri (jauh, kecil): cx, cy, rx, ry
E2 = (262, 150, 29, 30)          # mata kanan (dekat, besar)
EL, ER = E1[:2], E2[:2]
EYE_RX, EYE_RY = E1[2], E1[3]
XF = (-8.1, -4.7, 0.951)         # translate(tx ty) scale(s): seluruh gambar diskalakan agar pas di kanvas 540x460
SIDE = True
EYES = [E1, E2]
ANCHORS = {'head_top': (214, 62), 'eyes': (198, 150), 'neck': (326, 296), 'horn_l': (260, 40), 'horn_r': (320, 50)}
AVATAR = (20, 10, 420, 410)
ZZZ = [(78, 150, 'z', 34), (44, 100, 'Z', 48)]
SPARKLES = [(96, 210, 20), (400, 150, 24), (110, 120, 13), (360, 90, 15)]
SIZE = 1.10

BODY, BODY_L, BODY_D, DEEP = '#4f9be0', '#74b6f0', '#3a7cc6', '#2a5fa3'
CREAM, CREAM_D = '#fdecc8', '#efd29a'
GOLD, GOLD_D = '#ffd166', '#eba02c'
WING, WING_D = '#8cc8f6', '#3f86d2'
INK, CHEEK, CLAW = '#241f3a', '#ff8f86', '#fff7e6'
MOUTH, TONGUE = '#8a2a45', '#ff8aa0'

# garis atas mulut (A -> B), dipakai rahang krem, mulut tertutup, dan mulut mengaum
A_, C_, B_ = (62, 226), (186, 192), (318, 242)

DEFS = f'''<defs>
<linearGradient id="gBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{BODY_L}"/><stop offset=".55" stop-color="{BODY}"/><stop offset="1" stop-color="{BODY_D}"/></linearGradient>
<linearGradient id="gHead" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{BODY_L}"/><stop offset=".5" stop-color="{BODY}"/><stop offset="1" stop-color="{BODY}"/></linearGradient>
<linearGradient id="gCream" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6dc"/><stop offset="1" stop-color="{CREAM_D}"/></linearGradient>
<linearGradient id="gHorn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset=".6" stop-color="{GOLD}"/><stop offset="1" stop-color="{GOLD_D}"/></linearGradient>
<linearGradient id="gWing" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#7cbbf2"/><stop offset="1" stop-color="#b4dffb"/></linearGradient>
<radialGradient id="gEye" cx=".5" cy=".7" r=".8"><stop offset="0" stop-color="#6a4a52"/><stop offset=".55" stop-color="#2d1f2c"/><stop offset="1" stop-color="#1c1422"/></radialGradient>
</defs>'''


def spike(x, y, r, a, w=9, color=DEEP):
    """Duri kecil membulat: alas di (x,y), menunjuk ke sudut a (derajat; 0 = atas, 90 = kanan)."""
    ang = math.radians(a - 90); nx, ny = -math.sin(ang), math.cos(ang)
    tip = (x + r * math.cos(ang), y + r * math.sin(ang))
    return (f'<path d="M{x - nx * w:.1f} {y - ny * w:.1f} L{tip[0]:.1f} {tip[1]:.1f} L{x + nx * w:.1f} {y + ny * w:.1f}Z" fill="{color}" stroke="{color}" stroke-width="6" stroke-linejoin="round"/>')


def claws(pts, s=1.0, color=CLAW, ang=0):
    return ''.join(f'<g transform="translate({x} {y}) rotate({ang}) scale({s})"><path d="M-6 0 Q-5 14 -10 26 Q6 20 7 0Z" fill="{color}"/></g>' for x, y in pts)


def q(t, p0, c, p2):
    u = 1 - t; return (u * u * p0[0] + 2 * u * t * c[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p2[1])


def back_layer():
    s = ''
    # sayap kecil terlipat di punggung (rapi, tidak ramai)
    s += (f'<path d="M352 270 C356 232 366 200 388 176 Q402 204 430 206 Q434 236 458 252 Q410 276 352 270Z" fill="url(#gWing)"/>'
          f'<path d="M352 270 C356 232 366 200 388 176" fill="none" stroke="{WING_D}" stroke-width="6.5" stroke-linecap="round"/>'
          f'<path d="M352 270 Q400 232 430 206" fill="none" stroke="{WING_D}" stroke-width="5" stroke-linecap="round"/>'
          f'<path d="M352 270 Q410 264 458 252" fill="none" stroke="{WING_D}" stroke-width="5" stroke-linecap="round"/>')
    # ekor tebal naik melengkung, berbintik
    seg = [((408, 372), (456, 408), (500, 396), (506, 346)), ((506, 346), (508, 322), (494, 304), (478, 300))]
    d, pts = ribbon(seg, [78, 62, 42, 26, 10])
    spots = ''.join(f'<circle cx="{pts[int(len(pts) * t)][0]:.1f}" cy="{pts[int(len(pts) * t)][1]:.1f}" r="{r}" fill="{DEEP}" opacity=".45"/>' for t, r in ((.14, 9), (.28, 8), (.42, 7), (.56, 6)))
    s += (f'<clipPath id="cTail"><path d="{d}"/></clipPath><path d="{d}" fill="url(#gBody)"/><g clip-path="url(#cTail)">{spots}</g>')
    s += ''.join(spike(x, y, r, a, 9) for x, y, r, a in ((432, 350, 22, 150), (470, 366, 22, 120), (512, 340, 22, 60)))
    # duri punggung kecil
    s += ''.join(spike(x, y, r, a, 9) for x, y, r, a in ((330, 76, 22, 20), (364, 104, 24, 45), (386, 142, 25, 65), (396, 186, 25, 82), (400, 232, 24, 92), (402, 280, 22, 100)))
    return s


def body_layer():
    s = '<path d="M236 280 C300 262 392 276 422 332 C444 374 426 420 374 432 C322 444 252 430 238 388 C228 352 228 306 236 280Z" fill="url(#gBody)"/>'
    s += '<path d="M240 300 C222 338 228 390 266 416 C292 432 322 432 340 420 C300 404 280 366 282 324 C282 308 262 296 240 300Z" fill="url(#gCream)"/>'
    for y, x0, x1 in ((340, 234, 280), (368, 234, 286), (394, 244, 296)):
        s += f'<path d="M{x0} {y} Q{(x0 + x1) / 2} {y + 10} {x1} {y - 2}" fill="none" stroke="{CREAM_D}" stroke-width="3.2" stroke-linecap="round"/>'
    # kaki belakang (jauh) & depan (dekat) dengan cakar krem di sisi kiri
    s += f'<path d="M346 428 C346 410 372 402 396 406 C422 410 436 422 432 436 C428 450 400 452 376 450 C356 448 346 440 346 428Z" fill="url(#gBody)"/>' + claws([(356, 436), (370, 446), (386, 448)], .85)
    s += f'<path d="M212 428 C212 408 240 400 262 404 C290 408 306 420 302 436 C298 450 272 454 246 452 C224 450 212 442 212 428Z" fill="url(#gBody)"/>' + claws([(222, 436), (236, 446), (252, 448)], .9)
    # lengan depan menekuk ke depan (seperti Rexy), cakar krem
    s += f'<path d="M270 322 C244 316 220 330 210 352 C206 366 220 374 232 366 C246 358 266 348 276 336Z" fill="url(#gBody)"/>' + claws([(210, 352), (222, 366), (238, 372)], .8, ang=-30)
    return s


def head_layer():
    s = ''
    # tanduk emas melengkung ke belakang (kecil, rapi)
    for segs, ws in (([((236, 80), (252, 50), (284, 30), (318, 28))], [30, 22, 12, 3]), ([((290, 88), (308, 62), (338, 46), (370, 46))], [28, 20, 11, 3])):
        d, _ = ribbon(segs, ws, n=90)
        s += f'<path d="{d}" fill="url(#gHorn)"/>'
    HEAD = 'M54 214 C40 160 84 96 152 70 C232 40 330 64 372 130 C400 176 388 232 352 262 C312 296 240 304 176 300 C112 296 66 268 54 214Z'
    s += f'<path d="{HEAD}" fill="url(#gHead)"/>'
    # bayangan lembut di belakang kepala (bukan kilap)
    s += '<path d="M336 96 C380 140 384 214 346 258 C364 210 356 150 336 96Z" fill="#1d4a86" opacity=".18"/>'
    # rahang bawah krem
    jaw = f'M{A_[0]} {A_[1]} Q{C_[0]} {C_[1]} {B_[0]} {B_[1]} L346 262 C312 296 240 304 176 300 C112 296 66 268 {A_[0]} {A_[1]}Z'
    s += f'<clipPath id="cHead"><path d="{HEAD}"/></clipPath><g clip-path="url(#cHead)"><path d="{jaw}" fill="url(#gCream)"/></g>'
    s += '<ellipse cx="74" cy="186" rx="5" ry="4" fill="#27335a" opacity=".85"/><ellipse cx="86" cy="178" rx="4" ry="3.2" fill="#27335a" opacity=".85"/>'
    s += f'<ellipse cx="326" cy="214" rx="26" ry="16" fill="{CHEEK}" opacity=".85"/><ellipse cx="92" cy="206" rx="14" ry="9" fill="{CHEEK}" opacity=".7"/>'
    return s


class DragonFace(Face):
    """Mulut mengikuti garis rahang (A->B) agar rapi dengan rahang krem."""
    def _roar(self):
        TH = self.tooth
        up = lambda t: q(t, A_, C_, B_)
        # tepi bawah mulut (bibir bawah): dari B melengkung turun ke A
        low = lambda t: q(t, B_, (230, 330), A_)
        pts_up = [up(i / 24) for i in range(25)]
        pts_lo = [low(i / 24) for i in range(25)]
        d = 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts_up + pts_lo) + 'Z'
        top = ''.join(f'<path d="M{x - 8:.1f} {y - 2:.1f} L{x:.1f} {y + (26 if i % 2 else 19):.1f} L{x + 8:.1f} {y - 2:.1f}Z" fill="{TH}"/>' for i, (x, y) in enumerate(up(t) for t in (.1, .22, .34, .46, .58, .7, .82)))
        bot = ''.join(f'<path d="M{x - 7:.1f} {y + 3:.1f} L{x:.1f} {y - 17:.1f} L{x + 7:.1f} {y + 3:.1f}Z" fill="{TH}"/>' for x, y in (low(t) for t in (.18, .36, .54, .72, .88)))
        return (f'<clipPath id="cRoar"><path d="{d}"/></clipPath><path d="{d}" fill="{self.mouth_fill}"/>'
                f'<g clip-path="url(#cRoar)"><ellipse cx="206" cy="282" rx="70" ry="22" fill="{self.tongue}"/>{top}{bot}</g>')

    def _m(self, kind):
        if kind == 'roar':
            return self._roar()
        if kind == 'smile':          # mulut tertutup menyeringai di sepanjang garis rahang
            d = 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in (q(i / 20, A_, C_, B_) for i in range(21)))
            return (f'<path d="{d}" fill="none" stroke="{self.ink}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>'
                    f'<path d="M150 212 L162 216 L156 232Z M214 214 L226 214 L222 230Z" fill="{self.tooth}"/>')
        return super()._m(kind)


FACE = DragonFace(EL, ER, E1[2], E1[3], rx2=E2[2], ry2=E2[3], mouth=(196, 238), ms=.9, ink=INK, eye_fill='url(#gEye)', brow='#1d2340', brow_angry='#1d2340',
                  mouth_fill=MOUTH, tongue=TONGUE, mouth_rot=0, fierce=True, deco={'anger': (390, 92), 'excl': (386, 36), 'hearts': [(30, 120, 17), (16, 78, 12)]})


def build(kind):
    inner = back_layer() + body_layer() + head_layer() + FACE.face(kind)
    return svg_doc(DEFS, f'<g transform="translate({XF[0]} {XF[1]}) scale({XF[2]})">{inner}</g>')


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for k in ['blank'] + KINDS:
        open(os.path.join(out, f'{k}.svg'), 'w', encoding='utf-8').write(build(k))
    print('svg ditulis:', len(KINDS) + 1)
