"""Aksesori untuk karakter SVG (satu gambar per aksesori per karakter, ditempel di kepala/leher saat animasi).
Tiap karakter (tools/<id>_svg.py) menyediakan ANCHORS (head_top, eyes, neck), EL, ER, EYE_RX, EYE_RY; aksesori disesuaikan otomatis.
Kanvas aksesori = 540 x (460 + EXTRA): ruang tambahan EXTRA di atas supaya topi tinggi tidak terpotong. Koordinat SVG digeser EXTRA ke bawah.
Jenis jangkar: 'top' (hiasan kepala), 'face' (kacamata, headphone), 'neck' (syal)."""
import math

W, H, EXTRA = 540, 460, 120
import json, os
ITEMS = [(i['id'], i['name'], i['level'], i['anchor']) for i in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'accessories.json'), encoding='utf-8'))]   # id, nama, level minimal, jangkar (sumber: src/accessories.json)
ANCHOR_OF = {i: a for i, _, _, a in ITEMS}

DEFS = '''<defs>
<linearGradient id="aGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a6"/><stop offset=".5" stop-color="#ffcf4d"/><stop offset="1" stop-color="#e8a020"/></linearGradient>
<linearGradient id="aRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7e9a"/><stop offset="1" stop-color="#e03560"/></linearGradient>
<linearGradient id="aScarf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f26469"/><stop offset="1" stop-color="#d63a44"/></linearGradient>
<linearGradient id="aPurple" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6be0"/><stop offset="1" stop-color="#52358f"/></linearGradient>
<linearGradient id="aDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4668"/><stop offset="1" stop-color="#1c2236"/></linearGradient>
<linearGradient id="aLens" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3350"/><stop offset="1" stop-color="#0e1222"/></linearGradient>
</defs>'''


def _bow(cx, cy, s=1.0, rot=-18):
    loop = 'M0 0 C-22 -34 -62 -32 -58 0 C-56 28 -22 26 0 0Z'
    return (f'<g transform="translate({cx} {cy}) rotate({rot}) scale({s})">'
            f'<path d="M-4 6 L-30 52 L-12 46 L-4 62 L4 8Z" fill="url(#aRed)" opacity=".95"/><path d="M4 6 L30 52 L12 46 L4 62 L-4 8Z" fill="url(#aRed)" opacity=".95"/>'
            f'<path d="{loop}" fill="url(#aRed)"/><path d="{loop}" fill="url(#aRed)" transform="scale(-1 1)"/>'
            f'<path d="M-44 -10 C-40 -20 -26 -22 -16 -14" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/>'
            f'<ellipse cx="0" cy="0" rx="12" ry="13" fill="#e03560"/><ellipse cx="-3" cy="-4" rx="4" ry="3" fill="#fff" opacity=".6"/></g>')


def _eyes(ds):
    return getattr(ds, 'EYES', None) or [(ds.EL[0], ds.EL[1], ds.EYE_RX, ds.EYE_RY), (ds.ER[0], ds.ER[1], ds.EYE_RX, ds.EYE_RY)]


def _glasses(ds):
    (l, r_) = _eyes(ds); side = getattr(ds, 'SIDE', False)
    rl, rr = max(l[2], l[3]) + 14, max(r_[2], r_[3]) + 14
    ring = lambda e, r: (f'<circle cx="{e[0]}" cy="{e[1]}" r="{r}" fill="#cfe9ff" fill-opacity=".16" stroke="#2b3550" stroke-width="7"/>'
                         f'<path d="M{e[0] - r * .62:.1f} {e[1] - r * .5:.1f} Q{e[0] - r * .3:.1f} {e[1] - r * .84:.1f} {e[0] + r * .1:.1f} {e[1] - r * .86:.1f}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="4" stroke-linecap="round"/>')
    out = ring(l, rl) + ring(r_, rr)
    out += f'<path d="M{l[0] + rl - 2} {l[1] - 8} Q{(l[0] + r_[0]) / 2} {(l[1] + r_[1]) / 2 - 30} {r_[0] - rr + 2} {r_[1] - 8}" fill="none" stroke="#2b3550" stroke-width="7" stroke-linecap="round"/>'
    if not side:
        out += f'<path d="M{l[0] - rl + 2} {l[1] - 6} L{l[0] - rl - 26} {l[1] - 18}" stroke="#2b3550" stroke-width="7" stroke-linecap="round"/>'
    out += f'<path d="M{r_[0] + rr - 2} {r_[1] - 6} L{r_[0] + rr + (46 if side else 26)} {r_[1] - 18}" stroke="#2b3550" stroke-width="7" stroke-linecap="round"/>'
    return out


