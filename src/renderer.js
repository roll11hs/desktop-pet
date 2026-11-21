// ===== Animasi karakter berbasis frame PNG =====
const canvas = document.getElementById('pet');
const ctx = canvas.getContext('2d');
const wrap = document.getElementById('pet-wrap');

const FRAME_NAMES = window.FRAME_NAMES;        // dari frames.js (dibuat oleh tools/gen_frames.py)
const frames = {};
let charFacing = 'front';     // arah hadap gambar asli: 'front' | 'left' | 'right'
let flip = false;             // cerminkan gambar agar menghadap arah jalan

const HOVER_MS = 3000;                         // kursor diam di karakter selama ini -> ekspresi lucu
const FUN = ['bleh', 'dizzy', 'kiss', 'surprise', 'heart', 'star', 'laugh', 'derp'];

// urutan frame: [nama, lama tampil (ms)]
const seq = (names, ms) => names.map((n) => [n, ms]);
const SEQ = {
  idle:    seq(['idle_0', 'idle_1'], 650),
  walk:    seq(['walk_0', 'walk_1', 'walk_2', 'walk_3'], 130),
  hop:     seq(['hop_0', 'hop_1', 'hop_2', 'hop_3', 'hop_4', 'hop_5'], 95),
  sleep:   seq(['sleep_0', 'sleep_1'], 900),
  angry:   seq(['angry_0', 'angry_1'], 85),
  sad:     seq(['sad_0', 'sad_1'], 480),
  stretch: [['stretch_0', 300], ['stretch_1', 400], ['stretch_2', 650], ['stretch_3', 650], ['stretch_2', 650], ['stretch_3', 650], ['stretch_1', 400], ['stretch_4', 300]]
};
// mode kontrol: tombol angka -> ekspresi
const EXPR = { 1: 'heart', 2: 'star', 3: 'kiss', 4: 'laugh', 5: 'bleh', 6: 'surprise', 7: 'dizzy', 8: 'derp', 9: 'angry', 0: 'sad' };
const funSeq = (k) => seq([`fun_${k}_0`, `fun_${k}_1`, `fun_${k}_0`, `fun_${k}_1`, `fun_${k}_0`, `fun_${k}_1`], k === 'dizzy' ? 330 : 290);

let state = 'idle';      // idle | walk | hop | sleep | fun | angry | sad | stretch | cexpr
let current = 'idle_0';
let timer = null, blinkTimer = null, behaviorTimer = null, hoverTimer = null;
let forcedSleep = false; // true saat Mode meeting aktif
let hovering = false;
let lastFun = '';
let controlMode = false, ctlMoving = false, exprTimer = null;

// ---------- gambar (selalu proporsional, tidak pernah melar) ----------
function fitCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
  const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}
