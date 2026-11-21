"""Perangkat bersama untuk karakter berbasis SVG: bentuk dasar (pita meruncing, hati, bintang, ...) dan `Face`,
penggambar 14 ekspresi (mata, alis, mulut, hiasan) yang bisa dipakai ulang oleh semua karakter lewat parameter geometri & warna.
Setiap karakter (tools/chars/<id>.py) hanya perlu menggambar tubuh tanpa wajah + membuat satu objek Face."""
import math

W, H = 540, 460
KINDS = ['open', 'sleepy', 'happy', 'angry', 'sad', 'sad2', 'surprise', 'heart', 'star', 'laugh', 'bleh', 'dizzy', 'derp', 'kiss']


def mirror(inner, cx=W / 2):
    return f'<g transform="translate({cx * 2} 0) scale(-1 1)">{inner}</g>'


def ribbon(segments, widths, n=120):
    """Bentuk meruncing mengikuti rangkaian kurva Bezier kubik [(P0,P1,P2,P3), ...]. Mengembalikan (path_d, titik_tengah)."""
    pts = []
    for (p0, p1, p2, p3) in segments:
        for i in range(n):
            t = i / n; u = 1 - t
            pts.append((u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
                        u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1]))
    pts.append(segments[-1][3])
    k = len(pts); L, R = [], []
    for i in range(k):
        a = pts[max(i - 1, 0)]; b = pts[min(i + 1, k - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]; d = math.hypot(dx, dy) or 1
        nx, ny = -dy / d, dx / d
        s = i / (k - 1); idx = s * (len(widths) - 1); j = min(int(idx), len(widths) - 2); w = widths[j] + (widths[j + 1] - widths[j]) * (idx - j)
        L.append((pts[i][0] + nx * w / 2, pts[i][1] + ny * w / 2)); R.append((pts[i][0] - nx * w / 2, pts[i][1] - ny * w / 2))
    poly = L + R[::-1]
    return 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in poly) + 'Z', pts


def heart(cx, cy, r, color='#ff5a88'):
    return (f'<path d="M{cx} {cy + r * .95} C{cx - r * 1.6} {cy - r * .1} {cx - r * .7} {cy - r * 1.2} {cx} {cy - r * .35} C{cx + r * .7} {cy - r * 1.2} {cx + r * 1.6} {cy - r * .1} {cx} {cy + r * .95}Z" fill="{color}"/>'
            f'<ellipse cx="{cx - r * .45}" cy="{cy - r * .4}" rx="{r * .22}" ry="{r * .15}" fill="#ffd3e0"/>')


def star(cx, cy, r):
    pts = ' '.join(f'{cx + (r if i % 2 == 0 else r * .46) * math.sin(i * math.pi / 5):.1f},{cy - (r if i % 2 == 0 else r * .46) * math.cos(i * math.pi / 5):.1f}' for i in range(10))
    return f'<polygon points="{pts}" fill="#ffd54a" stroke="#e8a01c" stroke-width="3" stroke-linejoin="round"/><circle cx="{cx - r * .2}" cy="{cy - r * .2}" r="{r * .13}" fill="#fff"/>'


def spiral(cx, cy, r, color):
    pts = [(cx + (r * t / (5 * math.pi)) * math.cos(t), cy + (r * t / (5 * math.pi)) * math.sin(t)) for t in [0.3 + i * 0.1 for i in range(int((5 * math.pi - 0.3) / 0.1))]]
    return f'<polyline points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" fill="none" stroke="{color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'


def tear(cx, cy, r=7, fill='#9fd4ff', edge='#6fb2ef'):
    return f'<path d="M{cx} {cy - r * 1.7} C{cx - r * 1.2} {cy - r * .2} {cx - r} {cy + r} {cx} {cy + r} C{cx + r} {cy + r} {cx + r * 1.2} {cy - r * .2} {cx} {cy - r * 1.7}Z" fill="{fill}" stroke="{edge}" stroke-width="1.5"/>'


