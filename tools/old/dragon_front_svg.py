"""Naga biru chibi (tampak depan, simetris) sebagai SVG berkurva Bezier. Dirender oleh tools/svg_render.js (Chromium).
Satu fungsi build(kind) menghasilkan SVG untuk tiap ekspresi; kind='blank' = tanpa mata/alis/mulut.
Kanvas 540x460. Semua bentuk dasar simetris terhadap x=270 (sisi kanan = cermin sisi kiri)."""
import math
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

W, H = 540, 460
CX = 270
EL, ER = (203, 186), (337, 186)          # pusat mata kiri/kanan
EYE_RX, EYE_RY = 35, 43
ANCHORS = {'head_top': (270, 58), 'eyes': (270, 186), 'neck': (270, 312), 'horn_l': (216, 40), 'horn_r': (324, 40)}   # titik tempat aksesori dipasang

BODY, BODY_L, BODY_D, DEEP = '#58a8ec', '#86c8fa', '#3a7fcc', '#2c62a8'
BELLY, BELLY_D = '#fff3d4', '#f1d49a'
GOLD, GOLD_D = '#ffd166', '#f0a22e'
WING, WING_D = '#86c8fa', '#3e86d4'
INK, CHEEK, CLAW = '#241f3a', '#ff9b8a', '#fff7e6'
MOUTH, TONGUE = '#7a2840', '#ff7f94'


from svgkit import mirror, ribbon, svg_doc, Face, KINDS


DEFS = f'''<defs>
<linearGradient id="gBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{BODY_L}"/><stop offset=".45" stop-color="{BODY}"/><stop offset="1" stop-color="{BODY_D}"/></linearGradient>
<radialGradient id="gHead" cx=".38" cy=".26" r=".85"><stop offset="0" stop-color="#9ad3fc"/><stop offset=".5" stop-color="{BODY}"/><stop offset="1" stop-color="{BODY_D}"/></radialGradient>
<linearGradient id="gBelly" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaea"/><stop offset="1" stop-color="{BELLY_D}"/></linearGradient>
<linearGradient id="gMuzzle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaea"/><stop offset="1" stop-color="#f5dfb0"/></linearGradient>
<linearGradient id="gHorn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset=".6" stop-color="{GOLD}"/><stop offset="1" stop-color="{GOLD_D}"/></linearGradient>
<linearGradient id="gWing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a6dcff"/><stop offset="1" stop-color="{WING}"/></linearGradient>
<radialGradient id="gEye" cx=".5" cy=".72" r=".78"><stop offset="0" stop-color="#5f98e4"/><stop offset=".5" stop-color="#27325f"/><stop offset="1" stop-color="#1b1f40"/></radialGradient>
<linearGradient id="gTail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{BODY_L}"/><stop offset=".5" stop-color="{BODY}"/><stop offset="1" stop-color="{BODY_D}"/></linearGradient>
</defs>'''


def back_layer():
    # sayap kelelawar (kiri; kanan = cermin)
    wing = (f'<path d="M204 326 C150 324 80 292 40 228 Q69 270 58 296 Q92 322 96 344 Q150 350 204 340Z" fill="url(#gWing)"/>'
            f'<path d="M204 326 C150 324 80 292 40 228" fill="none" stroke="{WING_D}" stroke-width="7" stroke-linecap="round"/>'
            f'<path d="M204 332 Q130 318 58 296" fill="none" stroke="{WING_D}" stroke-width="5.5" stroke-linecap="round"/>'
            f'<path d="M204 338 Q150 344 96 344" fill="none" stroke="{WING_D}" stroke-width="5" stroke-linecap="round"/>')
    # ekor naik melengkung ke kanan, ujung emas
    seg = [((318, 396), (404, 456), (506, 432), (502, 342)), ((502, 342), (499, 312), (486, 292), (468, 284))]
    d, pts = ribbon(seg, [62, 54, 40, 24, 10])
    spots = ''.join(f'<circle cx="{pts[int(len(pts) * t)][0]:.1f}" cy="{pts[int(len(pts) * t)][1]:.1f}" r="{r}" fill="{BODY_D}" opacity=".55"/>' for t, r in ((.2, 8), (.36, 7), (.52, 6)))
    tail = (f'<clipPath id="cTail"><path d="{d}"/></clipPath><path d="{d}" fill="url(#gTail)"/><g clip-path="url(#cTail)">{spots}</g>'
            f'<path d="M470 290 C452 270 456 236 482 216 C500 236 504 268 486 292Z" fill="url(#gHorn)"/>')
    return mirror(wing) + wing + tail


