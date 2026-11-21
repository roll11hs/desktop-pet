"""Naga biru (tampak SAMPING menghadap kiri, tampang garang seperti Rexy) sebagai SVG berkurva Bezier.
Dirender oleh tools/svg_render.js; frame dibuat oleh tools/gen_frames_svg.py dragon. Kanvas 540x460.
(Versi tampak depan yang lama disimpan di tools/old/dragon_front_svg.py.)"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from svgkit import mirror, ribbon, svg_doc, Face, KINDS

W, H = 540, 460
E1 = (150, 172, 22, 28)          # mata kiri (jauh, kecil): cx, cy, rx, ry
E2 = (284, 178, 32, 33)          # mata kanan (dekat, besar)
EL, ER = E1[:2], E2[:2]
EYE_RX, EYE_RY = E1[2], E1[3]
XF = (-15, -14, 0.93)         # translate(tx ty) scale(s): seluruh gambar diskalakan agar pas di kanvas 540x460
SIDE = True                      # tampak samping: aksesori memakai versi samping
EYES = [E1, E2]
ANCHORS = {'head_top': (240, 66), 'eyes': (215, 176), 'neck': (332, 312), 'horn_l': (270, 50), 'horn_r': (340, 60)}
AVATAR = (30, 10, 430, 410)
ZZZ = [(78, 150, 'z', 34), (44, 100, 'Z', 48)]
SPARKLES = [(96, 210, 20), (400, 150, 24), (110, 120, 13), (360, 90, 15)]
SIZE = 1.06                      # sedikit lebih besar dari ukuran rata-rata (naga sebelumnya terasa kecil)

BODY, BODY_L, BODY_D, DEEP = '#58a8ec', '#86c8fa', '#3a7fcc', '#2c62a8'
BELLY, BELLY_D = '#fff3d4', '#f1d49a'
GOLD, GOLD_D = '#ffd166', '#f0a22e'
WING, WING_D = '#86c8fa', '#3e86d4'
INK, CHEEK, CLAW = '#241f3a', '#ff9b8a', '#fff7e6'
MOUTH, TONGUE = '#7a2840', '#ff7f94'

DEFS = f'''<defs>
<linearGradient id="gBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{BODY_L}"/><stop offset=".45" stop-color="{BODY}"/><stop offset="1" stop-color="{BODY_D}"/></linearGradient>
<radialGradient id="gHead" cx=".36" cy=".26" r=".9"><stop offset="0" stop-color="#9ad3fc"/><stop offset=".5" stop-color="{BODY}"/><stop offset="1" stop-color="{BODY_D}"/></radialGradient>
<linearGradient id="gBelly" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffaea"/><stop offset="1" stop-color="{BELLY_D}"/></linearGradient>
<linearGradient id="gHorn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset=".6" stop-color="{GOLD}"/><stop offset="1" stop-color="{GOLD_D}"/></linearGradient>
<linearGradient id="gWing" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#6fb4f0"/><stop offset="1" stop-color="#a6dcff"/></linearGradient>
<radialGradient id="gEye" cx=".5" cy=".72" r=".78"><stop offset="0" stop-color="#5f98e4"/><stop offset=".5" stop-color="#27325f"/><stop offset="1" stop-color="#1b1f40"/></radialGradient>
<linearGradient id="gTail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{BODY_L}"/><stop offset=".5" stop-color="{BODY}"/><stop offset="1" stop-color="{BODY_D}"/></linearGradient>
</defs>'''


def spike(x, y, r, a, w=16, color=BODY_D):
    """Duri segitiga membulat: alas di (x,y), menunjuk ke sudut a (derajat; 0 = atas, 90 = kanan)."""
    ang = math.radians(a - 90); nx, ny = -math.sin(ang), math.cos(ang)
    tip = (x + r * math.cos(ang), y + r * math.sin(ang))
    return (f'<path d="M{x - nx * w:.1f} {y - ny * w:.1f} L{tip[0]:.1f} {tip[1]:.1f} L{x + nx * w:.1f} {y + ny * w:.1f}Z" fill="{color}" stroke="{color}" stroke-width="5" stroke-linejoin="round"/>')


def claws(pts, color=CLAW):
    return ''.join(f'<path d="M{x - 6} {y} Q{x - 3} {y + 14} {x - 12} {y + 26} Q{x + 6} {y + 20} {x + 7} {y}Z" fill="{color}"/>' for x, y in pts)


def back_layer():
    s = ''
    # sayap kelelawar di punggung (sisi kanan)
    s += (f'<path d="M366 262 C372 214 384 168 410 138 Q428 172 466 168 Q470 208 500 232 Q452 262 366 262Z" fill="url(#gWing)"/>'
          f'<path d="M366 262 C372 214 384 168 410 138" fill="none" stroke="{WING_D}" stroke-width="8" stroke-linecap="round"/>'
          f'<path d="M366 262 Q420 214 466 168" fill="none" stroke="{WING_D}" stroke-width="6" stroke-linecap="round"/>'
          f'<path d="M366 262 Q440 252 500 232" fill="none" stroke="{WING_D}" stroke-width="5.5" stroke-linecap="round"/>')
    # ekor melengkung naik di kanan, berbintik, ujung emas
    seg = [((436, 384), (494, 426), (536, 382), (522, 318)), ((522, 318), (516, 290), (498, 274), (478, 272))]
    d, pts = ribbon(seg, [66, 58, 42, 26, 8])
    spots = ''.join(f'<circle cx="{pts[int(len(pts) * t)][0]:.1f}" cy="{pts[int(len(pts) * t)][1]:.1f}" r="{r}" fill="{BODY_D}" opacity=".5"/>' for t, r in ((.16, 9), (.3, 8), (.44, 7), (.58, 6)))
    s += (f'<clipPath id="cTail"><path d="{d}"/></clipPath><path d="{d}" fill="url(#gTail)"/><g clip-path="url(#cTail)">{spots}</g>'
          f'<path d="M482 280 C462 270 456 246 476 228 C494 238 502 264 490 284Z" fill="url(#gHorn)"/>')
    s += ''.join(spike(x, y, r, a, 13) for x, y, r, a in ((470, 340, 26, 140), (500, 372, 28, 120), (528, 340, 26, 70)))
    # duri punggung (di belakang kepala & badan)
    s += ''.join(spike(x, y, r, a, 17) for x, y, r, a in ((340, 88, 40, 20), (376, 118, 44, 45), (400, 160, 46, 65), (412, 210, 46, 80), (418, 262, 44, 92), (420, 314, 40, 98)))
    return s


def body_layer():
    s = '<path d="M250 286 C310 262 412 276 448 340 C478 394 450 442 386 450 C322 458 250 444 236 396 C224 352 230 306 250 286Z" fill="url(#gBody)"/>'
    s += '<path d="M252 300 C226 340 232 400 276 430 C306 444 338 442 356 430 C310 410 286 370 288 322 C288 306 272 296 252 300Z" fill="url(#gBelly)"/>'
    for y, x0, x1 in ((338, 244, 288), (366, 242, 292), (394, 250, 300)):
        s += f'<path d="M{x0} {y} Q{(x0 + x1) / 2} {y + 12} {x1} {y - 2}" fill="none" stroke="{BELLY_D}" stroke-width="3.5" stroke-linecap="round"/>'
    # kaki belakang (jauh) & depan (dekat)
    s += '<path d="M352 440 C352 420 384 410 408 414 C436 420 450 432 446 446 C442 458 412 462 386 460 C364 458 352 452 352 440Z" fill="url(#gBody)"/>' + claws([(364, 448), (378, 456), (394, 458)])
    s += '<path d="M214 440 C214 418 246 410 270 414 C300 418 316 432 312 446 C308 458 280 462 254 460 C228 458 214 452 214 440Z" fill="url(#gBody)"/>' + claws([(224, 446), (238, 456), (254, 458)])
    # tangan depan bercakar
    s += '<path d="M268 330 C238 326 214 346 218 370 C222 392 250 394 266 376 C278 362 282 340 268 330Z" fill="url(#gBody)"/>' + claws([(222, 372), (234, 386), (250, 392)])
    return s


def head_layer():
    s = ''
    # tanduk melengkung ke belakang
    for segs, ws in (([((244, 94), (262, 56), (300, 34), (340, 36))], [36, 28, 15, 3]), ([((312, 104), (332, 74), (368, 58), (404, 64))], [34, 26, 13, 3])):
        d, _ = ribbon(segs, ws, n=90)
        s += f'<path d="{d}" fill="url(#gHorn)"/>'
    HEAD = 'M62 236 C48 192 70 146 128 108 C190 68 284 60 344 98 C398 134 404 206 376 254 C348 302 282 326 204 326 C134 326 76 296 62 236Z'
    s += f'<path d="{HEAD}" fill="url(#gHead)"/>'
    s += '<ellipse cx="214" cy="100" rx="82" ry="22" fill="#fff" opacity=".16" transform="rotate(-10 214 100)"/>'
    s += '<path d="M330 120 C372 150 380 214 352 256 C366 214 356 160 330 120Z" fill="#000" opacity=".08"/>'
    s += '<ellipse cx="84" cy="198" rx="5" ry="4" fill="#27335a" opacity=".85"/><ellipse cx="96" cy="190" rx="4" ry="3.2" fill="#27335a" opacity=".85"/>'
    s += f'<ellipse cx="108" cy="254" rx="21" ry="13" fill="{CHEEK}" opacity=".85"/><ellipse cx="338" cy="246" rx="25" ry="15" fill="{CHEEK}" opacity=".85"/>'
    return s


FACE = Face(EL, ER, E1[2], E1[3], rx2=E2[2], ry2=E2[3], mouth=(186, 250), ms=.98, ink=INK, eye_fill='url(#gEye)', brow=BODY_D, brow_angry=DEEP, mouth_fill=MOUTH, tongue=TONGUE,
            mouth_rot=3, fierce=True, deco={'anger': (404, 100), 'excl': (392, 40), 'hearts': [(34, 130, 17), (20, 86, 12)]})


def build(kind):
    inner = back_layer() + body_layer() + head_layer() + FACE.face(kind)
    return svg_doc(DEFS, f'<g transform="translate({XF[0]} {XF[1]}) scale({XF[2]})">{inner}</g>')


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for k in ['blank'] + KINDS:
        open(os.path.join(out, f'{k}.svg'), 'w', encoding='utf-8').write(build(k))
    print('svg ditulis:', len(KINDS) + 1)
