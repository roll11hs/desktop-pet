"""Robot chibi (kepala layar gelap bermata cyan, tampak depan, simetris) sebagai SVG. Frame dibuat oleh tools/gen_frames_svg.py robot."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from svgkit import mirror, ribbon, svg_doc, Face, KINDS

EL, ER = (208, 192), (332, 192)
EYE_RX, EYE_RY = 30, 38
ANCHORS = {'head_top': (270, 70), 'eyes': (270, 192), 'neck': (270, 322), 'horn_l': (200, 74), 'horn_r': (340, 74)}
AVATAR = (84, 0, 456, 372)

SHELL, SHELL_L, SHELL_D = '#dfe8f4', '#f7fbff', '#aebccf'
ACC, ACC_D = '#ff9440', '#d9691a'
SCREEN, SCREEN_E = '#0f1a30', '#1a2c4e'
CYAN, CYAN_L, CYAN_D = '#59ecff', '#d4fbff', '#27bcd6'

DEFS = f'''<defs>
<linearGradient id="gShell" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{SHELL_L}"/><stop offset=".55" stop-color="{SHELL}"/><stop offset="1" stop-color="{SHELL_D}"/></linearGradient>
<linearGradient id="gAcc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb066"/><stop offset="1" stop-color="{ACC_D}"/></linearGradient>
<linearGradient id="gScreen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{SCREEN_E}"/><stop offset="1" stop-color="{SCREEN}"/></linearGradient>
<radialGradient id="gEye" cx=".5" cy=".6" r=".8"><stop offset="0" stop-color="{CYAN_L}"/><stop offset=".5" stop-color="{CYAN}"/><stop offset="1" stop-color="{CYAN_D}"/></radialGradient>
<radialGradient id="gOrb" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#ffb84a"/><stop offset="1" stop-color="{ACC_D}"/></radialGradient>
<radialGradient id="gGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd27a" stop-opacity=".9"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
</defs>'''


def back_layer():
    # antena dengan bola menyala
    return ('<path d="M270 78 L270 34" stroke="#8d9db3" stroke-width="9" stroke-linecap="round"/>'
            '<circle cx="270" cy="26" r="34" fill="url(#gGlow)"/><circle cx="270" cy="26" r="15" fill="url(#gOrb)"/><ellipse cx="265" cy="20" rx="5" ry="3.5" fill="#fff" opacity=".85"/>')


def body_layer():
    s = '<path d="M196 312 Q188 312 188 326 L188 408 Q188 438 218 438 L322 438 Q352 438 352 408 L352 326 Q352 312 344 312Z" fill="url(#gShell)"/>'
    # panel dada
    s += f'<rect x="222" y="338" width="96" height="62" rx="16" fill="url(#gScreen)"/>'
    s += f'<circle cx="248" cy="369" r="11" fill="url(#gOrb)"/><ellipse cx="245" cy="365" rx="4" ry="3" fill="#fff" opacity=".8"/>'
    s += f'<rect x="270" y="356" width="34" height="8" rx="4" fill="{CYAN}"/><rect x="270" y="372" width="22" height="8" rx="4" fill="{CYAN_D}"/>'
    s += f'<rect x="188" y="412" width="164" height="10" fill="url(#gAcc)" opacity=".95"/>'
    foot = ('<path d="M168 440 C168 420 194 414 214 414 C234 414 260 420 260 440 C260 454 240 458 214 458 C188 458 168 454 168 440Z" fill="url(#gAcc)"/>'
            '<path d="M180 444 Q214 452 248 444" fill="none" stroke="#ffd2a0" stroke-width="4" stroke-linecap="round" opacity=".7"/>')
    s += foot + mirror(foot)
    # lengan kapsul + tangan penjepit
    arm = ('<rect x="146" y="326" width="40" height="66" rx="20" fill="url(#gShell)" transform="rotate(14 166 359)"/><circle cx="176" cy="332" r="13" fill="url(#gAcc)"/>'
           '<path d="M150 388 C140 396 144 412 158 410 C166 408 168 398 164 390Z M170 390 C166 398 170 412 182 410 C194 406 190 394 184 390Z" fill="url(#gAcc)"/>')
    s += arm + mirror(arm)
    return s


def head_layer():
    # "telinga" cakram di sisi kepala
    ear = ('<circle cx="98" cy="200" r="30" fill="url(#gAcc)"/><circle cx="98" cy="200" r="15" fill="#ffd9ae"/><circle cx="98" cy="200" r="7" fill="url(#gAcc)"/>')
    s = ear + mirror(ear)
    s += '<rect x="104" y="72" width="332" height="258" rx="86" fill="url(#gShell)"/>'
    s += '<ellipse cx="200" cy="96" rx="72" ry="14" fill="#fff" opacity=".55" transform="rotate(-8 200 96)"/>'
    s += f'<rect x="128" y="106" width="284" height="196" rx="64" fill="url(#gScreen)"/><rect x="128" y="106" width="284" height="196" rx="64" fill="none" stroke="#5b708f" stroke-width="3"/>'
    s += '<path d="M150 124 Q270 100 392 124 L392 150 Q270 134 150 150Z" fill="#fff" opacity=".08"/>'
    s += '<ellipse cx="156" cy="256" rx="22" ry="13" fill="#ff7aa8" opacity=".6"/><ellipse cx="384" cy="256" rx="22" ry="13" fill="#ff7aa8" opacity=".6"/>'
    return s


FACE = Face(EL, ER, EYE_RX, EYE_RY, mouth=(270, 262), ms=.8, ink=CYAN, eye_fill='url(#gEye)', eye_hl='#fff', brow=CYAN_D, brow_angry='#ff6b6b',
            mouth_fill=CYAN_D, tongue='#aef6ff', tooth='#ffffff', tear_fill='#9fe8ff', tear_edge='#59ecff', fang=False, eye_shape='rect',
            deco={'anger': (430, 100), 'excl': (424, 56), 'hearts': [(64, 120, 17), (40, 76, 12)]})


def build(kind):
    return svg_doc(DEFS, back_layer() + body_layer() + head_layer() + FACE.face(kind))


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for k in ['blank'] + KINDS:
        open(os.path.join(out, f'{k}.svg'), 'w', encoding='utf-8').write(build(k))
    print('svg ditulis:', len(KINDS) + 1)