def flame(x, y, s=1.0):
    return (f'<path d="M{x} {y} C{x - 26 * s} {y - 8 * s} {x - 34 * s} {y - 40 * s} {x - 6 * s} {y - 54 * s} C{x - 10 * s} {y - 30 * s} {x + 10 * s} {y - 32 * s} {x + 6 * s} {y - 52 * s} C{x + 36 * s} {y - 36 * s} {x + 30 * s} {y - 6 * s} {x} {y}Z" fill="#ff8a2a"/>'
            f'<path d="M{x} {y} C{x - 14 * s} {y - 6 * s} {x - 14 * s} {y - 24 * s} {x} {y - 32 * s} C{x + 14 * s} {y - 24 * s} {x + 14 * s} {y - 6 * s} {x} {y}Z" fill="#ffd34a"/>')


def anger_mark(x, y, r=17):
    return ''.join(f'<path d="M{x + sx * r * .1} {y + sy * r * 1.0} Q{x + sx * r * .1} {y + sy * r * .1} {x + sx * r * 1.0} {y + sy * r * .1}" fill="none" stroke="#e0303c" stroke-width="4.5" stroke-linecap="round"/>' for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)))


class Face:
    """Wajah berparameter. EL/ER = pusat mata kiri/kanan; (rx, ry) = jari-jari mata kiri; (rx2, ry2) = mata kanan (opsional, untuk tampak samping).
    mouth = pusat mulut; mouth_rot/mouth_sx memutar & melebarkan mulut (tampak samping). fierce=True: ekspresi bawaan 'open' = garang (alis marah + mulut mengaum).
    deco: posisi hiasan {'anger': (x,y), 'excl': (x,y), 'hearts': [(x,y,r), (x,y,r)]}."""

    def __init__(self, EL, ER, rx, ry, mouth=(270, 272), ms=1.0, ink='#241f3a', eye_fill='url(#gEye)', eye_hl='#fff', brow='#3a7fcc', brow_angry='#2c62a8',
                 mouth_fill='#7a2840', tongue='#ff7f94', tooth='#ffffff', tear_fill='#9fd4ff', tear_edge='#6fb2ef', fang=True, brows_default=False, eye_shape='ellipse',
                 deco=None, rx2=None, ry2=None, mouth_rot=0, mouth_sx=1.0, fierce=False):
        self.EL, self.ER, self.rx, self.ry = EL, ER, rx, ry
        self.rx2, self.ry2 = rx2 or rx, ry2 or ry
        self.MX, self.MY = mouth
        self.ms, self.ink, self.eye_fill, self.eye_hl = ms, ink, eye_fill, eye_hl
        self.brow, self.brow_angry = brow, brow_angry
        self.mouth_fill, self.tongue, self.tooth = mouth_fill, tongue, tooth
        self.tear_fill, self.tear_edge = tear_fill, tear_edge
        self.fang, self.brows_default, self.eye_shape = fang, brows_default, eye_shape
        self.mouth_rot, self.mouth_sx, self.fierce = mouth_rot, mouth_sx, fierce
        self.deco = deco or {'anger': (430, 100), 'excl': (416, 60), 'hearts': [(70, 110, 17), (44, 66, 12)]}

    def _r(self, c):                                   # jari-jari mata untuk pusat c (kiri atau kanan)
        return (self.rx, self.ry) if c[0] <= (self.EL[0] + self.ER[0]) / 2 else (self.rx2, self.ry2)

    # ----- mata -----
    def eye_open(self, c, sx=1.0, sy=1.0, dx=0, dy=0):
        r0x, r0y = self._r(c)
        cx, cy = c[0] + dx, c[1] + dy; rx, ry = r0x * sx, r0y * sy
        if self.eye_shape == 'rect':
            shape = f'<rect x="{cx - rx:.1f}" y="{cy - ry:.1f}" width="{rx * 2:.1f}" height="{ry * 2:.1f}" rx="{min(rx, ry) * .55:.1f}" fill="{self.eye_fill}"/>'
        else:
            shape = f'<ellipse cx="{cx}" cy="{cy}" rx="{rx:.1f}" ry="{ry:.1f}" fill="{self.eye_fill}"/>'
        return (shape + f'<circle cx="{cx - rx * .3:.1f}" cy="{cy - ry * .36:.1f}" r="{rx * .34:.1f}" fill="{self.eye_hl}"/>'
                f'<circle cx="{cx + rx * .34:.1f}" cy="{cy + ry * .34:.1f}" r="{rx * .15:.1f}" fill="{self.eye_hl}" opacity=".92"/>')

    def eye_happy(self, c, w=1.0):
        cx, cy = c; r = self._r(c)[0] * .86
        return f'<path d="M{cx - r * w} {cy + 12} Q{cx} {cy - r * w * .9} {cx + r * w} {cy + 12}" fill="none" stroke="{self.ink}" stroke-width="9" stroke-linecap="round"/>'

    def eye_sleepy(self, c):
        cx, cy = c; r = self._r(c)[0] * .86
        return f'<path d="M{cx - r} {cy - 6} Q{cx} {cy + r * .75} {cx + r} {cy - 6}" fill="none" stroke="{self.ink}" stroke-width="9" stroke-linecap="round"/>'

    def brow_line(self, c, side, mode='sad', lift=0):
        """side=+1 mata kiri, -1 mata kanan (cermin)."""
        cx, cy = c; rx, ry = self._r(c); y = cy - ry * 1.44 - lift
        w = rx * .9
        if mode == 'sad':     a, b = (cx - side * w, y + 14), (cx + side * w * .8, y - 8)
        elif mode == 'angry': a, b = (cx - side * w, y), (cx + side * w * .86, y + 24)
        else:                 a, b = (cx - w * .86, y + 6), (cx + w * .86, y + 6)
        col = self.brow_angry if mode == 'angry' else self.brow
        return f'<path d="M{a[0]} {a[1]} L{b[0]} {b[1]}" stroke="{col}" stroke-width="{12 if mode == "angry" else 9}" stroke-linecap="round" fill="none"/>'

    # ----- mulut -----
    def _roar(self):
        MX, MY, MF, TG, TH = self.MX, self.MY, self.mouth_fill, self.tongue, self.tooth
        p0, c, p2 = (MX - 104, MY - 6), (MX - 4, MY - 38), (MX + 100, MY + 8)
        d = f'M{p0[0]} {p0[1]} Q{c[0]} {c[1]} {p2[0]} {p2[1]} C{MX + 96} {MY + 58} {MX + 30} {MY + 74} {MX - 20} {MY + 68} C{MX - 72} {MY + 62} {MX - 104} {MY + 30} {p0[0]} {p0[1]}Z'
        top = ''
        for i, t in enumerate((.12, .26, .40, .54, .68, .82)):
            u = 1 - t; x = u * u * p0[0] + 2 * u * t * c[0] + t * t * p2[0]; y = u * u * p0[1] + 2 * u * t * c[1] + t * t * p2[1]
            h = 26 if i in (1, 4) else 18                                  # taring lebih panjang di dua tempat
            top += f'<path d="M{x - 9:.1f} {y - 2:.1f} L{x:.1f} {y + h:.1f} L{x + 9:.1f} {y - 2:.1f}Z" fill="{TH}"/>'
        bot = ''.join(f'<path d="M{x - 8} {y + 4} L{x} {y - 16} L{x + 8} {y + 4}Z" fill="{TH}"/>' for x, y in ((MX - 58, MY + 52), (MX - 8, MY + 64), (MX + 44, MY + 62)))
        return (f'<clipPath id="cRoar"><path d="{d}"/></clipPath><path d="{d}" fill="{MF}"/>'
                f'<g clip-path="url(#cRoar)"><ellipse cx="{MX + 6}" cy="{MY + 56}" rx="58" ry="20" fill="{TG}"/>{top}{bot}</g>')

    def _m(self, kind):
        MX, MY, ink, MF, TG, TH = self.MX, self.MY, self.ink, self.mouth_fill, self.tongue, self.tooth
        if kind == 'roar':
            return self._roar()
        if kind == 'smile':
            s = (f'<path d="M{MX - 30} {MY - 2} Q{MX - 15} {MY + 24} {MX} {MY + 8} Q{MX + 15} {MY + 24} {MX + 30} {MY - 2}" fill="none" stroke="{ink}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>')
            if self.fang: s += f'<path d="M{MX + 8} {MY + 14} L{MX + 18} {MY + 13} L{MX + 14} {MY + 27}Z" fill="{TH}"/>'
        elif kind == 'open':
            s = (f'<path d="M{MX - 36} {MY - 6} Q{MX} {MY - 12} {MX + 36} {MY - 6} Q{MX + 32} {MY + 40} {MX} {MY + 44} Q{MX - 32} {MY + 40} {MX - 36} {MY - 6}Z" fill="{MF}"/>'
                 f'<ellipse cx="{MX}" cy="{MY + 36}" rx="19" ry="9" fill="{TG}"/>')
            if self.fang: s += f'<path d="M{MX - 30} {MY - 5} L{MX - 20} {MY - 6} L{MX - 25} {MY + 8}Z M{MX + 20} {MY - 6} L{MX + 30} {MY - 5} L{MX + 25} {MY + 8}Z" fill="{TH}"/>'
        elif kind == 'big':
            s = (f'<path d="M{MX - 42} {MY - 8} Q{MX} {MY - 16} {MX + 42} {MY - 8} Q{MX + 40} {MY + 50} {MX} {MY + 52} Q{MX - 40} {MY + 50} {MX - 42} {MY - 8}Z" fill="{MF}"/>'
                 f'<ellipse cx="{MX}" cy="{MY + 42}" rx="24" ry="11" fill="{TG}"/>')
            if self.fang: s += f'<path d="M{MX - 36} {MY - 7} L{MX - 24} {MY - 9} L{MX - 30} {MY + 8}Z M{MX + 24} {MY - 9} L{MX + 36} {MY - 7} L{MX + 30} {MY + 8}Z" fill="{TH}"/>'
        elif kind == 'sad':
            s = f'<path d="M{MX - 28} {MY + 16} Q{MX} {MY - 8} {MX + 28} {MY + 16}" fill="none" stroke="{ink}" stroke-width="5.5" stroke-linecap="round"/>'
        elif kind == 'grit':
            teeth = ''.join(f'<path d="M{x} {MY + 1} L{x + 8} {MY + 20} L{x + 16} {MY + 1}Z" fill="{TH}"/>' for x in range(MX - 40, MX + 36, 16))
            s = f'<path d="M{MX - 44} {MY + 2} Q{MX} {MY - 8} {MX + 44} {MY + 2} L{MX + 38} {MY + 28} Q{MX} {MY + 36} {MX - 38} {MY + 28}Z" fill="{MF}"/>{teeth}'
        elif kind == 'o':
            s = f'<ellipse cx="{MX}" cy="{MY + 12}" rx="14" ry="18" fill="{MF}"/><ellipse cx="{MX}" cy="{MY + 20}" rx="8" ry="8" fill="{TG}"/>'
        elif kind == 'bleh':
            s = (self._m('smile') + f'<path d="M{MX - 14} {MY + 12} L{MX - 16} {MY + 44} Q{MX} {MY + 58} {MX + 16} {MY + 44} L{MX + 14} {MY + 12}Z" fill="{TG}"/>'
                 f'<path d="M{MX} {MY + 20} L{MX} {MY + 44}" stroke="#e0607a" stroke-width="3" stroke-linecap="round"/>')
        elif kind == 'kiss':
            s = f'<ellipse cx="{MX}" cy="{MY + 10}" rx="10" ry="8" fill="#ee5d7c"/>'
        elif kind == 'dizzy':
            s = f'<path d="M{MX - 34} {MY + 8} Q{MX - 22} {MY - 8} {MX - 11} {MY + 8} T{MX + 11} {MY + 8} T{MX + 34} {MY + 8}" fill="none" stroke="{ink}" stroke-width="5" stroke-linecap="round"/>'
        elif kind == 'derp':
            s = self._m('smile') + f'<path d="M{MX + 12} {MY + 14} Q{MX + 30} {MY + 18} {MX + 40} {MY + 30} Q{MX + 28} {MY + 46} {MX + 14} {MY + 34}Z" fill="{TG}"/>'
        elif kind == 'sleep':
            s = f'<path d="M{MX - 22} {MY + 6} Q{MX} {MY + 16} {MX + 22} {MY + 6}" fill="none" stroke="{ink}" stroke-width="5" stroke-linecap="round"/>'
        else:
            raise ValueError(kind)
        return s

    def mouth(self, kind):
        s = self._m(kind)
        if self.ms == 1.0 and self.mouth_rot == 0 and self.mouth_sx == 1.0: return s
        return f'<g transform="translate({self.MX} {self.MY}) rotate({self.mouth_rot}) scale({self.ms * self.mouth_sx} {self.ms}) translate({-self.MX} {-self.MY})">{s}</g>'

    # ----- rangkaian ekspresi -----
    def face(self, kind):
        EL, ER = self.EL, self.ER
        rl, rr = self._r(EL), self._r(ER)
        eo, br, mo, dc = self.eye_open, self.brow_line, self.mouth, self.deco
        tr = lambda cx, cy: tear(cx, cy, 7, self.tear_fill, self.tear_edge)
        calm = (lambda: br(EL, 1, 'flat') + br(ER, -1, 'flat')) if self.brows_default else (lambda: '')
        if kind == 'blank': return ''
        if kind == 'open':
            if self.fierce: return eo(EL, 1, .86, 0, 3) + eo(ER, 1, .86, 0, 3) + br(EL, 1, 'angry') + br(ER, -1, 'angry') + mo('roar')
            return eo(EL) + eo(ER) + calm() + mo('smile')
        if kind == 'sleepy':   return self.eye_sleepy(EL) + self.eye_sleepy(ER) + mo('sleep')
        if kind == 'happy':    return self.eye_happy(EL) + self.eye_happy(ER) + mo('roar' if self.fierce else 'open')
        if kind == 'angry':    return eo(EL, 1, .76, 0, 6) + eo(ER, 1, .76, 0, 6) + br(EL, 1, 'angry') + br(ER, -1, 'angry') + mo('roar' if self.fierce else 'grit') + anger_mark(*dc['anger'])
        if kind in ('sad', 'sad2'):
            ty = 0 if kind == 'sad' else 16
            return eo(EL, 1.04, 1.0) + eo(ER, 1.04, 1.0) + br(EL, 1, 'sad') + br(ER, -1, 'sad') + mo('sad') + tr(EL[0] - rl[0] * .34, EL[1] + rl[1] * 1.2 + ty) + tr(ER[0] + rr[0] * .34, ER[1] + rr[1] * 1.2 + ty)
        if kind == 'surprise':
            x, y = dc['excl']
            return (eo(EL, 1.12, 1.1) + eo(ER, 1.12, 1.1) + br(EL, 1, 'flat', 14) + br(ER, -1, 'flat', 14) + mo('o')
                    + f'<path d="M{x - 8} {y - 20} L{x + 8} {y - 20} L{x + 4} {y + 24} L{x - 4} {y + 24}Z" fill="#ff8a2a"/><circle cx="{x}" cy="{y + 42}" r="8" fill="#ff8a2a"/>')
        if kind == 'heart':    return heart(EL[0], EL[1], rl[0] * 1.03) + heart(ER[0], ER[1], rr[0] * 1.03) + mo('roar' if self.fierce else 'open')
        if kind == 'star':     return star(EL[0], EL[1], rl[1] * .93) + star(ER[0], ER[1], rr[1] * .93) + mo('roar' if self.fierce else 'open')
        if kind == 'laugh':    return self.eye_happy(EL, 1.05) + self.eye_happy(ER, 1.05) + mo('roar' if self.fierce else 'big') + tr(EL[0] - 22, EL[1] + 34) + tr(ER[0] + 22, ER[1] + 34)
        if kind == 'bleh':     return self.eye_happy(EL) + eo(ER) + mo('bleh')
        if kind == 'dizzy':    return spiral(EL[0], EL[1], rl[0] * .97, self.ink) + spiral(ER[0], ER[1], rr[0] * .97, self.ink) + mo('dizzy')
        if kind == 'derp':     return eo(EL, 1, 1, 12, 0) + eo(ER, 1, 1, -12, 0) + mo('derp')
        if kind == 'kiss':
            (hx1, hy1, hr1), (hx2, hy2, hr2) = dc['hearts']
            return eo(EL) + self.eye_sleepy(ER) + mo('kiss') + heart(hx1, hy1, hr1, '#ee3f6c') + heart(hx2, hy2, hr2, '#ee3f6c')
        raise ValueError(kind)


def svg_doc(defs, inner):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">{defs}{inner}</svg>'
