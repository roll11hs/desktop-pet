// Karakter teman: hanya menggambar frame sesuai perintah dari proses utama (posisi digerakkan oleh main.js). Tidak menangkap mouse.
const canvas = document.getElementById('pet');
const ctx = canvas.getContext('2d');
const frames = {};
let charId = '', facing = 'front', flip = false, state = 'idle', dir = 'left', timer = null, blinkTimer = null, current = 'idle_0';
const acc = { id: '', items: null, frames: null, img: null };

const seq = (names, ms) => names.map((n) => [n, ms]);
const SEQ = {
  idle: seq(['idle_0', 'idle_1'], 650), walk: seq(['walk_0', 'walk_1', 'walk_2', 'walk_3'], 170), sleep: seq(['sleep_0', 'sleep_1'], 900),
  hop: seq(['hop_0', 'hop_1', 'hop_2', 'hop_3', 'hop_4', 'hop_5'], 95),
  heart: seq(['fun_heart_0', 'fun_heart_1', 'fun_heart_0', 'fun_heart_1', 'fun_heart_0', 'fun_heart_1'], 290)
};

function fitCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}
function draw(name) {
  const img = frames[name];
  if (!img || !img.naturalWidth) return;
  current = name; fitCanvas();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const s = Math.min(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
  const dw = img.naturalWidth * s, dh = img.naturalHeight * s, dx = (canvas.width - dw) / 2, dy = canvas.height - dh;
  ctx.save();
  if (flip) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
  ctx.drawImage(img, dx, dy, dw, dh);
  if (acc.img && acc.items && acc.frames) {                       // aksesori yang dipakai karakter ini
    const it = acc.items[acc.id], M = acc.frames[name] && acc.frames[name][it.anchor];
    if (M) { ctx.translate(dx, dy); ctx.scale(s, s); ctx.transform(M[0], M[1], M[2], M[3], M[4], M[5]); ctx.drawImage(acc.img, it.x, it.y, it.w, it.h); }
  }
  ctx.restore();
}
function setAcc(a) {
  acc.id = (a && a.id) || ''; acc.items = a && a.data ? a.data.items : null; acc.frames = a && a.data ? a.data.frames : null; acc.img = null;
  if (acc.id && acc.items && acc.items[acc.id] && charId) {
    const img = new Image(), mine = acc.id;
    img.onload = () => { if (acc.id === mine) { acc.img = img; draw(current); } };
    img.src = `../assets/characters/${encodeURIComponent(charId)}/acc/${encodeURIComponent(acc.id)}.png`;
  } else draw(current);
}

function clearTimers() { clearTimeout(timer); clearTimeout(blinkTimer); timer = blinkTimer = null; }
function loop(list) { let i = 0; const step = () => { const [n, ms] = list[i++ % list.length]; draw(n); timer = setTimeout(step, ms); }; step(); }
function once(list, done) { let i = 0; const step = () => { if (i >= list.length) { done && done(); return; } const [n, ms] = list[i++]; draw(n); timer = setTimeout(step, ms); }; step(); }
function scheduleBlink() {
  blinkTimer = setTimeout(() => {
    if (state !== 'idle') return;
    clearTimeout(timer); draw('blink');
    timer = setTimeout(() => { if (state === 'idle') { loop(SEQ.idle); scheduleBlink(); } }, 140);
  }, 3000 + Math.random() * 4000);
}
function setState(st, d) {
  clearTimers(); state = st; if (d) dir = d;
  flip = (facing === 'left' || facing === 'right') && dir !== facing;       // karakter yang gambarnya menghadap kiri/kanan dicerminkan sesuai arah
  if (st === 'walk') loop(SEQ.walk);
  else if (st === 'sleep') loop(SEQ.sleep);
  else if (st === 'hop' || st === 'heart') once(SEQ[st], () => setState('idle'));
  else { loop(SEQ.idle); scheduleBlink(); }
}

window.compAPI.onInit((d) => {
  charId = d.char; facing = d.facing || 'front';
  let n = 0;
  window.FRAME_NAMES.forEach((name) => {
    const img = new Image();
    img.onload = img.onerror = () => { if (++n === window.FRAME_NAMES.length) { setAcc(d.acc); setState('idle'); } };
    img.src = `../assets/characters/${encodeURIComponent(charId)}/frames/${name}.png`;
    frames[name] = img;
  });
});
window.compAPI.onState((s) => setState(s.state, s.dir));
window.compAPI.onAcc((a) => setAcc(a));
window.addEventListener('resize', () => draw(current));