let stableScale = 0;     // skala gambar dikunci per ukuran karakter, supaya getaran ukuran jendela 1-2px tidak terlihat sebagai 'napas' saat jalan
function layout(img) {   // "contain", menempel di bawah-tengah
  const fit = Math.min(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
  if (!stableScale || Math.abs(fit - stableScale) / stableScale > 0.04) stableScale = fit;   // ganti hanya jika ukuran benar-benar berubah (>4%)
  const s = stableScale;
  const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
  return { s, dx: (canvas.width - dw) / 2, dy: canvas.height - dh, dw, dh };
}
// ---------- aksesori (sprite terpisah yang menempel di kepala/leher dan mengikuti gerak tiap frame) ----------
let charId = '';
const acc = { id: '', items: null, frames: null, img: null };
function setAcc(a) {
  acc.id = (a && a.id) || ''; acc.items = a && a.data ? a.data.items : null; acc.frames = a && a.data ? a.data.frames : null; acc.img = null;
  if (acc.id && acc.items && acc.items[acc.id] && charId) {
    const img = new Image(); const mine = acc.id;
    img.onload = () => { if (acc.id === mine) { acc.img = img; draw(current); } };
    img.src = `../assets/characters/${encodeURIComponent(charId)}/acc/${encodeURIComponent(acc.id)}.png`;
  } else draw(current);
}
function drawAcc(L, name) {
  if (!acc.img || !acc.items || !acc.frames) return;
  const it = acc.items[acc.id], M = acc.frames[name] && acc.frames[name][it.anchor];
  if (!M) return;
  ctx.save();
  if (flip) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
  ctx.translate(L.dx, L.dy); ctx.scale(L.s, L.s);
  ctx.transform(M[0], M[1], M[2], M[3], M[4], M[5]);           // memindahkan titik jangkar sesuai gerak frame (geser, miring, regang)
  ctx.drawImage(acc.img, it.x, it.y, it.w, it.h);
  ctx.restore();
}
function draw(name) {
  const img = frames[name];
  if (!img || !img.naturalWidth) return;
  current = name;
  fitCanvas();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const L = layout(img);
  if (flip) { ctx.save(); ctx.translate(canvas.width, 0); ctx.scale(-1, 1); ctx.drawImage(img, L.dx, L.dy, L.dw, L.dh); ctx.restore(); }
  else ctx.drawImage(img, L.dx, L.dy, L.dw, L.dh);
  drawAcc(L, name);
}
// dir = arah yang dituju karakter. Gambar asli menghadap 'charFacing'; jika berbeda dari dir, gambar dicerminkan.
function setFace(dir) {
  const f = (charFacing === 'left' || charFacing === 'right') && (dir === 'left' || dir === 'right') && dir !== charFacing;
  if (f !== flip) { flip = f; draw(current); }
}
window.addEventListener('resize', () => draw(current));

// ---------- pemutar urutan frame ----------
function clearTimers() { clearTimeout(timer); timer = null; }
function playLoop(list) {
  clearTimers();
  let i = 0;
  const step = () => { const [n, ms] = list[i++ % list.length]; draw(n); timer = setTimeout(step, ms); };
  step();
}
function playOnce(list, done) {
  clearTimers();
  let i = 0;
  const step = () => {
    if (i >= list.length) { done && done(); return; }
    const [n, ms] = list[i++]; draw(n); timer = setTimeout(step, ms);
  };
  step();
}
function stopAmbient() { clearTimeout(blinkTimer); clearTimeout(behaviorTimer); clearTimeout(exprTimer); cancelHover(); }

// ---------- status ----------
function goIdle() {
  if (controlMode) {                                  // mode kontrol: tanpa tingkah acak; lanjut jalan jika tombol masih ditahan
    if (ctlMoving) { startWalk(); return; }
    state = 'idle'; playLoop(SEQ.idle); scheduleBlink(); return;
  }
  if (forcedSleep) { state = 'sleep'; playLoop(SEQ.sleep); return; }
  state = 'idle';
  playLoop(SEQ.idle);
  scheduleBlink(); scheduleBehavior();
  if (hovering) armHover();
}
function startHop() {
  if (state === 'walk' || state === 'angry' || state === 'sad' || state === 'stretch' || forcedSleep) return;
  state = 'hop'; stopAmbient();
  playOnce(SEQ.hop, goIdle);
}
function startSleep() {
  state = 'sleep'; stopAmbient();
  playLoop(SEQ.sleep);
  if (forcedSleep) return;               // mode meeting: tidur sampai dimatikan
  behaviorTimer = setTimeout(() => { if (state === 'sleep') startHop(); }, 12000 + Math.random() * 10000);
}
function startWalk() { state = 'walk'; stopAmbient(); playLoop(SEQ.walk); }
function stopWalk() { if (state === 'walk') goIdle(); }
function startMood(m) {
  stopAmbient();
  if (m === 'angry') { state = 'angry'; playLoop(SEQ.angry); }
  else if (m === 'sad') { state = 'sad'; playLoop(SEQ.sad); }
  else if (m === 'stretch') { state = 'stretch'; playLoop(SEQ.stretch); }
  else if (state === 'angry' || state === 'sad' || state === 'stretch') goIdle();
}
function scheduleBlink() {
  clearTimeout(blinkTimer);
  blinkTimer = setTimeout(() => {
    if (state !== 'idle') return;
    clearTimers(); draw('blink');
    timer = setTimeout(() => { if (state === 'idle') { playLoop(SEQ.idle); scheduleBlink(); } }, 140);
  }, 2500 + Math.random() * 3500);
}
function scheduleBehavior() {
  clearTimeout(behaviorTimer);
  behaviorTimer = setTimeout(() => { if (state === 'idle') (Math.random() < 0.65 ? startHop() : startSleep()); }, 12000 + Math.random() * 18000);
}

// ---------- hover 3 detik -> ekspresi lucu ----------
function cancelHover() { clearTimeout(hoverTimer); hoverTimer = null; }
function armHover() {
  cancelHover();
  hoverTimer = setTimeout(() => { hoverTimer = null; if (hovering && !controlMode && state === 'idle') playFun(); }, HOVER_MS);
}
function playFun() {
  const pool = FUN.filter((k) => k !== lastFun);
  lastFun = pool[Math.floor(Math.random() * pool.length)];
  state = 'fun'; stopAmbient();
  playOnce(funSeq(lastFun), goIdle);     // setelah selesai kembali idle (dan hover diulang jika kursor masih di sana)
}
// hanya hitung jika kursor di atas bagian karakter yang terlihat (bukan area transparan)
const probe = document.createElement('canvas'); probe.width = probe.height = 1;
const pctx = probe.getContext('2d', { willReadFrequently: true });
function overCharacter(e) {
  const img = frames[current];
  if (!img || !img.naturalWidth) return false;
  const r = canvas.getBoundingClientRect(), k = canvas.width / Math.max(1, r.width);
  const L = layout(img);
  const px = flip ? r.width - (e.clientX - r.left) : (e.clientX - r.left);      // cermin jika gambar dibalik
  const u = (px * k - L.dx) / L.s, v = ((e.clientY - r.top) * k - L.dy) / L.s;
  if (u < 0 || v < 0 || u >= img.naturalWidth || v >= img.naturalHeight) return false;
  pctx.clearRect(0, 0, 1, 1);
  pctx.drawImage(img, Math.floor(u), Math.floor(v), 1, 1, 0, 0, 1, 1);
  return pctx.getImageData(0, 0, 1, 1).data[3] > 20;
}
wrap.addEventListener('pointermove', (e) => {
  if (controlMode) return;
  const now = overCharacter(e);
  if (now && !hovering) { hovering = true; if (state === 'idle') armHover(); }
  else if (!now && hovering) { hovering = false; cancelHover(); }
});
wrap.addEventListener('pointerleave', () => { hovering = false; cancelHover(); });

// ---------- event dari main process ----------
window.petAPI.onWalk((info) => {
  if (info && info.walking && info.dir) setFace(info.dir);               // hadap ke arah jalan (T-Rex tidak lagi 'jalan mundur')
  ctlMoving = !!(info && info.walking);
  if (controlMode && state !== 'idle' && state !== 'walk') return;     // jangan potong ekspresi/lompat; lanjut jalan setelah selesai
  info && info.walking ? startWalk() : stopWalk();
});
window.petAPI.onHop(() => startHop());
window.petAPI.onMood((m) => startMood(m));
window.petAPI.onSize(() => draw(current));
// ---------- mode kontrol ----------
function playExpr(k) {
  const name = EXPR[k];
  if (!name) return;
  stopAmbient();
  if (name === 'angry' || name === 'sad') {            // berulang ~2,5 detik lalu kembali normal
    state = 'cexpr'; playLoop(SEQ[name]);
    exprTimer = setTimeout(() => { if (state === 'cexpr') goIdle(); }, 2500);
  } else { state = 'fun'; playOnce(funSeq(name), goIdle); }
}
window.petAPI.onControl((on) => {
  controlMode = !!on; ctlMoving = false; stopAmbient();
  if (on) { state = 'hop'; playOnce(SEQ.hop, goIdle); } else goIdle();     // lompat kecil = tanda masuk mode kontrol
});
window.petAPI.onExpr((k) => {
  if (!controlMode) return;
  if (k === 'hop') { stopAmbient(); state = 'hop'; playOnce(SEQ.hop, goIdle); }
  else playExpr(k);
});
window.petAPI.onSleep((on) => {
  forcedSleep = !!on;
  if (state === 'walk' || state === 'angry' || state === 'sad' || state === 'stretch') return;   // selesaikan dulu
  if (on) { stopAmbient(); startSleep(); } else { state = 'idle'; startHop(); }
});

// Hanya badan karakter yang menangkap mouse; area transparan menembus ke jendela di bawahnya (mis. tombol bubble)
let ignoring = true;
function setIgnore(v) { if (v !== ignoring) { ignoring = v; window.petAPI.setIgnore(v); } }
window.addEventListener('mousemove', (e) => {
  if (pressed) return;                              // sedang menekan/menyeret: jangan ganti
  setIgnore(!overCharacter(e));
});
document.addEventListener('mouseleave', () => { if (!pressed) setIgnore(true); });

// Klik vs seret ditangani main process (kursor dipantau); di sini cukup kirim tekan/lepas.
let pressed = false;
const release = () => { if (pressed) { pressed = false; window.petAPI.release(); } };
wrap.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  pressed = true; cancelHover();
  try { wrap.setPointerCapture(e.pointerId); } catch (_) { /* tidak masalah */ }
  window.petAPI.press();
});
wrap.addEventListener('pointerup', release);
wrap.addEventListener('pointercancel', release);
wrap.addEventListener('lostpointercapture', release);
window.addEventListener('pointerup', release);
window.addEventListener('blur', release);

