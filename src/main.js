const { app, BrowserWindow, Tray, Menu, ipcMain, screen, clipboard, Notification, nativeTheme, shell, powerMonitor, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const guard = require('./guard');
const updater = require('./updater');
const CHANGELOG = require('./changelog.json');
// Mode kompatibel: matikan akselerasi GPU (membantu laptop dengan dua GPU, mis. Intel + NVIDIA, yang kadang membuat jendela transparan blank setelah sleep)
const GPU_FLAG = path.join(app.getPath('userData'), 'no-gpu.flag');
if (fs.existsSync(GPU_FLAG)) app.disableHardwareAcceleration();
const BG_IDS = ['default', 'ungu', 'coklat', 'putih', 'hitam', 'langit', 'navy', 'army', 'baja', 'marun'];   // warna latar panel & bubble yang diizinkan
const CHARACTERS = require('./characters.json');   // daftar karakter yang bisa dipilih
const charDir = (id) => path.join(__dirname, '..', 'assets', 'characters', id);
const metaOf = (id) => { try { return JSON.parse(fs.readFileSync(path.join(charDir(id), 'meta.json'), 'utf8')); } catch (_) { return null; } };
let FRAME = metaOf(CHARACTERS[0].id);               // ukuran kanvas frame karakter aktif (dibuat oleh tools/gen_frames*.py)
const { Store } = require('./store');
const { prayerTimes } = require('./prayer');

// ===== Pengaturan yang bisa Anda ubah =====
const CITIES = require('./cities.json');
const schedule = require('./schedule');
const ACC_ITEMS = require('./accessories.json');                      // aksesori (dibuka lewat level); gambarnya dibuat tools/gen_frames_svg.py
let LOCATION = { ...CITIES[0] };                                      // kota untuk waktu sholat; diganti lewat Pengaturan > Kota
function applyCity(id) {
  const c = CITIES.find((x) => x.id === id) || CITIES[0];
  LOCATION = { ...c };
  prayerCache = null; maghribCache = null;
  log('kota sholat:', c.name, c.lat, c.lon);
}
const WALK_INTERVAL_MS = 5 * 60 * 1000;   // jalan-jalan ke tengah layar tiap 5 menit
const WALK_SPEED = 150;                   // px per detik
const FOCUS_MIN = 25, BREAK_MIN = 5, LONG_BREAK_MIN = 15, SESSIONS = 4;
const BUBBLE_MS = 6000;                   // lama bubble pengingat tampil
const EDGE_MARGIN = 40;                   // jarak karakter dari pinggir layar
const PANEL_W = 380, PANEL_H = 680;
const BUBBLE_W = 360, BUBBLE_H = 260;      // tinggi awal; tinggi sebenarnya disesuaikan isi bubble (lihat 'bubble:size')
const PRAYER_WINDOW_MS = 45 * 60000;      // pengingat sholat masih dikejar jika aplikasi baru dibuka sampai sekian menit setelah waktunya
const GREET_GAP_MS = 60 * 60000;            // dibuka manual: sapaan tidak diulang dalam rentang ini
const GREET_BOOT_GAP_MS = 5 * 60000;        // dibuka saat laptop baru menyala: cukup jeda singkat (mencegah dobel jika aplikasi restart)
const BOOT_UPTIME_MIN = 20;                 // laptop dianggap 'baru menyala' jika uptime Windows kurang dari ini
const BOOT_HOLD_MS = 40000;                 // setelah aplikasi menyala, pengingat sholat susulan ditahan dulu supaya sapaan tampil lebih dulu
const GREET_DELAY_MS = 8000;               // jeda setelah aplikasi menyala (menunggu desktop & karakter siap)
const bootAt = Date.now();
const HOLD_MS = 3000;                     // tekan-tahan karakter selama ini -> mode kontrol
const CTL_SPEED = 420;                    // px per detik saat dikontrol dengan keyboard

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null, panel = null, bubble = null, tray = null;
let petSize = 130;                         // lebar karakter (px); jendela mengikuti rasio frame
let store = null;
let clips = [];                            // riwayat clipboard: hanya di memori, hilang saat aplikasi ditutup
let lastClip = '';
let heldReminders = [];
let meetingOn = false;
const NOTE_COLORS = [
  { id: 'kuning', name: 'Kuning', hex: '#ffe680' }, { id: 'pink', name: 'Pink', hex: '#ffb8d1' },
  { id: 'biru', name: 'Biru', hex: '#a8d8ff' }, { id: 'hijau', name: 'Hijau', hex: '#b5f0c8' },
  { id: 'ungu', name: 'Ungu', hex: '#d6c2ff' }, { id: 'oranye', name: 'Oranye', hex: '#ffcfa0' }
];
const STICKY_W = 250, STICKY_H = 236;
const stickies = new Map();                // id catatan -> jendela catatan tempel
const PRAYER_NAMES = { subuh: 'Subuh', dzuhur: 'Dzuhur', ashar: 'Ashar', maghrib: 'Maghrib', isya: 'Isya' };
let homeX = 0;                             // posisi 'rumah' karakter di pinggir layar

// ===== Log (membantu mencari masalah) =====
let logFile = null;
function log(...a) {
  try {
    if (!logFile) { logFile = path.join(app.getPath('userData'), 'mpuy-log.txt'); try { if (fs.statSync(logFile).size > 200000) fs.writeFileSync(logFile, ''); } catch (_) {} }
    fs.appendFileSync(logFile, `[${new Date().toISOString()}] ${a.map((x) => (x && x.stack) || String(x)).join(' ')}\n`);
  } catch (_) { /* abaikan */ }
}
process.on('uncaughtException', (e) => log('uncaughtException', e));
process.on('unhandledRejection', (e) => log('unhandledRejection', e));
const safe = (name, fn) => (...args) => { try { return fn(...args); } catch (e) { log(name, e); } };

function resolveTheme() {
  const t = store ? store.data.settings.theme : 'dark';
  return t === 'auto' ? (nativeTheme.shouldUseDarkColors ? 'dark' : 'light') : (t === 'light' ? 'light' : 'dark');
}
function winW() { return Math.round(petSize * (FRAME.canvasW / FRAME.charW)); }
function winH() { return Math.round(petSize * (FRAME.canvasH / FRAME.charW)); }
// Mengunci ukuran jendela: mencegah jendela 'melebar' sedikit demi sedikit di layar Windows dengan skala 125%/150%
function lockSize(w, W, H) { if (alive(w)) { w.setMinimumSize(W, H); w.setMaximumSize(W, H); } }
function unlockSize(w) { if (alive(w)) { w.setMinimumSize(0, 0); w.setMaximumSize(0, 0); } }
// Pindah posisi SAMBIL menegaskan ukuran. setPosition saja di Windows dengan skala 125%/150% bisa mengubah ukuran jendela
// 1-2 px tiap langkah, dan karena gambar mengikuti ukuran jendela, karakter terlihat membesar-mengecil saat berjalan.
function moveWin(x, y) {
  if (!alive(win)) return;
  win.setBounds({ x: Math.round(x), y: Math.round(y), width: winW(), height: winH() });
  repositionBubble();                                   // bubble selalu menempel di atas kepala Mpuy (diseret, berjalan, dikontrol)
}
function resizePet(anchorBottom) {
  if (!alive(win)) return;
  const b = win.getBounds();
  unlockSize(win);
  win.setBounds({ x: b.x, y: anchorBottom ? b.y + b.height - winH() : b.y, width: winW(), height: winH() });
  lockSize(win, winW(), winH());
}
function healSize() {                       // jaring pengaman: ukuran harus tetap sesuai
  if (!alive(win)) return;
  const [w, h] = win.getSize();
  if (Math.abs(w - winW()) > 2 || Math.abs(h - winH()) > 2) { log('ukuran jendela melenceng', w, h, '-> seharusnya', winW(), winH()); resizePet(false); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fmtTime = (ts) => { const d = new Date(ts); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const alive = (w) => w && !w.isDestroyed();

// ===== Jendela =====
const uiPrefs = () => ({ preload: path.join(__dirname, 'preload-ui.js'), contextIsolation: true, nodeIntegration: false, sandbox: true });

function createWindow() {
  const area = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({
    width: winW(), height: winH(),
    x: area.x + area.width - winW() - EDGE_MARGIN,
    y: area.y + area.height - winH() + 6,
    frame: false, transparent: true, backgroundColor: '#00000000',
    resizable: false, movable: true, alwaysOnTop: true, skipTaskbar: true, hasShadow: false, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false }
  });
  homeX = area.x + area.width - winW() - EDGE_MARGIN;
  lockSize(win, winW(), winH());
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.setIgnoreMouseEvents(true, { forward: true });                 // area transparan menembus; renderer mengaktifkan klik saat kursor di badan karakter
  win.once('ready-to-show', () => { if (!userHidden) win.showInactive(); });          // karakter utama disembunyikan pengguna -> tetap tersembunyi saat aplikasi dibuka
  win.on('closed', () => { cancelWalk(); win = null; });
  watchRenderer(win, 'karakter');
}
// Jika proses render sebuah jendela berhenti (crash/kehabisan memori/GPU reset), jendela transparan jadi kosong dan tak terlihat. Muat ulang otomatis.
function watchRenderer(w, name) {
  const wc = w.webContents;
  wc.on('render-process-gone', (_e, d) => { log(`penjaga: renderer ${name} berhenti (${d.reason}, kode ${d.exitCode}), dimuat ulang`); setTimeout(() => { if (alive(w)) w.webContents.reload(); }, 700); });
  wc.on('unresponsive', () => log(`penjaga: renderer ${name} tidak merespons`));
  wc.on('responsive', () => log(`penjaga: renderer ${name} pulih`));
}
function createPanel() {
  panel = new BrowserWindow({
    width: PANEL_W, height: PANEL_H, frame: false, transparent: true, backgroundColor: '#00000000',
    resizable: false, alwaysOnTop: true, skipTaskbar: true, hasShadow: false, show: false,
    webPreferences: uiPrefs()
  });
  lockSize(panel, PANEL_W, PANEL_H);
  panel.setAlwaysOnTop(true, 'screen-saver', 1);          // selalu di atas jendela karakter
  panel.loadFile(path.join(__dirname, 'panel.html'));
  watchRenderer(panel, 'panel');
  panel.on('blur', () => {
    if (Date.now() - panelShownAt < 500) { setTimeout(() => { if (alive(panel) && panel.isVisible()) panel.focus(); }, 30); return; }   // abaikan blur sesaat setelah dibuka
    hidePanel();
  });
}
function createBubble() {
  bubble = new BrowserWindow({
    width: BUBBLE_W, height: BUBBLE_H, frame: false, transparent: true, backgroundColor: '#00000000',
    resizable: false, alwaysOnTop: true, skipTaskbar: true, hasShadow: false, show: false, focusable: false,
    webPreferences: uiPrefs()
  });
  lockSize(bubble, BUBBLE_W, BUBBLE_H);
  bubble.setAlwaysOnTop(true, 'screen-saver', 1);
  bubble.loadFile(path.join(__dirname, 'bubble.html'));
  watchRenderer(bubble, 'bubble');
}

let lastPanelHide = 0, panelShownAt = 0;
function hidePanel() {
  if (alive(panel) && panel.isVisible()) { panel.hide(); lastPanelHide = Date.now(); setTimeout(pump, 400); }   // pengingat yang tertahan selama panel terbuka jalan sekarang
}
function panelVisible() { return alive(panel) && panel.isVisible(); }
function togglePanel(openView) {
  if (!alive(win) || !alive(panel)) { log('togglePanel: jendela belum siap'); return; }
  if (panelVisible()) {
    if (openView) panel.webContents.send('panel:open', { tailX: Math.round(panel.getBounds().width / 2), view: openView });   // sudah terbuka: cukup pindah ke tampilan yang diminta
    else hidePanel();
    return;
  }
  if (Date.now() - lastPanelHide < 300 && !openView) return;   // klik pada karakter yang baru saja menutup panel (blur)
  const b = win.getBounds();
  const wa = screen.getDisplayMatching(b).workArea;
  const petCx = b.x + b.width / 2;
  let x = Math.round(petCx - PANEL_W / 2);
  x = Math.max(wa.x, Math.min(wa.x + wa.width - PANEL_W, x));
  let y = b.y + Math.round(b.height * 0.24) - PANEL_H;
  y = Math.max(wa.y, y);
  panel.setBounds({ x, y, width: PANEL_W, height: PANEL_H });
  panel.webContents.send('panel:open', { tailX: Math.round(petCx - x), view: openView });
  panel.webContents.send('state', buildState());
  panelShownAt = Date.now();
  panel.show();
  panel.moveTop();
  panel.focus();
}

function showPet() { userHidden = false; allHidden = false; if (store) { store.data.settings.mainHidden = false; store.save(); } if (!win) createWindow(); else { win.setAlwaysOnTop(true, 'screen-saver'); win.showInactive(); guardTick(); } }
function hidePet() { userHidden = true; if (store) { store.data.settings.mainHidden = true; store.save(); } exitControl(); cancelWalk(); hidePanel(); closeBubble(null); if (alive(win)) win.hide(); }

// ===== Jalan (promise) =====
let walkJob = null;
let userMoves = 0;   // bertambah setiap pengguna menyeret karakter
function cancelWalk() {
  if (!walkJob) return;
  clearInterval(walkJob.timer);
  const { resolve } = walkJob;
  walkJob = null;
  if (alive(win)) win.webContents.send('pet:walk', { walking: false });
  resolve(false);
}
// Arah hadap karakter: saat diam di pinggir layar, menghadap ke arah tengah layar
function faceDir() {
  if (!alive(win)) return 'left';
  const b = win.getBounds(), wa = screen.getDisplayMatching(b).workArea;
  return (b.x + b.width / 2) < (wa.x + wa.width / 2) ? 'right' : 'left';
}
function faceCenter() { if (alive(win)) win.webContents.send('pet:face', faceDir()); }
function walkTo(targetX) {
  return new Promise((resolve) => {
    if (!alive(win)) return resolve(false);
    cancelWalk();
    const b = win.getBounds();
    const dist = targetX - b.x;
    if (Math.abs(dist) < 2) return resolve(true);
    const t0 = Date.now(), dir = dist < 0 ? 'left' : 'right';
    win.webContents.send('pet:walk', { walking: true, dir });
    const timer = setInterval(() => {
      if (!alive(win)) { cancelWalk(); return; }
      const travelled = ((Date.now() - t0) / 1000) * WALK_SPEED;
      const arrived = travelled >= Math.abs(dist);
      const x = arrived ? targetX : Math.round(b.x + Math.sign(dist) * travelled);
      moveWin(x, b.y);
      if (arrived) {
        clearInterval(timer); walkJob = null;
        win.webContents.send('pet:walk', { walking: false });
        if (targetX === homeX && !controlMode) faceCenter();            // sampai di rumah: berbalik menghadap tengah layar
        resolve(true);
      }
    }, 16);
    walkJob = { timer, resolve };
  });
}
function centerX() {
  const b = win.getBounds();
  const wa = screen.getDisplayMatching(b).workArea;
  return Math.round(wa.x + wa.width / 2 - b.width / 2);
}

// ===== Penjaga keberadaan karakter (v1.7) =====
// Penyebab karakter "hilang" yang ditangani: (1) monitor dicabut / resolusi / skala DPI berubah (mis. setelah sleep) sehingga jendela tertinggal
// di luar layar, (2) jendela tertimpa jendela topmost lain, (3) proses render berhenti, (4) jendela tersembunyi/diminimalkan oleh sistem.
// Setiap tindakan dicatat di log (tray > Buka folder log) agar penyebabnya bisa dilacak.
let userHidden = false, lastTopAssert = 0;
const workAreas = () => screen.getAllDisplays().map((d) => d.workArea);
function homeRect() {
  const wa = guard.pickWorkArea(alive(win) ? win.getBounds() : null, screen.getAllDisplays(), screen.getPrimaryDisplay());
  return guard.homeFor(wa, winW(), winH(), EDGE_MARGIN);
}
// minVisible: pindahkan ke 'rumah' jika bagian yang terlihat lebih kecil dari ini (0.25 = hampir hilang, 0.9 = sedikit terpotong)
function rehome(why, minVisible) {
  if (!alive(win) || controlMode) return;
  const before = win.getBounds();
  resizePet(false);                                                    // koreksi ukuran akibat skala DPI berbeda antar monitor
  const h = homeRect();
  homeX = h.x;
  const frac = guard.visibleFraction(win.getBounds(), workAreas());
  if (frac < minVisible || (!drag && !busy && !activeReminder)) {
    cancelWalk(); moveWin(h.x, h.y); faceCenter();
    log(`penjaga: ${why} -> karakter dipulangkan ke (${h.x},${h.y}); sebelumnya (${before.x},${before.y}) ${before.width}x${before.height}, terlihat ${Math.round(frac * 100)}%`);
  } else log(`penjaga: ${why} -> ukuran dikoreksi, posisi dibiarkan (sedang sibuk)`);
}
function assertTop() {                                                  // tegaskan lagi urutan paling atas (jendela topmost lain bisa menimpa; explorer.exe restart mereset)
  assertCompanionsTop();                                                // teman dijaga walau karakter utama disembunyikan
  if (!alive(win) || controlMode || userHidden || !win.isVisible()) return;
  win.setAlwaysOnTop(true, 'screen-saver');
  win.moveTop();                                                        // karakter utama selalu di atas teman
  if (alive(bubble) && bubble.isVisible()) bubble.moveTop();
  if (panelVisible()) panel.moveTop();
}
function assertCompanionsTop() { for (const c of companions) if (alive(c.win) && c.win.isVisible()) { c.win.setAlwaysOnTop(true, 'screen-saver'); c.win.moveTop(); } }
function guardTick() {
  if (userHidden) return;
  if (!win) { log('penjaga: jendela karakter hilang, dibuat ulang'); createWindow(); return; }
  if (!alive(win)) return;
  if (win.isMinimized()) { log('penjaga: karakter diminimalkan sistem, dipulihkan'); win.restore(); }
  if (!win.isVisible() && !controlMode) { log('penjaga: karakter tidak terlihat, ditampilkan lagi'); win.showInactive(); }
  if (!controlMode && !drag && guard.visibleFraction(win.getBounds(), workAreas()) < 0.25) rehome('karakter di luar layar', 0.25);
  if (Date.now() - lastTopAssert > 15000 && !drag) { lastTopAssert = Date.now(); assertTop(); }
}
let displayTimer = null;
function onDisplaysChanged(why, minVisible) {
  clearTimeout(displayTimer);
  displayTimer = setTimeout(safe('display', () => { rehome(why, minVisible); applyCompanions(); assertTop(); }), 1500);   // tunggu Windows selesai menata monitor
}
function reloadRenderers(why) {
  log('penjaga: muat ulang tampilan karena', why);
  for (const w of [win, panel, bubble]) if (alive(w)) { try { w.webContents.reload(); } catch (e) { log('reload gagal', e); } }
}
// Panggil karakter secara manual (tray / pintasan): selalu muncul di pojok layar utama
function summonPet() {
  userHidden = false; allHidden = false;
  if (!win) createWindow();
  if (!alive(win)) return;
  exitControl(); cancelWalk(); closeBubble(null);
  win.setAlwaysOnTop(true, 'screen-saver'); win.showInactive();
  const wa = screen.getPrimaryDisplay().workArea, h = guard.homeFor(wa, winW(), winH(), EDGE_MARGIN);
  resizePet(false); homeX = h.x; moveWin(h.x, h.y); faceCenter(); assertTop();
  win.webContents.send('pet:hop');
  log('karakter dipanggil manual ke layar utama');
}

// ===== Catatan tempel (jendela di desktop) =====
const colorOf = (n) => NOTE_COLORS.find((c) => c.id === n.color) || NOTE_COLORS[0];
function pushSticky(id) {
  const w = stickies.get(id), n = store.data.notes.find((x) => x.id === id);
  if (alive(w) && n) w.webContents.send('sticky:data', { id, text: n.text, hex: colorOf(n).hex, color: colorOf(n).id });
}
function openSticky(n) {
  if (stickies.has(n.id)) { const w = stickies.get(n.id); if (alive(w)) { w.showInactive(); return; } }
  const wa = screen.getPrimaryDisplay().workArea, i = stickies.size % 6;
  if (typeof n.x !== 'number' || typeof n.y !== 'number') { n.x = wa.x + wa.width - STICKY_W - 24 - i * 28; n.y = wa.y + 70 + i * 28; }
  n.x = Math.max(wa.x - 20, Math.min(wa.x + wa.width - 80, n.x));      // jaga tetap terlihat di layar
  n.y = Math.max(wa.y, Math.min(wa.y + wa.height - 60, n.y));
  const w = new BrowserWindow({
    width: STICKY_W, height: STICKY_H, x: n.x, y: n.y, frame: false, transparent: true, backgroundColor: '#00000000',
    resizable: false, skipTaskbar: true, hasShadow: false, show: false, webPreferences: uiPrefs()
  });
  lockSize(w, STICKY_W, STICKY_H);
  if (store.data.settings.stickyOnTop) w.setAlwaysOnTop(true, 'floating');
  w.loadFile(path.join(__dirname, 'sticky.html'), { query: { id: n.id } });
  w.webContents.once('did-finish-load', () => { pushSticky(n.id); w.showInactive(); });
  let t = null;
  w.on('move', () => {
    clearTimeout(t);
    t = setTimeout(() => { const b = w.getBounds(), note = store.data.notes.find((x) => x.id === n.id); if (note) { note.x = b.x; note.y = b.y; store.save(); } }, 400);
  });
  w.on('closed', () => stickies.delete(n.id));
  stickies.set(n.id, w);
}
function closeSticky(id) {
  const w = stickies.get(id); stickies.delete(id);
  if (alive(w)) w.destroy();
}
function applyStickyTop() {
  for (const w of stickies.values()) if (alive(w)) w.setAlwaysOnTop(!!store.data.settings.stickyOnTop, 'floating');
}

// ===== Bubble pengingat =====
let bubbleResolve = null, bubbleTimer = null, lastBubble = null;
function bubblePayload(r, tailX, update) {
  const actions = r.actions || (r.action ? [r.action] : []);
  return { who: petName(), avatar: `../assets/characters/${curChar()}/avatar.png`, title: nm(r.title), text: nm(r.text), actions: actions.map((a) => ({ ...a, label: nm(a.label) })), theme: resolveTheme(), bg: store.data.settings.bg || 'default', tailX, persist: !!r.persist, update: !!update };
}
function showBubble(r) {
  return new Promise((resolve) => {
    if (!alive(bubble) || !alive(win)) return resolve(null);
    closeBubble(null);
    bubbleResolve = resolve;
    const b = win.getBounds();
    const wa = screen.getDisplayMatching(b).workArea;
    let x = Math.round(b.x + b.width / 2 - BUBBLE_W / 2);
    x = Math.max(wa.x, Math.min(wa.x + wa.width - BUBBLE_W, x));
    const y = Math.max(wa.y, b.y + Math.round(b.height * 0.24) - BUBBLE_H);
    unlockSize(bubble);
    bubble.setBounds({ x, y, width: BUBBLE_W, height: BUBBLE_H });
    lockSize(bubble, BUBBLE_W, BUBBLE_H);
    const tailX = Math.round(b.x + b.width / 2 - x);
    lastBubble = { r, tailX };
    bubble.webContents.send('bubble:show', bubblePayload(r, tailX, false));
    bubble.showInactive();
    const wait = r.persist ? 0 : (r.wait || BUBBLE_MS);       // bubble 'persist' tidak hilang sendiri: menunggu jawaban
    if (wait) bubbleTimer = setTimeout(() => closeBubble(null), wait);
  });
}
// Pindahkan bubble yang sedang tampil mengikuti posisi Mpuy (ukuran bubble tetap; hanya posisi & ekor yang diperbarui)
function repositionBubble() {
  if (!alive(bubble) || !alive(win) || !bubble.isVisible()) return;
  const b = win.getBounds(), wa = screen.getDisplayMatching(b).workArea, bb = bubble.getBounds();
  let x = Math.round(b.x + b.width / 2 - BUBBLE_W / 2);
  x = Math.max(wa.x, Math.min(wa.x + wa.width - BUBBLE_W, x));
  const y = Math.max(wa.y, b.y + Math.round(b.height * 0.24) - bb.height);
  if (x !== bb.x || y !== bb.y) bubble.setPosition(x, y);
  const tailX = Math.round(b.x + b.width / 2 - x);
  if (lastBubble && Math.abs(tailX - lastBubble.tailX) >= 2) { lastBubble.tailX = tailX; bubble.webContents.send('bubble:show', { move: true, tailX }); }
}
// Ganti teks bubble yang sedang tampil (tanpa menutupnya), mis. saat Mpuy mulai tidak sabar
function updateBubble(upd) {
  if (!alive(bubble) || !bubbleResolve || !lastBubble) return;
  lastBubble.r = { ...lastBubble.r, ...upd };
  bubble.webContents.send('bubble:show', bubblePayload(lastBubble.r, lastBubble.tailX, true));
}
function closeBubble(action) {
  clearTimeout(bubbleTimer); bubbleTimer = null;
  if (alive(bubble) && bubble.isVisible()) bubble.hide();
  const r = bubbleResolve; bubbleResolve = null;
  if (r) r(action);
}
// Tinggi jendela bubble mengikuti isi (judul/teks yang panjang tidak lagi terpotong). Sisi bawah tetap di tempat.
function fitBubble(h) {
  if (!alive(bubble)) return;
  h = Math.max(100, Math.min(420, Math.round(Number(h) || 0)));
  const b = bubble.getBounds();
  if (!h || h === b.height) return;
  unlockSize(bubble);
  bubble.setBounds({ x: b.x, y: b.y + b.height - h, width: BUBBLE_W, height: h });
  lockSize(bubble, BUBBLE_W, h);
}

// ===== Alur pengingat: jalan ke tengah -> bubble -> jalan kembali =====
let busy = false;
const queue = [];
let activeReminder = null;
function remind(r) {
  if (meetingOn) { if (!heldReminders.some((h) => h.key === r.key)) heldReminders.push(r); return; }
  if ((activeReminder && activeReminder.key === r.key) || queue.some((q) => q.key === r.key)) return;   // jangan menumpuk pengingat yang sama
  if (r.priority) queue.unshift(r); else queue.push(r);        // pengingat penting (sholat) didahulukan
  pump();
}
async function pump() {
  if (busy || controlMode || !queue.length || panelVisible()) return;       // panel sedang terbuka (mis. menulis catatan): tahan dulu, jangan menutupnya
  busy = true;
  const r = queue.shift();
  try { await runReminder(r); } catch (e) { console.error(e); }
  busy = false;
  pump();
}
async function runReminder(r) {
  if (!alive(win) || !win.isVisible()) {              // karakter disembunyikan: pakai notifikasi Windows
    if (Notification.isSupported()) new Notification({ title: nm(r.title), body: nm(r.text) }).show();
    return;
  }
  hidePanel();
  activeReminder = r;
  try {
    await walkTo(centerX());
    if (!alive(win)) return;
    if (!meetingOn) {
      win.webContents.send('pet:hop');
      if (typeof r.onStart === 'function') r.onStart();
      const action = r.persist ? await askUntilAnswered(r) : await showBubble(r);
      let follow = null;
      if (action) follow = onBubbleAction(action);
      else if (r.onTimeout) follow = r.onTimeout();
      store.save(); broadcast();
      if (follow && alive(win) && win.isVisible() && !meetingOn) {       // reaksi Mpuy: meregang (diterima) atau marah (ditolak)
        if (follow.mood) petMood(follow.mood);
        await showBubble({ title: follow.title, text: follow.text, actions: [], wait: follow.ms || BUBBLE_MS });
        if (follow.mood) petMood(null);
        if (follow.hop && alive(win)) win.webContents.send('pet:hop');
      }
    }
  } finally {
    activeReminder = null;
    petMood(null);
    // Apa pun yang terjadi, segera kembali ke pinggir (tidak menetap di tengah)
    if (alive(win) && !controlMode) await walkTo(homeX);
  }
}
// Pengingat dengan pilihan: Mpuy tetap di tengah sampai dijawab. Makin lama dicuekin, makin marah.
// Jika benar-benar tidak ada respons (mis. kamu pergi), Mpuy menyerah dengan sedih lalu pulang.
async function askUntilAnswered(r) {
  const p = showBubble({ ...r, persist: true });
  const timers = (r.impatience || []).map((s) => setTimeout(() => {
    if (!bubbleResolve) return;
    if (s.mood) petMood(s.mood);
    updateBubble({ title: s.title, text: s.text });
  }, s.after));
  if (r.giveUpMs) timers.push(setTimeout(() => closeBubble(null), r.giveUpMs));
  const action = await p;
  timers.forEach(clearTimeout);
  return action;
}
function petMood(m) { if (alive(win)) win.webContents.send('pet:mood', m); }
// Jalan-jalan berkala (tanpa bubble): ke tengah, lompat, lalu langsung kembali
async function stroll() {
  if (busy || controlMode || meetingOn || panelVisible() || !alive(win) || !win.isVisible()) return;
  busy = true;
  try {
    await walkTo(centerX());
    if (alive(win)) win.webContents.send('pet:hop');
    await sleep(1500);
  } catch (e) { console.error(e); }
  finally { if (alive(win) && !controlMode) await walkTo(homeX); busy = false; }
  pump();
}
function onBubbleAction(id) {
  const D = store.data;
  if (id === 'cheer-ok') return { hop: true, ms: 3000, title: pick(['Sama-sama! 🥰', 'Yeay! 🎉', 'Nah gitu dong! ✨', 'Kamu keren! 😎']), text: pick(['Kapan pun butuh semangat, klik Mpuy lagi ya.', 'Mpuy selalu di sini buat kamu.', 'Lanjut lagi, pelan-pelan tapi pasti!']) };
  if (id === 'event-ok') return null;
  if (id.startsWith('event-snooze:')) {
    const ev = (store.data.events || []).find((e) => e.id === id.split(':')[1]);
    if (ev) setTimeout(() => remind(eventReminder(ev, schedule.nextOccurrence(ev, Date.now() - 30 * 60000) || Date.now())), 5 * 60000);
    return { ms: 2500, title: 'Siap, 5 menit lagi', text: `${petName()} ingatkan ya.` };
  }
  if (id === 'update-install') { setTimeout(installUpdate, 600); return { ms: 1800, title: 'Memasang pembaruan…', text: `${petName()} akan mulai ulang sebentar ya.` }; }
  if (id === 'update-later') return { ms: 3200, title: 'Oke, nanti saja', text: 'Pembaruan otomatis terpasang saat aplikasi ditutup berikutnya.' };
  if (id === 'whatsnew-ok') return { hop: true, ms: 2500, title: 'Selamat mencoba! 🎉', text: 'Fitur barunya siap dipakai.' };
  if (id === 'greet-ok') return { hop: true, ms: 2800, title: `Ayo kita mulai${nameSfx()}!`, text: 'Mpuy temenin kerja hari ini 🌟' };
  if (id === 'levelup-ok') return { hop: true, ms: 2200, title: 'Terus semangat! 💪', text: `${petName()} bangga sama kamu.` };
  if (id.startsWith('prayer-ok:')) { const pid = id.split(':')[1], d = xpDay(); if (!d.prayers[pid]) { d.prayers[pid] = true; addXp(10, 'sholat ' + pid); } }
  if (id.startsWith('prayer-ok:')) return { hop: true, ms: 4000, title: `Semoga berkah${nameSfx()} 🤲`, text: 'Selamat sholat! Mpuy tunggu di pinggir ya.' };
  if (id.startsWith('prayer-later:')) {
    schedulePrayerSnooze(id.split(':')[1], 10);
    return { ms: 3500, title: 'Siap, Mpuy ingatkan lagi', text: 'Sepuluh menit lagi Mpuy datang ya. Jangan sampai terlewat…' };
  }
  if (id === 'drink') addWater(1);
  if (id === 'focusStart' && !D.focus.running) toggleFocus();
  if (id === 'stretch-yes') {
    stretchAnger = 0; lastStretchRemind = Date.now(); xpCapped('stretch', 8, 5, 'regangan');
    return { mood: 'stretch', hop: true, ms: 9000, title: `Yeay${nameSfx()}!`, text: 'Angkat kedua tangan ke atas, tarik napas dalam… Ikuti gerakan Mpuy ya!' };
  }
  if (id === 'stretch-no') {
    stretchAnger++; snoozeStretch(5);
    const lvl = Math.min(stretchAnger, 3) - 1;
    const sad = Math.random() < [0.5, 0.35, 0.2][lvl];             // ditolak: marah atau sedih (makin sering ditolak, makin sering marah)
    const angry = [
      [`Hmph!${nameSfx() ? ' Mpuy kesel' + nameSfx() : ''}`, 'Padahal ini demi punggungmu. Mpuy ingetin lagi 5 menit lagi ya!'],
      ['Ih, nolak lagi?!', 'Mpuy beneran marah nih. Berdiri sebentar aja, 1 menit doang!'],
      ['GRRR!!', `Mpuy ngambek berat${nameSfx()}. Cepetan berdiri sekarang juga!`]
    ];
    const sadLines = [
      ['Yah… ditolak :(', 'Mpuy sedih nih. Padahal ini demi punggungmu. Mpuy ingetin lagi 5 menit lagi ya.'],
      [`Hiks, nolak lagi…`, 'Mpuy udah capek ngingetin, tapi tetap sayang kamu. Berdiri sebentar aja ya?'],
      [`Huhu… Mpuy sedih banget${nameSfx()}`, 'Kamu nolak terus. Nanti punggungmu yang kasihan lho…']
    ];
    const [title, text] = (sad ? sadLines : angry)[lvl];
    return { mood: sad ? 'sad' : 'angry', ms: 4200, title, text };
  }
  return null;
}

// ===== Data: fokus, air, maghrib =====
function resetWaterIfNewDay() {
  const w = store.data.water, k = dayKey();
  if (w.date !== k) { w.date = k; w.count = 0; }
}
let lastWaterRemind = Date.now();
function inWaterHours(h) {
  const { waterFromHour: a, waterToHour: b } = store.data.settings;
  if (a === b) return true;
  return a < b ? (h >= a && h < b) : (h >= a || h < b);
}
function addWater(n) {
  resetWaterIfNewDay();
  const w = store.data.water;
  w.count = Math.max(0, Math.min(w.goal * 2, w.count + n));
  if (n > 0) { lastWaterRemind = Date.now(); xpCapped('water', 3, w.goal, 'minum'); }
}
function focusRemaining() {
  const f = store.data.focus;
  return f.running ? Math.max(0, Math.ceil((f.endsAt - Date.now()) / 1000)) : f.remaining;
}
function startPhase(mode, session, run) {
  const f = store.data.focus;
  const mins = mode === 'focus' ? FOCUS_MIN : (session >= SESSIONS ? LONG_BREAK_MIN : BREAK_MIN);
  f.mode = mode; f.session = session; f.total = mins * 60; f.remaining = f.total;
  f.running = run; f.endsAt = run ? Date.now() + f.total * 1000 : 0;
}
// Pindah fase; mengembalikan teks pengingatnya
function advancePhase() {
  const f = store.data.focus;
  if (f.mode === 'focus') {
    const s = f.session;
    startPhase('break', s, true);
    const mins = f.total / 60;
    return { key: 'focus-end', title: `Sesi fokus ${s} selesai${nameSfx()}!`, text: `Istirahat ${mins} menit dulu ya, regangkan badan.` };
  }
  const next = f.session >= SESSIONS ? 1 : f.session + 1;
  startPhase('focus', next, false);
  return { key: 'break-end', title: `Istirahat selesai${nameSfx()}`, text: `Siap lanjut sesi ${next}?`, action: { id: 'focusStart', label: 'Mulai fokus' } };
}
function toggleFocus() {
  const f = store.data.focus;
  if (f.running) { f.remaining = focusRemaining(); f.running = false; f.endsAt = 0; }
  else { f.running = true; f.endsAt = Date.now() + f.remaining * 1000; }
}
let maghribCache = null;
let prayerCache = null;
function todayPrayers() {
  const now = new Date(), key = dayKey(now);
  if (!prayerCache || prayerCache.key !== key) {
    const t = prayerTimes(now, LOCATION.lat, LOCATION.lon);
    prayerCache = { key, times: Object.fromEntries(Object.entries(t).map(([k, d]) => [k, d.getTime()])) };
  }
  return prayerCache;
}
function maghribState() {
  const c = todayPrayers();
  let ts = c.times.maghrib, tomorrow = false;
  if (Date.now() >= ts) { ts = prayerTimes(new Date(Date.now() + 86400000), LOCATION.lat, LOCATION.lon).maghrib.getTime(); tomorrow = true; }
  return { ts, time: fmtTime(ts), tomorrow, today: c.times.maghrib, key: c.key };
}

function nextPrayerState() {
  const c = todayPrayers(), now = Date.now();
  for (const id of Object.keys(PRAYER_NAMES)) if (c.times[id] > now) return { id, name: PRAYER_NAMES[id], ts: c.times[id], time: fmtTime(c.times[id]), tomorrow: false };
  const t = prayerTimes(new Date(now + 86400000), LOCATION.lat, LOCATION.lon).subuh.getTime();
  return { id: 'subuh', name: PRAYER_NAMES.subuh, ts: t, time: fmtTime(t), tomorrow: true };
}

function buildState() {
  resetWaterIfNewDay();
  const D = store.data, f = D.focus, m = maghribState(), pc = todayPrayers();
  return {
    now: Date.now(),
    focus: { mode: f.mode, session: f.session, sessions: SESSIONS, running: f.running, total: f.total, remaining: focusRemaining() },
    tasks: D.tasks, notes: D.notes.map((n) => ({ ...n, color: colorOf(n).id })), noteColors: NOTE_COLORS, water: D.water,
    maghrib: { time: m.time, ts: m.ts, tomorrow: m.tomorrow, place: LOCATION.name },
    nextPrayer: nextPrayerState(),
    prayers: Object.keys(PRAYER_NAMES).map((id) => ({ id, name: PRAYER_NAMES[id], time: fmtTime(pc.times[id]), ts: pc.times[id], enabled: !!D.settings.prayers[id] })),
    clips, meeting: meetingOn, settings: D.settings, theme: resolveTheme(), packaged: app.isPackaged,
    petName: petName(), character: curChar(), version: app.getVersion(), update: updater.getState(), xp: xpState(),
    events: (D.events || []).map((e) => ({ ...e, next: schedule.nextOccurrence(e, Date.now() - 60000) })).sort((a, b) => (a.next ?? Infinity) - (b.next ?? Infinity)), nextEvent: nextEventState(), expenses: (D.expenses || []).slice(-6000),
    companions: (D.settings.companions || []).slice(0, COMP_MAX), compMax: COMP_MAX, mainVisible: !!(alive(win) && win.isVisible()),
    accSupported: !!accData(curChar()), accEquipped: accEquipped(curChar()),
    accessories: ACC_ITEMS.map((i) => ({ id: i.id, name: i.name, level: i.level, unlocked: accUnlocked(i) })),
    cities: CITIES.map((c) => ({ id: c.id, name: c.name })),
    characters: CHARACTERS.map((c) => ({ id: c.id, label: c.label, defaultName: c.defaultName, name: petNameOf(c.id), avatar: `../assets/characters/${c.id}/avatar.png` }))
  };
}
function broadcast() { if (panelVisible()) panel.webContents.send('state', buildState()); }

// ===== Clipboard =====
function pollClipboard() {
  let t = '';
  try { t = clipboard.readText(); } catch (_) { return; }
  if (!t || t === lastClip) return;
  lastClip = t;
  clips = clips.filter((c) => c.text !== t);
  clips.unshift({ id: uid(), text: t.slice(0, 2000), ts: Date.now() });
  clips = clips.slice(0, 30);
}

// ===== Mode meeting =====
function setMeeting(on) {
  meetingOn = !!on;
  if (meetingOn) exitControl();
  if (alive(win)) win.webContents.send('pet:sleep', meetingOn);
  if (meetingOn) {
    closeBubble(null);
  } else if (heldReminders.length) {
    const list = heldReminders; heldReminders = [];
    remind({ key: 'held', title: `${list.length} pengingat tertahan${nameSfx()}`, text: list.map((h) => h.title).join(' • ') });
  }
}

// ===== Tick 1 detik =====
let guardCount = 0;
const tickSafe = () => { try { tick(); } catch (e) { log('tick', e); } };
function tick() {
  const D = store.data, s = D.settings;
  // Jaring pengaman: jika entah kenapa berhenti di luar 'rumah', kembalikan ke pinggir
  if (!busy && !controlMode && !walkJob && !drag && alive(win) && win.isVisible() && Math.abs(win.getBounds().x - homeX) > 3) walkTo(homeX);
  resetWaterIfNewDay();
  pollClipboard();

  if (D.focus.running && Date.now() >= D.focus.endsAt) {
    const wasFocus = D.focus.mode === 'focus';
    const r = advancePhase();
    if (wasFocus) addXp(20, 'sesi fokus selesai');
    store.save();
    if (s.remindFocus) remind(r);
  }
  if (s.remindWater && D.water.count < D.water.goal && inWaterHours(new Date().getHours())
      && Date.now() - lastWaterRemind >= s.waterIntervalMin * 60000) {
    lastWaterRemind = Date.now();
    remind(waterReminder());
  }
  if (s.remindStretch && inWaterHours(new Date().getHours()) && Date.now() - lastStretchRemind >= s.stretchIntervalMin * 60000) {
    lastStretchRemind = Date.now();
    remind(stretchReminder());
  }
  healSize();
  checkEvents();
  if (++guardCount % 5 === 0) guardTick();                              // penjaga keberadaan karakter, tiap 5 detik
  const pc = todayPrayers();
  for (const id of Object.keys(PRAYER_NAMES)) {
    if (Date.now() - bootAt < BOOT_HOLD_MS) break;                  // beri ruang untuk sapaan saat menyala
    const since = Date.now() - pc.times[id];
    if (s.prayers[id] && since >= 0 && since < PRAYER_WINDOW_MS && D.lastPrayerRemind[id] !== pc.key) {
      D.lastPrayerRemind[id] = pc.key; store.save();
      log('pengingat sholat', id, fmtTime(pc.times[id]));
      remind(prayerReminder(id, pc.times[id]));
    }
  }
  broadcast();
}
const charDef = (id) => CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
const curChar = () => charDef(store && store.data.settings.character).id;
const petNameOf = (id) => String((store && store.data.settings.petNames && store.data.settings.petNames[id]) || '').trim() || charDef(id).defaultName;
const petName = () => petNameOf(curChar());
const nm = (t) => String(t == null ? '' : t).replace(/Mpuy/g, petName());   // semua teks bawaan menyebut 'Mpuy'; ganti ke nama pilihan
const nameSfx = () => { const n = String((store.data.settings.userName || '')).trim(); return n ? `, ${n}` : ''; };
let lastStretchRemind = Date.now(), stretchAnger = 0;
function snoozeStretch(min) {
  const iv = store.data.settings.stretchIntervalMin;
  lastStretchRemind = Date.now() - (iv - Math.min(min, iv)) * 60000;      // ingatkan lagi `min` menit dari sekarang
}
function stretchReminder() {
  return {
    key: 'stretch', persist: true, giveUpMs: 10 * 60000,
    title: `Berdiri dulu yuk${nameSfx()}!`, text: 'Sudah lama duduk nih. Berdiri dan regangkan badan sebentar ya.',
    actions: [{ id: 'stretch-yes', label: 'Oke, regangkan!' }, { id: 'stretch-no', label: 'Nanti dulu', ghost: true }],
    impatience: [
      { after: 20000, mood: 'angry', title: `Heh, kok diam aja${nameSfx()}?!`, text: 'Mpuy nungguin dari tadi lho. Jawab dong: mau berdiri atau nggak?' },
      { after: 50000, mood: 'angry', title: 'GRRR!! Dicuekin terus…', text: 'Mpuy beneran ngambek. Pilih salah satu sekarang juga!' }
    ],
    onTimeout: () => {                                                  // 10 menit tanpa jawaban: Mpuy menyerah dengan sedih
      snoozeStretch(10);
      return { mood: 'sad', ms: 4500, title: `Mpuy sedih dicuekin${nameSfx()}…`, text: 'Ya sudah, Mpuy pulang dulu. Nanti Mpuy ingetin lagi ya.' };
    }
  };
}
// ===== Auto-start & sapaan saat laptop menyala =====
function applyAutoStart() {
  const on = !!store.data.settings.autoStart;
  if (!app.isPackaged) { log('auto-start dilewati: hanya berlaku untuk aplikasi hasil install (.exe), bukan npm start'); return; }
  try { app.setLoginItemSettings({ openAtLogin: on, path: process.execPath, args: ['--autostart'] }); log('auto-start', on ? 'aktif' : 'dimatikan'); }
  catch (e) { log('auto-start gagal', e); }
}
function greetingReminder() {
  const now = new Date(), h = now.getHours(), n = nameSfx();
  const hari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][now.getDay()];
  let title, msgs;
  if (h >= 4 && h < 11) {
    title = `Selamat pagi${n}! ☀️`;
    msgs = [`Hari ${hari}, semangat kerjanya! Semoga semua urusanmu lancar dan penuh berkah.`,
            `Mulai hari dengan senyum ya. Hari ${hari} ini kamu pasti bisa!`,
            'Yuk mulai aktivitasnya. Mpuy temenin kamu seharian!'];
  } else if (h >= 11 && h < 15) {
    title = `Selamat siang${n}! 🌤️`;
    msgs = ['Jangan lupa makan siang dan minum air putih ya. Semangat lanjut kerjanya!',
            'Setengah hari sudah terlewati. Terus semangat, kamu hebat!',
            'Siang-siang gini boleh istirahat sebentar, lalu lanjut lagi dengan semangat!'];
  } else if (h >= 15 && h < 18) {
    title = `Selamat sore${n}! 🌇`;
    msgs = ['Tinggal sedikit lagi! Tetap semangat dan jangan lupa regangkan badan.',
            'Sore yang produktif buat kamu. Mpuy bangga deh!',
            'Pelan-pelan saja, yang penting selesai dengan baik. Semangat!'];
  } else if (h >= 18) {
    title = `Selamat malam${n}! 🌙`;
    msgs = ['Terima kasih sudah bekerja keras hari ini. Jangan lupa makan malam dan istirahat ya.',
            'Semangat menyelesaikan aktivitas malam ini. Mpuy temenin!',
            'Malam ini jaga kesehatan ya, jangan terlalu larut.'];
  } else {
    title = `Selamat malam${n}! 🌙`;
    msgs = ['Masih melek jam segini? Jaga kesehatan ya, jangan begadang terlalu larut.',
            'Sudah dini hari lho. Kalau sudah lelah, istirahat dulu ya. Mpuy temenin sebentar.'];
  }
  return { key: 'greet', priority: true, wait: 12000, onStart: () => { store.data.lastGreeting = Date.now(); store.save(); }, title, text: msgs[Math.floor(Math.random() * msgs.length)], actions: [{ id: 'greet-ok', label: 'Semangat! 💪' }] };
}
// Kapan menyapa? (1) laptop baru menyala / aplikasi dijalankan otomatis saat login -> hampir selalu,
// (2) aplikasi dibuka manual -> hanya jika sudah > 1 jam sejak sapaan terakhir. Alasan tiap keputusan dicatat di log.
function maybeGreet(force) {
  const D = store.data, since = Date.now() - (D.lastGreeting || 0);
  const autoArg = process.argv.includes('--autostart'), upMin = Math.round(os.uptime() / 60);
  const justBooted = autoArg || upMin < BOOT_UPTIME_MIN;
  if (!force) {
    if (!D.settings.greetOnStart) { log('sapaan dilewati: dimatikan di Pengaturan'); return; }
    const gap = justBooted ? GREET_BOOT_GAP_MS : GREET_GAP_MS;
    if (since < gap) { log(`sapaan dilewati: baru disapa ${Math.round(since / 60000)} menit lalu (jeda ${Math.round(gap / 60000)} menit, ${justBooted ? 'laptop baru menyala' : 'dibuka manual'})`); return; }
  }
  log('sapaan', force ? '(manual)' : justBooted ? `(laptop menyala; autostart=${autoArg}, uptime ${upMin} mnt)` : '(aplikasi dibuka)');
  remind(greetingReminder());
}
// ===== Teman di desktop (v1.7) =====
// Karakter pendamping (maks 5): mondar-mandir pelan di tepi bawah layar, tembus-klik (tidak mengganggu), tidur sesekali, dan menyapa karakter utama saat berpapasan.
// Hanya karakter utama yang mengingatkan. Teman bersembunyi saat Mode meeting, saat karakter disembunyikan, dan saat mode kontrol.
const COMP_SPEED = 64, COMP_MAX = 5, COMP_SCALE = 0.78;      // maks 5 teman (tiap teman = 1 jendela kecil, ± 60 MB memori)
let allHidden = false;                                            // true = semua karakter (utama & teman) disembunyikan
const companions = [];
const rand = (a, b) => a + Math.random() * (b - a);
const compWA = () => screen.getDisplayMatching(alive(win) ? win.getBounds() : screen.getPrimaryDisplay().bounds).workArea;
function compSizeOf(char) {
  const f = metaOf(char) || FRAME, s = Math.round(petSize * COMP_SCALE);
  return { w: Math.round(s * f.canvasW / f.charW), h: Math.round(s * f.canvasH / f.charW) };
}
function compSend(c, state, dir) { c.state = state; if (dir) c.dir = dir; if (alive(c.win)) c.win.webContents.send('comp:state', { state, dir: c.dir }); }
function applyCompanions() {
  for (const c of companions.splice(0)) if (alive(c.win)) c.win.destroy();
  const ids = (store.data.settings.companions || []).filter((id) => CHARACTERS.some((x) => x.id === id) && metaOf(id)).slice(0, COMP_MAX);
  const wa = compWA();
  ids.forEach((id, i) => {
    const { w, h } = compSizeOf(id);
    const cw = new BrowserWindow({
      width: w, height: h, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, focusable: false, skipTaskbar: true, hasShadow: false, show: false, alwaysOnTop: true,
      webPreferences: { preload: path.join(__dirname, 'preload-comp.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false }
    });
    cw.setIgnoreMouseEvents(true);                                           // sepenuhnya tembus-klik
    cw.setAlwaysOnTop(true, 'screen-saver');
    lockSize(cw, w, h);
    const c = { char: id, win: cw, w, h, x: wa.x + rand(0.2, 0.6) * wa.width + i * 60, y: 0, state: 'idle', dir: 'left', tx: 0, until: Date.now() + rand(6000, 16000), lastGreet: 0, ready: false, dirty: true };
    cw.loadFile(path.join(__dirname, 'companion.html'));
    cw.webContents.once('did-finish-load', () => { cw.webContents.send('comp:init', { char: id, facing: charDef(id).facing || 'front', acc: accPayloadFor(id) }); c.ready = true; c.dirty = true; });
    watchRenderer(cw, 'teman ' + id);
    companions.push(c);
  });
  log('teman di desktop:', ids.join(', ') || '(tidak ada)');
}
function compTick() {
  if (!companions.length) return;
  const hide = meetingOn || allHidden || controlMode;                       // karakter utama disembunyikan -> teman TETAP tampil
  const mainShown = alive(win) && win.isVisible();
  const wa = compWA(), now = Date.now(), mb = mainShown ? win.getBounds() : null;
  for (const c of companions) {
    if (!alive(c.win) || !c.ready) continue;
    if (hide) { if (c.win.isVisible()) c.win.hide(); continue; }
    if (!c.win.isVisible()) { c.dirty = true; c.win.showInactive(); }
    let moved = false;
    if (c.state === 'walk') {
      c.x += (c.dir === 'left' ? -1 : 1) * COMP_SPEED * 0.05; moved = true;
      if ((c.dir === 'left' && c.x <= c.tx) || (c.dir === 'right' && c.x >= c.tx)) { c.x = c.tx; compSend(c, 'idle'); c.until = now + rand(15000, 45000); }
    } else if ((c.state === 'idle' || c.state === 'sleep') && now >= c.until) {
      if (c.state === 'idle' && Math.random() < 0.3) { compSend(c, 'sleep'); c.until = now + rand(12000, 28000); }
      else {
        let tx;
        if (mb && Math.random() < 0.3) tx = mb.x + mb.width / 2 + (Math.random() < 0.5 ? -1 : 1) * 120 - c.w / 2;      // sesekali menghampiri karakter utama
        else tx = rand(wa.x + EDGE_MARGIN, wa.x + wa.width - c.w - EDGE_MARGIN);
        tx = Math.max(wa.x, Math.min(wa.x + wa.width - c.w, tx));
        if (Math.abs(tx - c.x) < 30) c.until = now + 8000;
        else { c.tx = tx; compSend(c, 'walk', tx < c.x ? 'left' : 'right'); }
      }
    }
    c.x = Math.max(wa.x, Math.min(wa.x + wa.width - c.w, c.x));
    c.y = wa.y + wa.height - c.h + 6;
    if (moved || c.dirty) { c.win.setBounds({ x: Math.round(c.x), y: Math.round(c.y), width: c.w, height: c.h }); c.dirty = false; }
    // sapaan: berpapasan dengan karakter utama (maks sekali per 90 detik, tidak saat ada pengingat/seret)
    if (mb && now - c.lastGreet > 90000 && c.state !== 'sleep' && !busy && !activeReminder && !drag && !controlMode) {
      if (Math.abs((mb.x + mb.width / 2) - (c.x + c.w / 2)) < 190) {
        c.lastGreet = now; c.until = now + 4000;
        compSend(c, 'heart', (mb.x + mb.width / 2) < (c.x + c.w / 2) ? 'left' : 'right');
        setTimeout(() => { if (c.state === 'heart') c.state = 'idle'; }, 2200);
        if (alive(win)) win.webContents.send('pet:hop');
        log('teman menyapa:', c.char);
      }
    }
  }
}
const accPayloadFor = (char) => ({ id: accEquipped(char), data: accData(char) });

// ===== Jadwal pengingat (v1.7) =====
function eventReminder(ev, occ) {
  const mins = Math.round((occ - Date.now()) / 60000);
  const when = mins > 0 ? `${mins} menit lagi` : (mins === 0 ? 'sekarang' : `${-mins} menit lalu`);
  return { key: 'event-' + ev.id, priority: true, wait: 14000, title: `Jadwal: ${ev.title}${nameSfx()}`, text: `Pukul ${ev.time} (${when}).`,
    actions: [{ id: 'event-ok', label: 'Oke 👍' }, { id: `event-snooze:${ev.id}`, label: 'Ingatkan 5 menit lagi', ghost: true }] };
}
function checkEvents() {
  const D = store.data;
  if (!Array.isArray(D.events) || !D.events.length) return;
  for (const { ev, occ, key } of schedule.due(D.events, Date.now(), D.settings.eventLeadMin || 10)) {
    ev.fired = key; store.save();
    log('pengingat jadwal', ev.title, new Date(occ).toISOString());
    remind(eventReminder(ev, occ));
  }
  const old = Date.now() - 86400000;                                         // jadwal sekali yang sudah lewat > 1 hari dibersihkan
  const keep = D.events.filter((e) => e.repeat !== 'none' || new Date(`${e.date}T${e.time}:00`).getTime() > old);
  if (keep.length !== D.events.length) { D.events = keep; store.save(); }
}
function nextEventState() {
  let best = null;
  for (const ev of store.data.events || []) {
    const occ = schedule.nextOccurrence(ev, Date.now() - 60000);
    if (occ != null && (!best || occ < best.ts)) best = { id: ev.id, title: ev.title, time: ev.time, ts: occ, today: schedule.ymd(new Date(occ)) === schedule.ymd(new Date()) };
  }
  return best;
}

// ===== Aksesori (v1.7) =====
const accCache = {};
function accData(id) {                                                       // data sprite & jangkar per frame; null jika karakter belum punya aksesori
  if (id in accCache) return accCache[id];
  let d = null;
  try { d = JSON.parse(fs.readFileSync(path.join(charDir(id), 'acc.json'), 'utf8')); } catch (_) { d = null; }
  return (accCache[id] = d);
}
const accUnlocked = (item) => levelOf(store.data.xp.total) >= item.level;
function accEquipped(charId) {
  const id = (store.data.settings.accessories || {})[charId] || '';
  const item = ACC_ITEMS.find((i) => i.id === id), data = accData(charId);
  return item && data && data.items[id] && accUnlocked(item) ? id : '';     // tidak dipakai jika terkunci / tidak ada gambarnya
}
const accPayload = () => ({ id: accEquipped(curChar()), data: accData(curChar()) });
function sendAcc() {
  if (alive(win)) win.webContents.send('pet:acc', accPayload());
  for (const c of companions) if (alive(c.win) && c.ready) c.win.webContents.send('comp:acc', accPayloadFor(c.char));
}

// ===== XP & level (v1.7) =====
// Kebiasaan sehat memberi XP: fokus selesai +20, minum +3, sholat +10, regangan +8, tugas selesai +4, check-in harian +10 (+streak).
// Ada batas harian per jenis supaya tidak bisa dicurangi dengan klik berulang.
const LEVEL_TITLES = ['Pemula', 'Rajin', 'Tekun', 'Disiplin', 'Pejuang', 'Ahli', 'Master', 'Legenda', 'Mitos', 'Dewa'];
const xpNeed = (l) => 50 * (l - 1) * l;                                     // XP kumulatif untuk mencapai level l (L2=100, L3=300, L4=600, ...)
const levelOf = (total) => { let l = 1; while (total >= xpNeed(l + 1)) l++; return l; };
const titleOf = (l) => LEVEL_TITLES[Math.min(l, LEVEL_TITLES.length) - 1];
function xpDay() {                                                          // catatan harian untuk batas XP; reset tiap ganti hari
  const X = store.data.xp, k = dayKey();
  if (X.day.key !== k) X.day = { key: k, water: 0, tasks: 0, stretch: 0, prayers: {} };
  return X.day;
}
function xpState() {
  const X = store.data.xp, l = levelOf(X.total), a = xpNeed(l), b = xpNeed(l + 1);
  return { total: X.total, level: l, title: titleOf(l), into: X.total - a, span: b - a, streak: X.streak.days };
}
function addXp(n, why) {
  const X = store.data.xp, before = levelOf(X.total);
  X.total += n;
  const after = levelOf(X.total);
  log(`xp +${n} (${why}) -> ${X.total}${after > before ? `, NAIK LEVEL ${after}` : ''}`);
  if (after > before) {
    const lines = ['Kebiasaan baikmu terus bertumbuh. Keren banget!', 'Konsisten itu kekuatan. Lanjut terus ya!', 'Kamu makin hebat tiap harinya!'];
    const fresh = ACC_ITEMS.filter((i) => i.level > before && i.level <= after).map((i) => i.name);
    remind({ key: 'levelup', wait: 10000, title: `Naik level${nameSfx()}! Lv ${after} · ${titleOf(after)} 🎉`, text: fresh.length ? `Aksesori baru terbuka: ${fresh.join(', ')}. Pasang di Lemari!` : pick(lines), actions: [{ id: 'levelup-ok', label: 'Yeay! 🎉' }] });
  }
}
function xpCapped(kind, n, cap, why) {                                       // beri XP selama jatah harian `cap` kejadian belum habis
  const d = xpDay();
  if (d[kind] >= cap) return;
  d[kind]++; addXp(n, why);
}
function dailyCheckin() {
  const X = store.data.xp, today = dayKey(), y = dayKey(new Date(Date.now() - 86400000));
  if (X.streak.last === today) return;
  X.streak.days = X.streak.last === y ? X.streak.days + 1 : 1;
  X.streak.last = today;
  addXp(10 + Math.min(X.streak.days, 7) * 2, `check-in harian, beruntun ${X.streak.days} hari`);
  store.save();
}

// ===== Pintasan keyboard global (v1.7) =====
// Ctrl+Alt+P panel · N catatan cepat · H sembunyikan/tampilkan · M mode meeting · F fokus mulai/jeda
const SHORTCUTS = {
  'Control+Alt+P': () => { if (userHidden || !(alive(win) && win.isVisible())) summonPet(); togglePanel(); },
  'Control+Alt+N': () => { if (userHidden || !(alive(win) && win.isVisible())) summonPet(); togglePanel('notes'); },
  'Control+Alt+H': () => { if (alive(win) && win.isVisible()) hidePet(); else summonPet(); updateTrayMenu(); },
  'Control+Alt+M': () => { setMeeting(!meetingOn); broadcast(); },
  'Control+Alt+F': () => { toggleFocus(); store.save(); broadcast(); }
};
function applyShortcuts() {
  try { globalShortcut.unregisterAll(); } catch (_) {}
  if (store.data.settings.shortcutsOn === false) { log('pintasan keyboard: dimatikan'); return; }
  const failed = [];
  for (const [key, fn] of Object.entries(SHORTCUTS)) {
    let ok = false;
    try { ok = globalShortcut.register(key, safe('shortcut ' + key, fn)); } catch (e) { log('pintasan error', key, e); }
    if (!ok) failed.push(key);
  }
  log('pintasan keyboard aktif', failed.length ? `(gagal, dipakai aplikasi lain: ${failed.join(', ')})` : '(semua)');
}

// ===== Pembaruan aplikasi (v1.7) =====
function installUpdate() { try { store.flush(); } catch (_) {} log('memasang pembaruan', JSON.stringify(updater.getState())); updater.install(); }
function updateReminder(v) {
  return { key: 'update', wait: 15000, title: `Versi baru siap${nameSfx()}! ✨`, text: `Desktop Pet v${v} sudah diunduh. Pasang sekarang? Aplikasi mulai ulang sebentar.`,
    actions: [{ id: 'update-install', label: 'Pasang sekarang' }, { id: 'update-later', label: 'Nanti', ghost: true }] };
}
// Setelah aplikasi naik versi: tampilkan apa yang baru (sekali per versi). Pengguna yang baru pertama memasang tidak diberi pesan ini.
function maybeWhatsNew(returningUser) {
  const st = store.data.settings, v = app.getVersion(), prev = st.lastVersion;
  st.lastVersion = v; store.save();
  if (prev === v || (!prev && !returningUser)) return;
  const notes = CHANGELOG[v];
  if (!notes || !notes.length) return;
  log('apa yang baru', v, 'dari', prev || '(sebelum 1.7)');
  remind({ key: 'whatsnew', wait: 18000, title: `Desktop Pet sudah v${v}! 🎉`, text: notes.slice(0, 4).join(' • '), actions: [{ id: 'whatsnew-ok', label: 'Keren!' }] });
}

// ===== Ucapan semangat (manual lewat tombol, kalimat acak) =====
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const CHEER_TITLES = ['Semangat{n}! 💪', 'Kamu pasti bisa{n}! ✨', 'Hei{n}, dengerin ini 💗', 'Pesan semangat buat kamu{n} 🌟', 'Tarik napas dulu{n} 🌈', 'Kamu hebat{n}! 🎉'];
const CHEERS = [
  'Pelan-pelan juga nggak apa-apa, yang penting terus jalan. Kamu sudah melakukan yang terbaik!',
  'Satu tugas selesai, satu langkah lebih dekat. Lanjut ya!',
  'Capek itu wajar. Tarik napas, minum air, lalu lanjut dengan tenang.',
  'Mpuy yakin kamu bisa menyelesaikan ini. Mpuy temenin dari sini!',
  'Hari ini nggak harus sempurna. Cukup lebih baik dari kemarin.',
  'Kamu lebih kuat dari yang kamu kira. Terus maju!',
  'Masalah besar itu dipecah jadi langkah kecil. Pilih satu langkah, kerjakan sekarang.',
  'Bangga banget lihat kamu tetap berusaha. Jangan lupa istirahat ya!',
  'Kerja kerasmu pasti ada hasilnya. Sabar sedikit lagi!',
  'Kalau lagi buntu, berdiri dulu, regangkan badan, lalu lihat lagi dengan kepala segar.',
  'Setiap orang punya ritmenya sendiri. Ritme kamu sudah bagus kok.',
  'Jangan bandingkan dirimu dengan orang lain. Bandingkan dengan dirimu yang kemarin.',
  'Semangat! Hal baik sedang menuju ke kamu.',
  'Senyum dulu 😊 Rasanya langsung lebih ringan, kan?',
  'Kamu sudah sejauh ini. Jangan menyerah sekarang!',
  'Satu per satu saja. Nggak ada yang harus selesai dalam sekejap.',
  'Ingat alasan kamu memulai. Itu yang bikin kamu kuat sampai sekarang.',
  'Gagal itu bagian dari belajar. Bangkit lagi, Mpuy dukung terus!',
  'Minum air dulu yuk, otak juga butuh segar. Habis itu lanjut lagi!',
  'Kamu nggak sendirian. Mpuy ada di pinggir layar, siap jadi penyemangat.',
  'Kerjaan banyak? Prioritaskan yang paling penting dulu. Sisanya menyusul.',
  'Hari ini sudah kamu lewati sampai di sini. Itu prestasi, lho!',
  'Percaya proses. Hasil bagus butuh waktu.',
  'Kalau hari ini berat, besok masih ada kesempatan baru. Sekarang cukup lakukan yang bisa dilakukan.',
  'Kamu itu orang yang bisa diandalkan. Mpuy percaya sama kamu!',
  'Fokus ke yang bisa kamu kendalikan. Sisanya lepaskan dulu.',
  'Tenang, semua ada waktunya. Kamu tinggal terus melangkah.',
  'Ayo kita taklukkan sisa hari ini bareng-bareng!',
  'Sedikit kemajuan tetap kemajuan. Terus lanjut!',
  'Kamu keren karena nggak berhenti mencoba. Itu yang paling penting.'
];
let lastCheer = -1;
function cheerReminder() {
  let i; do { i = Math.floor(Math.random() * CHEERS.length); } while (CHEERS.length > 1 && i === lastCheer);
  lastCheer = i;
  return {
    key: 'cheer', priority: true, wait: 11000,
    title: pick(CHEER_TITLES).replace('{n}', nameSfx()), text: CHEERS[i],
    actions: [{ id: 'cheer-ok', label: pick(['Makasih! 🥰', 'Siap, semangat! 💪', 'Yeay! ✨']) }]
  };
}

// ===== Ganti karakter =====
function refreshIdentity() {
  if (tray) tray.setToolTip(`${petName()} v${app.getVersion()} - klik untuk membuka panel`);
  updateTrayMenu();
}
function setCharacter(id) {
  if (!CHARACTERS.some((c) => c.id === id) || id === curChar()) return;
  store.data.settings.character = id;
  FRAME = metaOf(id) || FRAME;
  if (alive(win)) win.webContents.send('pet:character', { id, facing: charDef(id).facing || 'front', face: faceDir(), acc: accPayload() });
  if (tray) { try { tray.setImage(path.join(charDir(id), 'tray.png')); } catch (_) {} }
  refreshIdentity();
  log('ganti karakter', id);
  if (alive(win)) setTimeout(() => { if (alive(win)) win.webContents.send('pet:hop'); }, 400);     // lompat kecil setelah frame baru siap
  store.save(); broadcast();
}
function schedulePrayerSnooze(id, min) {
  setTimeout(() => { if (store.data.settings.prayers[id]) remind(prayerReminder(id, todayPrayers().times[id])); }, min * 60000);
}
// Pengingat sholat TIDAK hilang sendiri: Mpuy menunggu di tengah sampai kamu menjawab, baru pulang.
function prayerReminder(id, ts) {
  const name = PRAYER_NAMES[id];
  return {
    key: 'prayer-' + id, persist: true, priority: true, giveUpMs: 60 * 60000,
    title: `Waktunya sholat ${name}${nameSfx()}`,
    text: `Sudah masuk waktu ${name} untuk wilayah ${LOCATION.name} (${fmtTime(ts)}). Mpuy tunggu sampai kamu menjawab ya.`,
    actions: [{ id: `prayer-ok:${id}`, label: 'Siap, aku sholat 🤲' }, { id: `prayer-later:${id}`, label: 'Ingatkan 10 menit lagi', ghost: true }],
    impatience: [
      { after: 60000, title: `Mpuy masih menunggu${nameSfx()}…`, text: `Waktu ${name} sudah masuk. Pilih salah satu tombol ya.` },
      { after: 180000, mood: 'sad', title: 'Mpuy nungguin lama lho…', text: `Jangan lupa sholat ${name} ya${nameSfx()}.` }
    ],
    onTimeout: () => {                                                  // 1 jam tanpa jawaban: Mpuy pulang, lalu mengingatkan lagi
      schedulePrayerSnooze(id, 10);
      return { mood: 'sad', ms: 4000, title: 'Mpuy nungguin lama…', text: 'Mpuy pulang dulu, nanti Mpuy ingatkan lagi.' };
    }
  };
}
function waterReminder() {
  const w = store.data.water;
  return { key: 'water', title: `Minum dulu yuk${nameSfx()}!`, text: `Baru ${w.count} dari ${w.goal} gelas hari ini.`, action: { id: 'drink', label: 'Minum +1' } };
}

// ===== Aksi dari panel =====
function handleAct(type, p) {
  const D = store.data;
  switch (type) {
    case 'focus:toggle': toggleFocus(); break;
    case 'focus:reset': startPhase('focus', D.focus.session, false); break;
    case 'focus:skip': advancePhase(); break;
    case 'task:add': { const t = String(p.text || '').trim().slice(0, 200); if (t) D.tasks.unshift({ id: uid(), text: t, done: false }); break; }
    case 'task:toggle': { const t = D.tasks.find((x) => x.id === p.id); if (t) { t.done = !t.done; if (t.done) xpCapped('tasks', 4, 8, 'tugas selesai'); } break; }
    case 'task:delete': D.tasks = D.tasks.filter((x) => x.id !== p.id); break;
    case 'task:clearDone': D.tasks = D.tasks.filter((x) => !x.done); break;
    case 'water:add': addWater(Number(p.n) || 0); break;
    case 'note:add': {
      const t = String(p.text || '').trim().slice(0, 1000);
      const color = NOTE_COLORS.some((c) => c.id === p.color) ? p.color : 'kuning';
      if (t) D.notes.unshift({ id: uid(), text: t, pinned: false, ts: Date.now(), color });
      break;
    }
    case 'note:edit': { const n = D.notes.find((x) => x.id === p.id); if (n) { n.text = String(p.text || '').slice(0, 1000); pushSticky(n.id); } break; }
    case 'note:color': { const n = D.notes.find((x) => x.id === p.id); if (n && NOTE_COLORS.some((c) => c.id === p.color)) { n.color = p.color; pushSticky(n.id); } break; }
    case 'note:pin': { const n = D.notes.find((x) => x.id === p.id); if (n) { n.pinned = !n.pinned; if (n.pinned) openSticky(n); else closeSticky(n.id); } break; }
    case 'note:delete': closeSticky(p.id); D.notes = D.notes.filter((x) => x.id !== p.id); break;
    case 'clip:copy': { const c = clips.find((x) => x.id === p.id); if (c) { lastClip = c.text; clipboard.writeText(c.text); } break; }
    case 'clip:delete': clips = clips.filter((x) => x.id !== p.id); break;
    case 'clip:clear': clips = []; break;
    case 'meeting:set': setMeeting(!!p.on); break;
    case 'settings:set': {
      const types = { remindWater: 'boolean', remindFocus: 'boolean', remindStretch: 'boolean', stickyOnTop: 'boolean', waterIntervalMin: 'number', stretchIntervalMin: 'number',
        waterFromHour: 'number', waterToHour: 'number', autoStart: 'boolean', greetOnStart: 'boolean', bg: 'string', userName: 'string', theme: 'string', autoUpdateCheck: 'boolean', city: 'string', shortcutsOn: 'boolean', eventLeadMin: 'number' };
      if (!types[p.key] || typeof p.value !== types[p.key]) break;
      let v = p.value;
      if (types[p.key] === 'number' && !Number.isFinite(v)) break;
      if (p.key === 'userName') v = v.trim().slice(0, 24);
      if (p.key === 'theme' && !['dark', 'light', 'auto'].includes(v)) break;
      if (p.key === 'bg' && !BG_IDS.includes(v)) break;
      if (p.key === 'city' && !CITIES.some((c) => c.id === v)) break;
      if (p.key === 'eventLeadMin') v = Math.max(1, Math.min(120, Math.round(v)));
      if (p.key === 'waterIntervalMin') { v = Math.max(1, Math.min(720, Math.round(v))); lastWaterRemind = Date.now(); }
      if (p.key === 'stretchIntervalMin') { v = Math.max(1, Math.min(720, Math.round(v))); lastStretchRemind = Date.now(); }
      if (p.key === 'waterFromHour' || p.key === 'waterToHour') v = Math.max(0, Math.min(23, Math.round(v)));
      D.settings[p.key] = v;
      if (p.key === 'stickyOnTop') applyStickyTop();
      if (p.key === 'autoStart') applyAutoStart();
      if (p.key === 'city') applyCity(v);
      if (p.key === 'shortcutsOn') applyShortcuts();
      break;
    }
    case 'prayer:set': if (PRAYER_NAMES[p.id]) D.settings.prayers[p.id] = !!p.on; break;
    case 'test:stretch': remind(stretchReminder()); break;
    case 'test:greet': maybeGreet(true); break;
    case 'cheer': remind(cheerReminder()); break;
    case 'pet:character': setCharacter(p.id); break;
    case 'pet:name': {
      if (!CHARACTERS.some((c) => c.id === p.id)) break;
      D.settings.petNames[p.id] = String(p.name || '').trim().slice(0, 16) || charDef(p.id).defaultName;     // kosong = kembali ke nama bawaan
      refreshIdentity();
      break;
    }
    case 'main:set': { if (p.on) showPet(); else hidePet(); updateTrayMenu(); break; }
    case 'comp:toggle': {
      if (!CHARACTERS.some((x) => x.id === p.id)) break;
      let list = (D.settings.companions || []).slice();
      list = list.includes(p.id) ? list.filter((x) => x !== p.id) : [...list, p.id].slice(-COMP_MAX);
      D.settings.companions = list; applyCompanions(); break;
    }
    case 'event:add': { const v = schedule.validate(p); if (v) D.events.push({ id: uid(), ...v }); break; }
    case 'spend:add': {
      const amount = Math.round(Number(p.amount)), date = String(p.date || '');
      if (!Number.isFinite(amount) || amount < 1 || amount > 1e11 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) break;
      const CATS = ['makan', 'transport', 'belanja', 'tagihan', 'lain'];
      if (!Array.isArray(D.expenses)) D.expenses = [];
      D.expenses.push({ id: uid(), date, amount, note: String(p.note || '').trim().slice(0, 60), cat: CATS.includes(p.cat) ? p.cat : 'lain' });
      break;
    }
    case 'spend:delete': D.expenses = (D.expenses || []).filter((e) => e.id !== p.id); break;
    case 'event:delete': D.events = (D.events || []).filter((e) => e.id !== p.id); break;
    case 'acc:set': {
      const item = ACC_ITEMS.find((i) => i.id === p.id), cid = curChar();
      if (p.id && (!item || !accUnlocked(item) || !(accData(cid) && accData(cid).items[p.id]))) break;     // terkunci / tidak tersedia
      D.settings.accessories = { ...(D.settings.accessories || {}), [cid]: p.id || '' };
      sendAcc(); break;
    }
    case 'update:check': updater.check(); break;
    case 'update:install': installUpdate(); break;
    case 'test:prayer': remind(prayerReminder('maghrib', todayPrayers().times.maghrib)); break;
    case 'test:remind': remind(waterReminder()); break;
  }
}

// ===== Tray & menu =====
function menuItems() {
  return [
    { label: 'Buka panel', click: () => togglePanel() },
    { label: 'Semangatin aku 💪', click: () => remind(cheerReminder()) },
    { label: 'Ganti karakter', submenu: CHARACTERS.map((c) => ({ label: `${c.label} (${petNameOf(c.id)})`, type: 'radio', checked: curChar() === c.id, click: () => setCharacter(c.id) })) },
    { label: 'Panggil karakter ke sini (kalau hilang)', click: () => summonPet() },
    { label: 'Jalan ke tengah layar sekarang', click: () => stroll() },
    { label: 'Tes pengingat minum', click: () => remind(waterReminder()) },
    { label: 'Tes pengingat sholat', click: () => remind(prayerReminder('maghrib', todayPrayers().times.maghrib)) },
    { label: 'Tes pengingat berdiri', click: () => remind(stretchReminder()) },
    { label: 'Tes sapaan', click: () => maybeGreet(true) },
    { label: 'Ukuran karakter', submenu: [90, 130, 170, 220].map((n) => ({
      label: `${{ 90: 'Kecil', 130: 'Normal', 170: 'Besar', 220: 'Sangat besar' }[n]} (${n} px)`,
      type: 'radio', checked: petSize === n, click: () => setSize(n)
    })) }
  ];
}
function setSize(size) {
  petSize = Math.max(60, Math.min(320, Number(size) || 130));
  if (alive(win)) {
    cancelWalk(); hidePanel(); closeBubble(null);
    resizePet(true);
    homeX = win.getBounds().x;
    win.webContents.send('pet:size', petSize);
  }
  applyCompanions();
  updateTrayMenu();
}
function updateTrayMenu() {
  if (!tray) return;
  const visible = !!(alive(win) && win.isVisible());
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: visible ? 'Sembunyikan karakter utama (teman tetap tampil)' : 'Tampilkan karakter utama', click: () => { visible ? hidePet() : showPet(); updateTrayMenu(); } },
    ...((store.data.settings.companions || []).length ? [{ label: allHidden ? 'Tampilkan semua karakter' : 'Sembunyikan semua karakter', click: () => { if (allHidden) showPet(); else { allHidden = true; hidePet(); } updateTrayMenu(); } }] : []),
    ...menuItems(),
    { type: 'separator' },
    { label: 'Mode kompatibel GPU (mulai ulang)', type: 'checkbox', checked: fs.existsSync(GPU_FLAG), click: (item) => {
      try { if (item.checked) fs.writeFileSync(GPU_FLAG, 'matikan akselerasi GPU\n'); else fs.unlinkSync(GPU_FLAG); } catch (e) { log('flag GPU gagal', e); }
      log('mode kompatibel GPU', item.checked ? 'aktif' : 'nonaktif', '-> mulai ulang'); app.relaunch(); app.quit();
    } },
    { label: 'Buka folder log', click: () => { log('log dibuka'); if (logFile) shell.showItemInFolder(logFile); } },
    { label: 'Keluar Desktop Pet', click: () => app.quit() }
  ]));
}
function createTray() {
  tray = new Tray(path.join(charDir(curChar()), 'tray.png'));
  tray.setToolTip(`${petName()} v${app.getVersion()} - klik untuk membuka panel`);
  tray.on('click', () => { if (!(alive(win) && win.isVisible())) showPet(); togglePanel(); updateTrayMenu(); });   // jalur cadangan membuka panel
  updateTrayMenu();
}

