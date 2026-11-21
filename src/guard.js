// Fungsi murni untuk "penjaga keberadaan karakter" (v1.7). Dipisah dari main.js supaya bisa diuji tanpa Electron.
// Semua rect berbentuk { x, y, width, height } dalam koordinat layar virtual Windows (bisa negatif untuk monitor di kiri/atas).

function intersectArea(a, b) {
  const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width), y2 = Math.min(a.y + a.height, b.y + b.height);
  return x2 > x1 && y2 > y1 ? (x2 - x1) * (y2 - y1) : 0;
}

// Bagian (0..1) dari jendela `b` yang berada di dalam salah satu area layar `rects`. Area layar tidak saling tumpang tindih.
function visibleFraction(b, rects) {
  const total = b.width * b.height;
  if (!(total > 0)) return 0;
  let s = 0;
  for (const r of rects) s += intersectArea(b, r);
  return Math.min(1, s / total);
}

// Posisi "rumah" (pojok kanan bawah area kerja) untuk jendela berukuran w x h.
function homeFor(wa, w, h, margin) {
  return { x: wa.x + wa.width - w - margin, y: wa.y + wa.height - h + 6 };
}

// Pilih area kerja tempat karakter sebaiknya tinggal: yang sedang ditempati jika masih terlihat >= minFraction,
// jika tidak, area kerja utama. `displays` = [{ workArea }], `primary` = { workArea }.
function pickWorkArea(b, displays, primary, minFraction = 0.25) {
  if (b) {
    let best = null, bestArea = 0;
    for (const d of displays) {
      const a = intersectArea(b, d.workArea);
      if (a > bestArea) { bestArea = a; best = d; }
    }
    if (best && visibleFraction(b, displays.map((d) => d.workArea)) >= minFraction) return best.workArea;
  }
  return primary.workArea;
}

module.exports = { intersectArea, visibleFraction, homeFor, pickWorkArea };