document.addEventListener('contextmenu', (e) => { e.preventDefault(); window.petAPI.contextMenu(); });

// ---------- muat semua frame lalu mulai ----------
// Frame dimuat per karakter (assets/characters/<id>/frames). Saat ganti karakter, frame baru dimuat dulu lalu ditukar sekaligus.
function loadCharacter(id, then) {
  const next = {}; let n = 0;
  const done = () => {
    if (++n < FRAME_NAMES.length) return;
    Object.keys(frames).forEach((k) => delete frames[k]);
    Object.assign(frames, next);
    if (then) then();
  };
  FRAME_NAMES.forEach((name) => {
    const img = new Image();
    img.onload = done; img.onerror = done;
    img.src = `../assets/characters/${encodeURIComponent(id)}/frames/${name}.png`;
    next[name] = img;
  });
}
window.petAPI.getCharacter().then((c) => { charFacing = c.facing || 'front'; charId = c.id; loadCharacter(c.id, () => { setFace(c.face); setAcc(c.acc); goIdle(); }); });
window.petAPI.onCharacter((c) => { charFacing = c.facing || 'front'; charId = c.id; acc.img = null; loadCharacter(c.id, () => { stableScale = 0; flip = false; setFace(c.face); setAcc(c.acc); draw(current); }); });
window.petAPI.onAcc((a) => setAcc(a));
window.petAPI.onFace((dir) => setFace(dir));