// ===== Seret vs klik vs tekan-tahan pada karakter =====
let drag = null;
function onPress() {
  if (!alive(win) || controlMode) return;
  if (drag) { clearInterval(drag.timer); clearTimeout(drag.hold); drag = null; log('status seret basi di-reset'); }   // jangan pernah 'macet'
  drag = { start: screen.getCursorScreenPoint(), b: win.getBounds(), moved: false, timer: null, hold: null };
  drag.timer = setInterval(() => {
    if (!drag || !alive(win)) return;
    const p = screen.getCursorScreenPoint();
    const dx = p.x - drag.start.x, dy = p.y - drag.start.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 5) return;     // di bawah 5px dianggap klik
      drag.moved = true; clearTimeout(drag.hold); userMoves++; cancelWalk(); hidePanel();
    }
    moveWin(drag.b.x + dx, drag.b.y + dy);
  }, 16);
  // tekan-tahan 3 detik tanpa bergeser -> mode kontrol
  drag.hold = setTimeout(() => {
    if (!drag || drag.moved || !canControl()) return;
    clearInterval(drag.timer); drag = null;
    enterControl();
  }, HOLD_MS);
}
function onRelease() {
  if (!drag) return;
  clearInterval(drag.timer); clearTimeout(drag.hold);
  const moved = drag.moved; drag = null;
  if (!moved) {
    if (activeReminder && activeReminder.persist) { petAttention(); return; }     // sedang menunggu jawaban: ingatkan, jangan buka panel
    togglePanel(); return;
  }
  settleHome();
}