def _shades(ds):
    (l, r_) = _eyes(ds); side = getattr(ds, 'SIDE', False)
    rl, rr = max(l[2], l[3]) + 14, max(r_[2], r_[3]) + 14
    def lens(e, r):
        x, y = e[0], e[1]
        return (f'<path d="M{x - r * 1.08:.1f} {y - r * .72:.1f} L{x + r * 1.08:.1f} {y - r * .72:.1f} Q{x + r * 1.1:.1f} {y + r * .9:.1f} {x:.1f} {y + r * .92:.1f} Q{x - r * 1.1:.1f} {y + r * .9:.1f} {x - r * 1.08:.1f} {y - r * .72:.1f}Z" fill="url(#aLens)" stroke="#11162a" stroke-width="5" stroke-linejoin="round"/>'
                f'<path d="M{x - r * .8:.1f} {y - r * .5:.1f} L{x - r * .2:.1f} {y - r * .5:.1f} L{x - r * .5:.1f} {y + r * .3:.1f} L{x - r * .86:.1f} {y + r * .3:.1f}Z" fill="#fff" fill-opacity=".22"/>')
    out = lens(l, rl) + lens(r_, rr)
    out += f'<path d="M{l[0] + rl * 1.0:.1f} {l[1] - rl * .6:.1f} Q{(l[0] + r_[0]) / 2} {(l[1] + r_[1]) / 2 - rl * .95:.1f} {r_[0] - rr * 1.0:.1f} {r_[1] - rr * .6:.1f}" fill="none" stroke="#11162a" stroke-width="9" stroke-linecap="round"/>'
    if not side:
        out += f'<path d="M{l[0] - rl * 1.08:.1f} {l[1] - rl * .6:.1f} L{l[0] - rl - 28:.1f} {l[1] - rl * .75:.1f}" stroke="#11162a" stroke-width="8" stroke-linecap="round"/>'
    out += f'<path d="M{r_[0] + rr * 1.08:.1f} {r_[1] - rr * .6:.1f} L{r_[0] + rr + (48 if side else 28):.1f} {r_[1] - rr * .75:.1f}" stroke="#11162a" stroke-width="8" stroke-linecap="round"/>'
    return out


def _scarf(ny):
    y = ny - 316
    return (f'<g transform="translate(0 {y})">'
            '<path d="M318 346 L352 340 L362 420 L336 410 L318 424Z" fill="url(#aScarf)"/>'
            '<path d="M326 372 L356 366 M328 392 L358 386" stroke="#fff1d6" stroke-width="7" stroke-linecap="round"/>'
            '<path d="M184 322 C226 352 314 352 356 322 L364 352 C318 384 222 384 176 352Z" fill="url(#aScarf)"/>'
            '<path d="M214 346 L222 368 M246 356 L252 378 M278 358 L282 380 M310 354 L314 376" stroke="#fff1d6" stroke-width="6" stroke-linecap="round" opacity=".9"/>'
            '<path d="M196 330 C232 352 308 352 346 330" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="4" stroke-linecap="round"/></g>')


def _headphones(fy):
    return (f'<g transform="translate(0 {fy})">'
            '<path d="M106 204 C104 14 436 14 434 204" fill="none" stroke="url(#aDark)" stroke-width="16" stroke-linecap="round"/>'
            '<path d="M120 150 C140 70 400 70 420 150" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="4" stroke-linecap="round"/>'
            '<rect x="82" y="168" width="44" height="84" rx="22" fill="url(#aDark)"/><rect x="414" y="168" width="44" height="84" rx="22" fill="url(#aDark)"/>'
            '<rect x="92" y="184" width="24" height="52" rx="12" fill="none" stroke="#4fd1ff" stroke-width="5"/><rect x="424" y="184" width="24" height="52" rx="12" fill="none" stroke="#4fd1ff" stroke-width="5"/></g>')


def _headphones_side(ds=None):
    hb = getattr(ds, 'HEAD_BOX', None)
    if hb:                                                   # menyesuaikan kotak kepala karakter (x0, y0, x1, y1)
        x0, y0, x1, y1 = hb; ym = y0 + (y1 - y0) * .55; cy = (y0 - 2 - .25 * ym) / .75; wd = x1 - x0
        return (f'<path d="M{x0 + 12:.1f} {ym:.1f} C{x0 + 2:.1f} {cy:.1f} {x1 - 2:.1f} {cy:.1f} {x1 - 12:.1f} {ym:.1f}" fill="none" stroke="url(#aDark)" stroke-width="15" stroke-linecap="round"/>'
                f'<path d="M{x0 + 28:.1f} {ym - 40:.1f} C{x0 + 50:.1f} {y0 + 12:.1f} {x1 - 50:.1f} {y0 + 12:.1f} {x1 - 28:.1f} {ym - 40:.1f}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="4" stroke-linecap="round"/>'
                f'<rect x="{x1 - wd * .34:.1f}" y="{ym - 8:.1f}" width="{wd * .15:.1f}" height="{wd * .30:.1f}" rx="{wd * .075:.1f}" fill="url(#aDark)"/>'
                f'<rect x="{x1 - wd * .31:.1f}" y="{ym + 2:.1f}" width="{wd * .09:.1f}" height="{wd * .20:.1f}" rx="{wd * .045:.1f}" fill="none" stroke="#4fd1ff" stroke-width="4.5"/>')
    return ('<path d="M110 200 C92 26 388 -6 396 190" fill="none" stroke="url(#aDark)" stroke-width="16" stroke-linecap="round"/>'
            '<path d="M128 150 C150 70 360 66 380 150" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="4" stroke-linecap="round"/>'
            '<rect x="296" y="176" width="46" height="88" rx="23" fill="url(#aDark)"/><rect x="306" y="192" width="26" height="56" rx="13" fill="none" stroke="#4fd1ff" stroke-width="5"/>')