def body_layer():
    s = ''
    s += f'<path d="M198 296 C168 340 166 410 206 436 C236 452 304 452 334 436 C374 410 372 340 342 296Z" fill="url(#gBody)"/>'
    s += f'<path d="M226 318 C214 366 222 414 270 428 C318 414 326 366 314 318 C296 308 244 308 226 318Z" fill="url(#gBelly)"/>'
    for y, dy in ((346, 14), (372, 16), (398, 14)):
        s += f'<path d="M{236 - (y - 346) // 20} {y} Q270 {y + dy} {304 + (y - 346) // 20} {y}" fill="none" stroke="{BELLY_D}" stroke-width="3.5" stroke-linecap="round"/>'
    # kaki (kiri; kanan = cermin)
    foot = (f'<path d="M168 438 C168 416 196 410 214 410 C232 410 260 416 260 438 C260 452 240 458 214 458 C188 458 168 452 168 438Z" fill="url(#gBody)"/>'
            + ''.join(f'<ellipse cx="{x}" cy="447" rx="9" ry="8" fill="{CLAW}"/>' for x in (192, 214, 236)))
    s += foot + mirror(foot)
    # tangan mungil
    arm = (f'<path d="M190 326 C162 332 150 360 160 380 C170 394 194 390 200 372 C204 354 206 336 190 326Z" fill="url(#gBody)"/>'
           + ''.join(f'<ellipse cx="{x}" cy="{y}" rx="7" ry="9" fill="{CLAW}"/>' for x, y in ((166, 388), (181, 395), (196, 390))))
    s += arm + mirror(arm)
    return s


def head_layer():
    s = ''
    # sirip pipi (di belakang kepala)
    fin = (f'<path d="M122 198 C86 196 50 164 26 112 C72 106 112 128 130 164Z" fill="url(#gWing)"/>'
           f'<path d="M116 186 C90 180 66 160 48 130 C82 130 104 146 118 168Z" fill="#c4e7ff" opacity=".85"/>')
    s += fin + mirror(fin)
    # tanduk melengkung (kiri; kanan = cermin)
    horn = (f'<path d="M190 94 C174 62 178 36 196 20 C204 46 222 62 242 78Z" fill="url(#gHorn)"/>'
            f'<path d="M190 70 C188 54 192 40 198 30" fill="none" stroke="#fff6cc" stroke-width="3" stroke-linecap="round" opacity=".8"/>')
    s += horn + mirror(horn)
    # kepala
    s += '<path id="head" d="M270 58 C366 58 436 118 436 198 C436 278 372 330 270 330 C168 330 104 278 104 198 C104 118 174 58 270 58Z" fill="url(#gHead)"/>'
    s += '<ellipse cx="206" cy="100" rx="64" ry="20" fill="#fff" opacity=".16" transform="rotate(-14 206 100)"/>'
    # moncong krem
    s += '<path d="M270 214 C320 214 354 236 352 266 C350 298 314 314 270 314 C226 314 190 298 188 266 C186 236 220 214 270 214Z" fill="url(#gMuzzle)"/>'
    s += f'<ellipse cx="254" cy="240" rx="4.6" ry="3.2" fill="#c9a56e"/><ellipse cx="286" cy="240" rx="4.6" ry="3.2" fill="#c9a56e"/>'
    s += f'<ellipse cx="146" cy="250" rx="27" ry="17" fill="{CHEEK}" opacity=".9"/><ellipse cx="394" cy="250" rx="27" ry="17" fill="{CHEEK}" opacity=".9"/>'
    return s


# ---------------- wajah (memakai Face bersama) ----------------
FACE = Face(EL, ER, EYE_RX, EYE_RY, mouth=(270, 272), ink=INK, eye_fill='url(#gEye)', brow=BODY_D, brow_angry=DEEP, mouth_fill=MOUTH, tongue=TONGUE,
            deco={'anger': (430, 100), 'excl': (416, 60), 'hearts': [(70, 110, 17), (44, 66, 12)]})


def build(kind):
    return svg_doc(DEFS, back_layer() + body_layer() + head_layer() + FACE.face(kind))


if __name__ == '__main__':
    import os, sys
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for k in ['blank'] + KINDS:
        open(os.path.join(out, f'{k}.svg'), 'w', encoding='utf-8').write(build(k))
    print('svg ditulis:', len(KINDS) + 1)
