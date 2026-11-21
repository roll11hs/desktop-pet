"""Phoenix chibi (anak burung api, tampak depan, simetris) sebagai SVG. Dirender oleh tools/svg_render.js; frame dibuat oleh tools/gen_frames_svg.py phoenix."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from svgkit import mirror, ribbon, svg_doc, Face, KINDS

EL, ER = (205, 190), (335, 190)
EYE_RX, EYE_RY = 34, 42
ANCHORS = {'head_top': (270, 62), 'eyes': (270, 190), 'neck': (270, 316), 'horn_l': (232, 76), 'horn_r': (308, 76)}
AVATAR = (84, 0, 456, 372)

RED, ORANGE, AMBER, YELLOW = '#e8452c', '#ff8a3a', '#ffb347', '#ffd75e'
CREAM, CREAM_D = '#fff3c4', '#f6d779'
BEAK, BEAK_D = '#ffcc44', '#f09a1e'
INK = '#2a1620'


def feather(cx, cy, ang, length, width, grad):
    L, w = length, width
    return (f'<g transform="translate({cx} {cy}) rotate({ang})"><path d="M0 0 C{w} {-L * .22:.1f} {w * 1.25:.1f} {-L * .68:.1f} 0 {-L} C{-w * 1.25:.1f} {-L * .68:.1f} {-w} {-L * .22:.1f} 0 0Z" fill="url(#{grad})"/>'
            f'<path d="M0 -4 L0 {-L * .78:.1f}" stroke="#fff" stroke-opacity=".28" stroke-width="3" stroke-linecap="round"/></g>')


def tongue(cx, cy, ang, L, w, grad, curl=0):
    """Lidah api: pangkal di (cx,cy), menunjuk ke atas (ang=0), ujung condong sebesar curl."""
    return (f'<g transform="translate({cx} {cy}) rotate({ang})"><path d="M0 0 C{-w:.1f} {-L * .15:.1f} {-w * .9:.1f} {-L * .55:.1f} {-w * .2:.1f} {-L * .8:.1f} C{-w * .1:.1f} {-L * .88:.1f} {w * .4:.1f} {-L * .95:.1f} {curl} {-L} '
            f'C{w * .4 + curl * .3:.1f} {-L * .72:.1f} {w * 1.3:.1f} {-L * .5:.1f} {w * 1.1:.1f} {-L * .25:.1f} C{w * .95:.1f} {-L * .1:.1f} {w * .5:.1f} {-L * .02:.1f} 0 0Z" fill="url(#{grad})"/></g>')


DEFS = f'''<defs>
<radialGradient id="gHead" cx=".4" cy=".25" r=".9"><stop offset="0" stop-color="#ffc57a"/><stop offset=".5" stop-color="{ORANGE}"/><stop offset="1" stop-color="{RED}"/></radialGradient>
<linearGradient id="gBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffae58"/><stop offset=".5" stop-color="{ORANGE}"/><stop offset="1" stop-color="{RED}"/></linearGradient>
<linearGradient id="gBelly" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe2"/><stop offset="1" stop-color="{CREAM_D}"/></linearGradient>
<linearGradient id="gMuzzle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe2"/><stop offset="1" stop-color="#f8dd86"/></linearGradient>
<linearGradient id="gBeak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="{BEAK_D}"/></linearGradient>
<linearGradient id="gFeatherR" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="{RED}"/><stop offset=".6" stop-color="{ORANGE}"/><stop offset="1" stop-color="{YELLOW}"/></linearGradient>
<linearGradient id="gFeatherY" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="{ORANGE}"/><stop offset=".55" stop-color="{AMBER}"/><stop offset="1" stop-color="#fff0a0"/></linearGradient>
<linearGradient id="gFeatherYL" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffd75e"/><stop offset="1" stop-color="#fffbd0"/></linearGradient>
<linearGradient id="gWingF" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ee5a2c"/><stop offset=".55" stop-color="#ff9a40"/><stop offset="1" stop-color="{YELLOW}"/></linearGradient>
<radialGradient id="gEye" cx=".5" cy=".72" r=".78"><stop offset="0" stop-color="#b9683a"/><stop offset=".5" stop-color="#46211f"/><stop offset="1" stop-color="#26121a"/></radialGradient>
</defs>'''


def plume(segs, widths, grad):
    d, pts = ribbon(segs, widths, n=80)
    mid = ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts[6:int(len(pts) * .82):6])
    return f'<path d="{d}" fill="url(#{grad})"/><path d="M{mid}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="3" stroke-linecap="round"/>'


def back_layer():
    s = ''
    # ekor: tiga bulu panjang melengkung (di belakang badan)
    s += plume([((336, 404), (410, 396), (470, 340), (484, 250))], [30, 40, 26, 2], 'gFeatherR')
    s += plume([((338, 410), (430, 420), (500, 372), (516, 300))], [28, 38, 24, 2], 'gFeatherY')
    s += plume([((334, 414), (400, 440), (470, 430), (508, 392))], [24, 32, 20, 2], 'gFeatherR')
    # sayap: tiga bulu per sisi (kiri; kanan = cermin)
    wing = feather(204, 338, -104, 92, 22, 'gWingF') + feather(204, 344, -128, 86, 21, 'gWingF') + feather(204, 350, -152, 76, 19, 'gWingF')
    s += wing + mirror(wing)
    # jambul api (di belakang kepala)
    side = tongue(232, 84, -28, 100, 19, 'gFeatherR', -14)
    s += side + mirror(side) + tongue(270, 84, 0, 104, 24, 'gFeatherY', 8) + tongue(270, 82, 0, 66, 13, 'gFeatherYL', 6)
    return s


def body_layer():
    s = '<path d="M198 296 C166 340 164 410 206 436 C236 452 304 452 334 436 C376 410 374 340 342 296Z" fill="url(#gBody)"/>'
    s += '<path d="M226 318 C212 366 222 414 270 428 C318 414 328 366 314 318 C296 308 244 308 226 318Z" fill="url(#gBelly)"/>'
    for y, dy in ((346, 12), (372, 14), (398, 12)):
        s += f'<path d="M{238} {y} Q254 {y + dy} 270 {y} Q286 {y + dy} 302 {y}" fill="none" stroke="{CREAM_D}" stroke-width="3.5" stroke-linecap="round"/>'
    foot = (f'<path d="M170 440 C170 420 196 414 214 414 C232 414 258 420 258 440 C258 452 240 458 214 458 C188 458 170 452 170 440Z" fill="url(#gBeak)"/>'
            + ''.join(f'<ellipse cx="{x}" cy="448" rx="8" ry="8" fill="#ffe9a0"/>' for x in (192, 214, 236)))
    s += foot + mirror(foot)
    return s


def head_layer():
    s = '<path d="M270 62 C364 62 434 122 434 200 C434 278 370 328 270 328 C170 328 106 278 106 200 C106 122 176 62 270 62Z" fill="url(#gHead)"/>'
    s += '<ellipse cx="208" cy="102" rx="64" ry="20" fill="#fff" opacity=".2" transform="rotate(-14 208 102)"/>'
    s += '<path d="M270 232 C314 232 340 248 338 272 C336 298 308 312 270 312 C232 312 204 298 202 272 C200 248 226 232 270 232Z" fill="url(#gMuzzle)"/>'
    # paruh digambar oleh PhoenixFace (menutup/membuka sesuai ekspresi)
    s += '<ellipse cx="146" cy="252" rx="27" ry="17" fill="#ff6f78" opacity=".7"/><ellipse cx="394" cy="252" rx="27" ry="17" fill="#ff6f78" opacity=".7"/>'
    return s


class PhoenixFace(Face):
    """Pada burung, paruh ADALAH mulut: paruh atas tetap, paruh bawah turun saat membuka (ada rongga merah + lidah di antaranya)."""
    GAP = {'open': 20, 'big': 34, 'roar': 34, 'o': 14, 'grit': 12, 'bleh': 20}

    def mouth(self, kind):
        up = '<path d="M238 222 Q270 198 302 222 Q296 242 270 246 Q244 242 238 222Z" fill="url(#gBeak)"/><path d="M250 222 Q270 210 290 222" fill="none" stroke="#fff6c8" stroke-width="3.5" stroke-linecap="round" opacity=".85"/>'
        if kind in self.GAP:
            g = self.GAP[kind]; y = 240
            inner = (f'<path d="M246 {y} Q270 {y + 6} 294 {y} L289 {y + g} Q270 {y + g + 8} 251 {y + g}Z" fill="{self.mouth_fill}"/>'
                     + (f'<ellipse cx="270" cy="{y + g - 2}" rx="15" ry="6" fill="{self.tongue}"/>' if kind != 'o' else ''))
            low = f'<path d="M250 {y + g} Q270 {y + g + 8} 290 {y + g} Q286 {y + g + 24} 270 {y + g + 28} Q254 {y + g + 24} 250 {y + g}Z" fill="url(#gBeak)"/>'
            tongue_out = f'<path d="M262 {y + g + 24} Q270 {y + g + 50} 278 {y + g + 24}Z" fill="{self.tongue}"/>' if kind == 'bleh' else ''
            return inner + low + tongue_out + up
        closed = '<path d="M238 222 Q270 198 302 222 Q294 258 270 268 Q246 258 238 222Z" fill="url(#gBeak)"/><path d="M250 222 Q270 210 290 222" fill="none" stroke="#fff6c8" stroke-width="3.5" stroke-linecap="round" opacity=".85"/>'
        line = {'sad': 'M258 256 Q270 248 282 256', 'sleep': 'M260 250 Q270 254 280 250', 'dizzy': 'M256 250 Q263 244 270 250 T284 250'}.get(kind, 'M258 250 Q270 258 282 250')
        return closed + f'<path d="{line}" fill="none" stroke="#c97a14" stroke-width="3.2" stroke-linecap="round" opacity=".75"/>'


FACE = PhoenixFace(EL, ER, EYE_RX, EYE_RY, mouth=(270, 292), ms=.74, ink=INK, eye_fill='url(#gEye)', brow='#c4381f', brow_angry='#8f1f10', mouth_fill='#8a2a2a', tongue='#ff7f8c',
            fang=False, deco={'anger': (436, 100), 'excl': (420, 60), 'hearts': [(70, 110, 17), (44, 66, 12)]})


def build(kind):
    return svg_doc(DEFS, back_layer() + body_layer() + head_layer() + FACE.face(kind))


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for k in ['blank'] + KINDS:
        open(os.path.join(out, f'{k}.svg'), 'w', encoding='utf-8').write(build(k))
    print('svg ditulis:', len(KINDS) + 1)
