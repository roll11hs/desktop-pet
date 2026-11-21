"""Serigala chibi (anak serigala abu-biru, tampak depan, simetris) sebagai SVG. Frame dibuat oleh tools/gen_frames_svg.py wolf."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from svgkit import mirror, ribbon, svg_doc, Face, KINDS

EL, ER = (203, 192), (337, 192)
EYE_RX, EYE_RY = 34, 42
ANCHORS = {'head_top': (270, 66), 'eyes': (270, 192), 'neck': (270, 316), 'horn_l': (190, 60), 'horn_r': (350, 60)}
AVATAR = (80, 0, 460, 380)

FUR, FUR_L, FUR_D = '#8d9fba', '#bccadc', '#5c6e8c'
CREAM, CREAM_D = '#f7f2e8', '#e4dac6'
EAR_IN = '#f3b7c2'
INK = '#241f33'

DEFS = f'''<defs>
<radialGradient id="gHead" cx=".4" cy=".25" r=".9"><stop offset="0" stop-color="#c6d3e4"/><stop offset=".5" stop-color="{FUR}"/><stop offset="1" stop-color="{FUR_D}"/></radialGradient>
<linearGradient id="gBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{FUR_L}"/><stop offset=".5" stop-color="{FUR}"/><stop offset="1" stop-color="{FUR_D}"/></linearGradient>
<linearGradient id="gCream" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf8"/><stop offset="1" stop-color="{CREAM_D}"/></linearGradient>
<linearGradient id="gEar" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="{FUR}"/><stop offset="1" stop-color="{FUR_D}"/></linearGradient>
<radialGradient id="gEye" cx=".5" cy=".72" r=".78"><stop offset="0" stop-color="#f3b94a"/><stop offset=".45" stop-color="#7c4a1c"/><stop offset="1" stop-color="#26170f"/></radialGradient>
</defs>'''


def back_layer():
    # ekor lebat melengkung naik di sisi kanan, ujung putih (tetap di dalam kanvas)
    d, pts = ribbon([((326, 404), (408, 448), (480, 424), (486, 336)), ((486, 336), (486, 296), (470, 266), (448, 250))], [56, 76, 82, 58, 14], n=100)
    ex, ey = pts[-1]
    return (f'<path d="{d}" fill="url(#gBody)"/><clipPath id="cT"><path d="{d}"/></clipPath>'
            f'<g clip-path="url(#cT)"><ellipse cx="{ex + 8:.1f}" cy="{ey + 14:.1f}" rx="56" ry="50" fill="url(#gCream)"/></g>')


def body_layer():
    s = '<path d="M196 298 C164 342 162 410 206 436 C236 452 304 452 334 436 C378 410 376 342 344 298Z" fill="url(#gBody)"/>'
    # dada putih berbulu (tepi bergerigi)
    s += '<path d="M224 314 L232 330 L224 346 L234 364 L226 384 L240 404 L252 424 L270 432 L288 424 L300 404 L314 384 L306 364 L316 346 L308 330 L316 314 C296 304 244 304 224 314Z" fill="url(#gCream)"/>'
    foot = ('<path d="M170 440 C170 420 196 414 214 414 C232 414 258 420 258 440 C258 452 240 458 214 458 C188 458 170 452 170 440Z" fill="url(#gBody)"/>'
            + ''.join(f'<path d="M{x} 440 L{x} 454" stroke="{FUR_D}" stroke-width="3" stroke-linecap="round" opacity=".7"/>' for x in (200, 214, 228)))
    s += foot + mirror(foot)
    arm = ('<path d="M190 326 C162 332 150 360 160 380 C170 394 194 390 200 372 C204 354 206 336 190 326Z" fill="url(#gBody)"/>'
           + ''.join(f'<path d="M{x} 380 L{x} 392" stroke="{FUR_D}" stroke-width="3" stroke-linecap="round" opacity=".7"/>' for x in (170, 182, 194)))
    s += arm + mirror(arm)
    return s


def head_layer():
    # telinga runcing (kiri; kanan = cermin)
    ear = (f'<path d="M136 156 C120 104 122 58 142 18 C186 38 222 68 244 100Z" fill="url(#gEar)"/>'
           f'<path d="M152 132 C144 98 146 70 154 46 C180 60 204 78 222 100Z" fill="{EAR_IN}"/>')
    s = ear + mirror(ear)
    # kepala dengan jumbai pipi
    s += ('<path id="head" d="M270 62 C352 58 420 108 430 168 L448 192 L430 204 L446 230 L420 240 L424 262 C400 306 340 330 270 330 C200 330 140 306 116 262 L120 240 L94 230 L110 204 L92 192 L110 168 C120 108 188 58 270 62Z" '
          'fill="url(#gHead)" stroke="url(#gHead)" stroke-width="6" stroke-linejoin="round"/>')
    s += '<ellipse cx="208" cy="104" rx="64" ry="20" fill="#fff" opacity=".2" transform="rotate(-14 208 104)"/>'
    # moncong krem + hidung
    s += '<path d="M270 206 C326 206 360 238 356 272 C352 304 314 320 270 320 C226 320 188 304 184 272 C180 238 214 206 270 206Z" fill="url(#gCream)"/>'
    s += '<path d="M252 228 Q270 220 288 228 Q284 248 270 254 Q256 248 252 228Z" fill="#2b2f3c"/><ellipse cx="262" cy="230" rx="6" ry="3" fill="#fff" opacity=".6"/>'
    s += '<ellipse cx="150" cy="254" rx="26" ry="16" fill="#ff9aa8" opacity=".75"/><ellipse cx="390" cy="254" rx="26" ry="16" fill="#ff9aa8" opacity=".75"/>'
    return s


FACE = Face(EL, ER, EYE_RX, EYE_RY, mouth=(270, 274), ms=.9, ink=INK, eye_fill='url(#gEye)', brow=FUR_D, brow_angry='#3b4962', mouth_fill='#7a2840', tongue='#ff7f94',
            fang=True, deco={'anger': (440, 90), 'excl': (424, 50), 'hearts': [(64, 112, 17), (40, 68, 12)]})


def build(kind):
    return svg_doc(DEFS, back_layer() + body_layer() + head_layer() + FACE.face(kind))


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for k in ['blank'] + KINDS:
        open(os.path.join(out, f'{k}.svg'), 'w', encoding='utf-8').write(build(k))
    print('svg ditulis:', len(KINDS) + 1)