function petAttention() {
  if (alive(win)) win.webContents.send('pet:hop');
  if (alive(bubble) && bubble.isVisible()) bubble.moveTop();
}

// ===== Mode kontrol: tahan klik 3 detik, lalu gerakkan Mpuy dengan keyboard =====
// Jendela transparan layar penuh menangkap tombol & klik kanan di mana saja (Windows tidak menyediakan hook global di Electron).
let controlMode = false, ctl = null;
const canControl = () => !controlMode && !activeReminder && !meetingOn && alive(win) && win.isVisible();
function enterControl() {
  if (!canControl()) return;
  controlMode = true;
  cancelWalk(); hidePanel(); closeBubble(null);
  const b = win.getBounds(), disp = screen.getDisplayMatching(b);
  const ov = new BrowserWindow({
    x: disp.bounds.x, y: disp.bounds.y, width: disp.bounds.width, height: disp.bounds.height,
    frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, movable: false, minimizable: false, maximizable: false,
    fullscreenable: false, alwaysOnTop: true, skipTaskbar: true, hasShadow: false, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload-ctl.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  ov.setAlwaysOnTop(true, 'screen-saver');
  ov.loadFile(path.join(__dirname, 'ctl.html'));
  let ready = false;
  ov.once('ready-to-show', () => {
    if (!alive(ov) || !controlMode) return;
    ready = true;
    ov.show(); ov.focus(); ov.webContents.focus();
    if (alive(win)) win.moveTop();
    setTimeout(() => { if (controlMode && alive(ov) && !ov.isFocused()) { ov.focus(); ov.webContents.focus(); } }, 200);   // Windows kadang menunda fokus                      // karakter harus DI ATAS overlay (kalau tertutup, Windows menghentikan gambarnya)
    log('mode kontrol: overlay siap');
  });
  ov.webContents.on('render-process-gone', () => { log('mode kontrol: overlay crash'); exitControl(); });
  ov.webContents.on('did-fail-load', (_e, code, desc) => { log('mode kontrol: overlay gagal dimuat', code, desc); exitControl(); });
  ov.on('blur', () => setTimeout(() => {                // fokus keyboard harus selalu di overlay
    if (controlMode && ctl && ctl.win === ov && alive(ov) && !BrowserWindow.getFocusedWindow()) ov.focus();
  }, 60));
  ov.on('closed', () => { if (controlMode) exitControl(); });
  win.setFocusable(false);                              // klik pada karakter tidak boleh mencuri fokus dari overlay
  ctl = { win: ov, keys: new Set(), x: b.x, y: b.y, last: Date.now(), moving: false, wa: disp.workArea, timer: null };
  ctl.timer = setInterval(safe('controlStep', controlStep), 16);
  setTimeout(() => { if (controlMode && ctl && ctl.win === ov && !ready) { log('mode kontrol: overlay tidak siap, keluar'); exitControl(); } }, 4000);   // jaring pengaman: jangan sampai macet
  win.webContents.send('pet:control', true);
  log('mode kontrol: masuk');
}
function controlStep() {
  if (!controlMode || !ctl || !alive(win)) return;
  const now = Date.now(), dt = Math.min(0.05, (now - ctl.last) / 1000); ctl.last = now;
  const k = ctl.keys;
  let vx = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0), vy = (k.has('down') ? 1 : 0) - (k.has('up') ? 1 : 0);
  if (vx || vy) {
    const n = Math.hypot(vx, vy); vx /= n; vy /= n;
    const wa = ctl.wa, sc = petSize / FRAME.charW;
    const mX = (winW() - petSize) / 2;                                              // tepi transparan kiri/kanan
    const mTop = Math.max(0, winH() - FRAME.charH * sc - 14 * sc);                   // tepi transparan di atas kepala
    ctl.x = Math.max(wa.x - mX, Math.min(wa.x + wa.width - winW() + mX, ctl.x + vx * CTL_SPEED * dt));
    ctl.y = Math.max(wa.y - mTop, Math.min(wa.y + wa.height - winH() + 6, ctl.y + vy * CTL_SPEED * dt));
    moveWin(ctl.x, ctl.y);
    if (vx) { const d = vx < 0 ? 'left' : 'right'; if (ctl.face !== d) { ctl.face = d; win.webContents.send('pet:face', d); } }   // balik badan saat arah kiri/kanan berganti
    if (!ctl.moving) { ctl.moving = true; win.webContents.send('pet:walk', { walking: true, dir: vx < 0 ? 'left' : 'right' }); }
  } else if (ctl.moving) {
    ctl.moving = false; win.webContents.send('pet:walk', { walking: false });
  }
}
function petExpr(k) { if (alive(win)) win.webContents.send('pet:expr', k); }
function exitControl() {
  if (!controlMode) return;
  controlMode = false;
  if (ctl) { clearInterval(ctl.timer); const ov = ctl.win; ctl = null; if (alive(ov)) ov.destroy(); }
  if (alive(win)) {
    win.setFocusable(true);
    win.webContents.send('pet:control', false);
    win.setAlwaysOnTop(true, 'screen-saver');
    win.showInactive();
    log('mode kontrol: keluar');
    settleHome();
  }
  pump();
}

// Setelah diseret: posisi baru jadi 'rumah'. Jika dilepas di dekat tengah, Mpuy pindah ke pinggir terdekat.
function settleHome() {
  if (!alive(win)) return;
  if (activeReminder && activeReminder.persist) { repositionBubble(); return; }   // menunggu jawaban: tetap di tempat yang dipilih pengguna
  const b = win.getBounds();
  const wa = screen.getDisplayMatching(b).workArea;
  let x = b.x;
  if (Math.abs(x - centerX()) < b.width * 1.2) {
    x = (x + b.width / 2 < wa.x + wa.width / 2) ? wa.x + EDGE_MARGIN : wa.x + wa.width - b.width - EDGE_MARGIN;
  }
  homeX = x;
  if (x !== b.x) walkTo(x); else faceCenter();
}

app.on('second-instance', () => { log('instance kedua dijalankan; instance pertama dipakai'); showPet(); });
app.whenReady().then(() => {
  store = new Store();
  const returningUser = !!store.data.settings.petNamesV1;               // pengguna lama (v1.6+) yang baru saja memperbarui
  log(`mulai v${app.getVersion()} electron ${process.versions.electron} skala layar ${screen.getPrimaryDisplay().scaleFactor}`);
  const f = store.data.focus;
  if (f.running) { f.running = false; f.remaining = f.total; f.endsAt = 0; }   // timer tidak lanjut setelah aplikasi ditutup
  const st = store.data.settings;
  if (st.remindMaghrib === false) st.prayers.maghrib = false;           // migrasi dari versi lama
  delete st.remindMaghrib;
  if (!st.prayerAllOnV2) {                                              // v1.4: semua waktu sholat aktif secara bawaan
    for (const id of Object.keys(PRAYER_NAMES)) if (id !== 'maghrib') st.prayers[id] = true;
    st.prayerAllOnV2 = true;
  }
  if (!st.petNamesV1) {                                                 // v1.6: nama per karakter. Nama lama (satu nama) jadi nama karakter pertama
    if (st.petName && String(st.petName).trim()) st.petNames.melody = String(st.petName).trim().slice(0, 16);
    delete st.petName; st.petNamesV1 = true;
  }
  FRAME = metaOf(curChar()) || FRAME;
  applyCity(st.city);
  setTimeout(() => safe('shortcuts', applyShortcuts)(), 1000);
  try { lastClip = clipboard.readText(); } catch (_) { lastClip = ''; }

  userHidden = !!st.mainHidden;                                         // ingat: karakter utama disembunyikan (hanya teman yang tampil)
  createWindow(); createPanel(); createBubble(); createTray();
  applyAutoStart();                                                    // jalan otomatis saat Windows login (aplikasi hasil install)
  log('argv', JSON.stringify(process.argv.slice(1)), 'uptime', Math.round(os.uptime() / 60), 'mnt, dikemas', app.isPackaged);
  setTimeout(() => maybeGreet(false), process.argv.includes('--autostart') ? GREET_DELAY_MS * 2 : GREET_DELAY_MS);   // saat login Windows masih sibuk: beri jeda lebih lama                 // sapaan selamat pagi/siang/sore/malam
  store.data.notes.filter((n) => n.pinned).forEach(openSticky);       // pulihkan catatan yang ditempel
  updater.init(app, log, { onChange: broadcast, onReady: (i) => remind(updateReminder((i && i.version) || updater.getState().version)) });
  setTimeout(() => maybeWhatsNew(returningUser), GREET_DELAY_MS + 4000);
  setTimeout(safe('checkin', dailyCheckin), GREET_DELAY_MS + 9000);
  setTimeout(() => { if (store.data.settings.autoUpdateCheck !== false) updater.check(); }, 45000);               // cek pembaruan 45 detik setelah menyala
  setInterval(() => { if (store.data.settings.autoUpdateCheck !== false) updater.check(); }, 6 * 3600 * 1000);     // lalu tiap 6 jam
  nativeTheme.on('updated', () => broadcast());
  setInterval(tickSafe, 1000);
  setInterval(safe('compTick', compTick), 50);
  setTimeout(safe('companions', applyCompanions), 2500);
  setInterval(stroll, WALK_INTERVAL_MS);
  // Penjaga: perubahan monitor, sleep/resume, kunci layar, dan proses GPU yang berhenti
  screen.on('display-added', () => { log('monitor ditambah'); onDisplaysChanged('monitor ditambah', 1); });
  screen.on('display-removed', () => { log('monitor dicabut'); onDisplaysChanged('monitor dicabut', 1); });
  screen.on('display-metrics-changed', (_e, d, changed) => { log('monitor berubah:', (changed || []).join(','), `skala ${d.scaleFactor}`); onDisplaysChanged('resolusi/skala berubah', 0.9); });
  powerMonitor.on('suspend', () => log('sleep/hibernate dimulai'));
  powerMonitor.on('resume', () => {
    log('kembali dari sleep/hibernate');
    setTimeout(safe('resume', () => { rehome('setelah sleep', 0.9); applyCompanions(); if (!busy && !activeReminder && !controlMode) reloadRenderers('setelah sleep (GPU bisa kehilangan konteks)'); assertTop(); }), 3500);
  });
  powerMonitor.on('unlock-screen', () => setTimeout(safe('unlock', () => { guardTick(); assertTop(); }), 1500));
  app.on('child-process-gone', (_e, d) => {
    log(`proses ${d.type} berhenti (${d.reason}, kode ${d.exitCode})`);
    if (d.type === 'GPU') setTimeout(safe('gpu', () => reloadRenderers('proses GPU berhenti')), 1500);
  });

  ipcMain.on('pet:ignore', (_e, on) => { if (alive(win)) win.setIgnoreMouseEvents(!!on, on ? { forward: true } : undefined); });
  ipcMain.on('pet:press', safe('press', onPress));
  ipcMain.on('pet:release', safe('release', onRelease));
  ipcMain.on('pet:context-menu', () => {
    if (controlMode) { exitControl(); return; }         // klik kanan = keluar dari mode kontrol
    Menu.buildFromTemplate([
      { label: 'Sembunyikan (Hide)', click: hidePet },
      ...menuItems(),
      { type: 'separator' },
      { label: 'Keluar', click: () => app.quit() }
    ]).popup({ window: win || undefined });
  });
  ipcMain.handle('state:get', () => buildState());
  ipcMain.handle('act', (_e, type, payload) => { try { handleAct(type, payload || {}); } catch (e) { log('act', type, e); } store.save(); return buildState(); });
  ipcMain.on('panel:close', () => hidePanel());
  ipcMain.on('sticky:edit', (_e, id, text) => {
    const n = store.data.notes.find((x) => x.id === id);
    if (n) { n.text = String(text || '').slice(0, 1000); store.save(); broadcast(); }
  });
  ipcMain.on('sticky:color', (_e, id) => {
    const n = store.data.notes.find((x) => x.id === id);
    if (!n) return;
    const i = NOTE_COLORS.findIndex((c) => c.id === colorOf(n).id);
    n.color = NOTE_COLORS[(i + 1) % NOTE_COLORS.length].id;
    pushSticky(id); store.save(); broadcast();
  });
  ipcMain.on('sticky:unpin', (_e, id) => {
    const n = store.data.notes.find((x) => x.id === id);
    if (n) { n.pinned = false; store.save(); }
    closeSticky(id); broadcast();
  });
  ipcMain.handle('char:get', () => ({ id: curChar(), facing: charDef(curChar()).facing || 'front', face: faceDir(), acc: accPayload() }));
  ipcMain.on('bubble:close', (_e, action) => closeBubble(action || null));
  ipcMain.on('bubble:size', (_e, h) => fitBubble(h));
  ipcMain.on('ctl:keys', (e, arr) => {
    if (!controlMode || !ctl || !alive(ctl.win) || e.sender !== ctl.win.webContents || !Array.isArray(arr)) return;
    ctl.keys = new Set(arr.filter((k) => ['up', 'down', 'left', 'right'].includes(k)));
  });
  ipcMain.on('ctl:expr', (e, k) => {
    if (!controlMode || !ctl || !alive(ctl.win) || e.sender !== ctl.win.webContents) return;
    if ((Number.isInteger(k) && k >= 0 && k <= 9) || k === 'hop') { log('mode kontrol: ekspresi', k); petExpr(k); }
  });
  ipcMain.on('ctl:exit', (e) => { if (ctl && alive(ctl.win) && e.sender === ctl.win.webContents) exitControl(); });
  app.on('activate', showPet);
});

app.on('window-all-closed', (e) => { if (process.platform !== 'darwin') e.preventDefault(); });
app.on('before-quit', () => { if (store) store.flush(); });
app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch (_) {} });