def _crown(ty):
    return (f'<g transform="translate(0 {ty})">'
            '<path d="M200 86 L196 38 L236 64 L270 22 L304 64 L344 38 L340 86 Q270 102 200 86Z" fill="url(#aGold)" stroke="#d8941a" stroke-width="3" stroke-linejoin="round"/>'
            '<path d="M204 76 Q270 92 336 76" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>'
            '<circle cx="270" cy="66" r="9" fill="#ff4f7b" stroke="#fff" stroke-opacity=".6" stroke-width="2"/><circle cx="232" cy="76" r="6" fill="#4fb8ff"/><circle cx="308" cy="76" r="6" fill="#4fb8ff"/>'
            '<circle cx="196" cy="38" r="6" fill="#fff6c0"/><circle cx="270" cy="22" r="7" fill="#fff6c0"/><circle cx="344" cy="38" r="6" fill="#fff6c0"/></g>')


def _wizard(ty):
    return (f'<g transform="translate(0 {ty})">'
            '<path d="M192 82 C214 60 232 8 296 -26 C300 22 322 62 350 82Z" fill="url(#aPurple)"/>'
            '<path d="M196 76 C240 90 300 90 346 76 L350 86 C300 104 240 104 192 86Z" fill="#f2c94c"/>'
            '<ellipse cx="270" cy="88" rx="132" ry="22" fill="url(#aPurple)" stroke="#3d2670" stroke-width="3"/>'
            '<path d="M170 92 Q270 112 370 92" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="4" stroke-linecap="round"/>'
            '<polygon points="268,40 273,52 286,52 276,60 280,72 268,65 256,72 260,60 250,52 263,52" fill="#ffe27a"/></g>')


def _halo(ty):
    return (f'<g transform="translate(0 {ty})"><ellipse cx="270" cy="30" rx="70" ry="18" fill="none" stroke="#ffe27a" stroke-opacity=".35" stroke-width="20"/>'
            '<ellipse cx="270" cy="30" rx="70" ry="18" fill="none" stroke="url(#aGold)" stroke-width="9"/>'
            '<path d="M214 26 Q236 14 262 13" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="3" stroke-linecap="round"/></g>')


def build(acc_id, ds):
    """SVG (540 x 460+EXTRA) berisi satu aksesori pada posisi diam karakter `ds` (mengikuti ds.XF dan ds.ANCHORS)."""
    A = ds.ANCHORS; side = getattr(ds, 'SIDE', False)
    ty, fy, ny = A['head_top'][1] - 62, A['eyes'][1] - 190, A['neck'][1]
    dxt, dxn = A['head_top'][0] - 270, A['neck'][0] - 270
    k = getattr(ds, 'ACC_SCALE', 1.0)
    def wrap(dx, inner, anchor='head_top'):
        g = f'<g transform="translate({dx} 0)">{inner}</g>'
        if k == 1.0: return g
        ax, ay = A[anchor]                                   # skala aksesori di sekitar titik jangkarnya
        return f'<g transform="translate({ax} {ay}) scale({k}) translate({-ax} {-ay})">{g}</g>'
    if acc_id == 'bow':        body = wrap(dxt, _bow(338, 86 + ty, 1.0, 18))
    elif acc_id == 'glasses':  body = _glasses(ds)
    elif acc_id == 'shades':   body = _shades(ds)
    elif acc_id == 'scarf':    body = wrap(dxn, _scarf(ny), 'neck')
    elif acc_id == 'headphones': body = _headphones_side(ds) if side else _headphones(fy)
    elif acc_id == 'crown':    body = wrap(dxt, _crown(ty))
    elif acc_id == 'wizard':   body = wrap(dxt, _wizard(ty))
    elif acc_id == 'halo':     body = wrap(dxt, _halo(ty))
    else: raise ValueError(acc_id)
    xf = getattr(ds, 'XF', None)
    if xf: body = f'<g transform="translate({xf[0]} {xf[1]}) scale({xf[2]})">{body}</g>'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H + EXTRA}" viewBox="0 {-EXTRA} {W} {H + EXTRA}">{DEFS}{body}</svg>')


def anchor_point(acc_anchor, ds):
    """Titik jangkar (koordinat SVG akhir, setelah ds.XF) untuk jenis jangkar."""
    A = ds.ANCHORS
    x, y = {'top': A['head_top'], 'face': A['eyes'], 'neck': A['neck']}[acc_anchor]
    xf = getattr(ds, 'XF', None)
    return (x * xf[2] + xf[0], y * xf[2] + xf[1]) if xf else (x, y)
