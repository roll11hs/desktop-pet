const app = document.getElementById('app');
let S = null;            // state terbaru dari main process
let view = 'home';
let noteColor = 'kuning';  // warna untuk catatan baru
let editing = null;        // id catatan yang sedang diubah
let colorOpen = null;      // id catatan yang pilihan warnanya terbuka
let editText = null;      // isi catatan yang sedang diubah (belum disimpan)
let draft = '';          // isi input yang sedang diketik (tidak hilang saat render ulang)

const I = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
const ICON = {
  timer: I('<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4.2l2.6 1.6M9.5 2.8h5M12 2.8v3"/>'),
  check: I('<path d="M4.5 12.5l5 5 10-11"/>'),
  drop:  I('<path d="M12 3.2c3.4 4.2 6 7.2 6 10.6a6 6 0 0 1-12 0c0-3.4 2.6-6.400 6-10.600z"/>'),
  moon:  I('<path d="M20 14.5A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z"/>'),
  note:  I('<path d="M6 3.500h12a1.500 1.500 0 0 1 1.500 1.500v9l-5.500 5.500H6A1.500 1.500 0 0 1 4.500 18V5A1.500 1.500 0 0 1 6 3.500z"/><path d="M14 19.500V15h5.500M8 8.500h8M8 12h5"/>'),
  clip:  I('<rect x="5" y="4.500" width="14" height="16.500" rx="2.500"/><path d="M9 4.500V3.500h6v1M9 11h6M9 15h4"/>'),
  gear:  I('<path d="M12.220 2h-.440a2 2 0 0 0-2 2v.180a2 2 0 0 1-1 1.730l-.430.250a2 2 0 0 1-2 0l-.150-.080a2 2 0 0 0-2.730.730l-.220.380a2 2 0 0 0 .730 2.730l.150.100a2 2 0 0 1 1 1.720v.510a2 2 0 0 1-1 1.740l-.150.090a2 2 0 0 0-.730 2.730l.220.380a2 2 0 0 0 2.730.730l.150-.080a2 2 0 0 1 2 0l.430.250a2 2 0 0 1 1 1.730V20a2 2 0 0 0 2 2h.440a2 2 0 0 0 2-2v-.180a2 2 0 0 1 1-1.730l.430-.250a2 2 0 0 1 2 0l.150.080a2 2 0 0 0 2.730-.730l.220-.390a2 2 0 0 0-.730-2.730l-.150-.080a2 2 0 0 1-1-1.740v-.500a2 2 0 0 1 1-1.740l.150-.090a2 2 0 0 0 .730-2.730l-.220-.380a2 2 0 0 0-2.730-.730l-.150.080a2 2 0 0 1-2 0l-.430-.250a2 2 0 0 1-1-1.730V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'),
  x:     I('<path d="M6 6l12 12M18 6L6 18"/>'),
  play:  I('<path d="M7 4.500v15l13-7.500z"/>'),
  pause: I('<path d="M7 4.500h3.500v15H7zM13.500 4.500H17v15h-3.500z"/>'),
  back:  I('<path d="M15 5l-7 7 7 7"/>')
};
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const mmss = (s) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
function ago(ts) {
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return 'baru saja';
  if (m < 60) return `${m} mnt lalu`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} jam lalu` : `${Math.floor(h / 24)} hari lalu`;
}
function cdShort(ms) {
  const m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60), mm = m % 60;
  return h ? `${h}j ${mm}m lagi` : (mm ? `${mm}m lagi` : 'sebentar lagi');
}
function countdown(ms) {
  const m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60), mm = m % 60;
  if (h && mm) return `${h} jam ${mm} menit lagi`;
  if (h) return `${h} jam lagi`;
  return mm ? `${mm} menit lagi` : 'sebentar lagi';
}

// ---------- tampilan ----------
const PN = () => esc(String((S && S.petName) || '').trim() || 'Mpuy');   // nama karakter
const nameOf = () => String((S && S.settings.userName) || '').trim();
function header(title, sub) {
  if (view === 'home') {
    const n = nameOf();
    const cur = (S.characters || []).find((c) => c.id === S.character);
    return `<div class="top"><div class="avatar" ${cur ? `style="background-image:url(${cur.avatar})"` : ''}></div>
      <div class="hello" data-go="settings"><h1>Halo${n ? ', ' + esc(n) : ''}!</h1><p>${PN()} siap nemenin kamu<span class="ver" title="Versi aplikasi">v${esc(S.version || '')}</span>${S.update && S.update.state === 'ready' ? `<span class="ver up" title="Pembaruan siap dipasang">⬆ v${esc(S.update.version)}</span>` : ''}</p></div>
      <button class="ib" data-go="settings" title="Pengaturan">${ICON.gear}</button>
      <button class="ib" data-close title="Tutup">${ICON.x}</button></div>`;
  }
  return `<div class="top"><button class="ib" data-go="home" title="Kembali">${ICON.back}</button>
    <div class="hello"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>
    <button class="ib" data-close title="Tutup">${ICON.x}</button></div>`;
}
const GRAD = '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8fb8"/><stop offset="1" stop-color="#ffb86b"/></linearGradient></defs>';
function ring(f, r) {
  const C = 2 * Math.PI * r, pct = f.total ? (f.total - f.remaining) / f.total : 0;
  return `<svg viewBox="0 0 100 100">${GRAD}<circle class="trk" fill="none" cx="50" cy="50" r="${r}"/><circle class="prg" fill="none" stroke-linecap="round" cx="50" cy="50" r="${r}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pct)).toFixed(1)}"/></svg>`;
}
function sessionDots(f) {
  const filled = f.mode === 'break' ? f.session : f.session - 1;   // sesi yang sudah selesai
  return Array.from({ length: f.sessions }, (_, i) => `<i class="${i < filled ? 'on' : ''}"></i>`).join('');
}
const tile = (cls, go, icon, v, l, extra = '') =>
  `<div class="tile ${cls}" data-go="${go}">${extra}<div class="ic">${icon}</div><div class="v">${v}</div><div class="l">${l}</div></div>`;

function vHome() {
  const f = S.focus, done = S.tasks.filter((t) => t.done).length, left = S.tasks.length - done;
  const pinned = S.notes.filter((n) => n.pinned).length, np = S.nextPrayer, w = S.water;
  const PRAYER_ICON = { subuh: '🌅', dzuhur: '☀️', ashar: '🌤️', maghrib: '🌇', isya: '🌙' };
  const banner = nameOf() ? '' : `<div class="banner"><b>Siapa namamu?</b><span>${PN()} akan menyebut namamu saat mengingatkan.</span>
    <div class="row"><input type="text" id="namebox" maxlength="24" placeholder="Ketik namamu…"><button class="btn pri" data-savename>Simpan</button></div></div>`;
  const X = S.xp || { level: 1, title: 'Pemula', into: 0, span: 100, streak: 0 };
  const xpRow = `<div class="xp" title="Fokus +20 · Sholat +10 · Regang +8 · Minum +3 · Tugas +4"><b>Lv ${X.level}</b><span class="xt">${esc(X.title)}</span><div class="xpb"><i style="width:${Math.max(3, Math.round((X.into / X.span) * 100))}%"></i></div><em>${X.into}/${X.span} XP${X.streak > 1 ? ` · 🔥${X.streak}` : ''}</em><button class="wardrobe" data-go="wardrobe" title="Lemari aksesori">👑</button></div>`;
  const ne = S.nextEvent;
  const evRow = `<button class="evrow" data-go="agenda">${ne ? `📅 <b>${esc(ne.time.replace(':', '.'))}</b> ${esc(ne.title)}${ne.today ? '' : ' <em>(besok+)</em>'}` : '📅 Tambah jadwal pengingat'}</button>`;
  const spPrefix = dkey(nowD.getFullYear(), nowD.getMonth(), 1).slice(0, 7), spTotal = (S.expenses || []).filter((e) => e.date.startsWith(spPrefix)).reduce((a, e) => a + e.amount, 0);
  const spRow = `<button class="evrow" data-go="spend">💸 Pengeluaran ${MONTHS[nowD.getMonth()]}: <b>${rp(spTotal)}</b></button>`;
  return header() + `<div class="home">${banner}${xpRow}${evRow}${spRow}
    <div class="hero" data-go="focus">
      <div class="ring">${ring(f, 42)}<b>${mmss(f.remaining)}</b></div>
      <div class="hero-t"><div class="eyebrow">${f.mode === 'break' ? 'ISTIRAHAT' : 'FOKUS'}</div>
        <strong>${f.mode === 'break' ? `Setelah sesi ${f.session}` : `Sesi ${f.session} dari ${f.sessions}`}</strong>
        <div class="dots">${sessionDots(f)}</div></div>
      <button class="play" data-act="focus:toggle" aria-label="Mulai atau jeda">${f.running ? ICON.pause : ICON.play}</button>
    </div>
    <div class="duo">
      ${tile('t-water', 'water', '💧', `${w.count}<span style="font-size:15px;color:var(--ink2)">/${w.goal}</span>`, 'gelas hari ini',
        `<button class="plus" data-act="water:add" data-n="1" aria-label="Tambah segelas">+</button>`)}
      ${tile('t-mag', 'maghrib', PRAYER_ICON[np.id] || '🕌', np.time, `${np.name}${np.tomorrow ? ' besok' : ''} · ${cdShort(np.ts - Date.now())}`)}
    </div>
    <div class="trio">
      ${tile('t-task', 'tasks', '✅', `${done}/${S.tasks.length}`, S.tasks.length ? (left ? `${left} belum` : 'selesai semua') : 'tugas')}
      ${tile('t-note', 'notes', '📝', S.notes.length, pinned ? `catatan · ${pinned} ditempel` : 'catatan')}
      ${tile('t-clip', 'clips', '📋', S.clips.length, S.clips.length ? `terakhir ${ago(S.clips[0].ts)}` : 'clipboard')}
    </div>
    <button class="cheer" data-act="cheer">💪 Semangatin aku!</button>
    <div class="meet"><div class="ic">🤫</div>
      <div><b>Mode meeting</b><span>${S.meeting ? PN() + ' tidur, pengingat ditahan' : PN() + ' siap ngingetin'}</span></div>
      <button class="switch ${S.meeting ? 'on' : ''}" data-act="meeting:set" data-on="${!S.meeting}" aria-label="Mode meeting"><i></i></button></div>
  </div>`;
}

function vFocus() {
  const f = S.focus;
  const lbl = f.mode === 'break' ? `Istirahat setelah sesi ${f.session}` : `Sesi ${f.session} dari ${f.sessions}`;
  return header(f.mode === 'break' ? 'Istirahat' : 'Fokus', 'Pomodoro 25 / 5 menit') + `<div class="body">
    <div class="bigring">${ring(f, 44)}<b>${mmss(f.remaining)}</b></div><div class="cap">${lbl}</div>
    <div class="row center gap">
      <button class="btn pri" data-act="focus:toggle">${f.running ? 'Jeda' : 'Mulai'}</button>
      <button class="btn" data-act="focus:reset">Reset</button>
      <button class="btn" data-act="focus:skip">Lewati</button>
    </div>
    <div class="info">${PN()} akan mengingatkan saat sesi selesai. Timer berhenti jika aplikasi ditutup.</div></div>`;
}

function vTasks() {
  const items = S.tasks.map((t) => `<div class="item ${t.done ? 'done' : ''}">
    <button class="chk ${t.done ? 'on' : ''}" data-act="task:toggle" data-id="${t.id}">${t.done ? ICON.check : ''}</button>
    <div class="t">${esc(t.text)}</div><button class="mini" data-act="task:delete" data-id="${t.id}">Hapus</button></div>`).join('');
  const hasDone = S.tasks.some((t) => t.done);
  return header('Tugas', `${S.tasks.filter((t) => t.done).length} dari ${S.tasks.length} selesai`) + `<div class="body">
    <div class="row"><input type="text" id="draft" maxlength="200" placeholder="Tambah tugas, tekan Enter"><button class="btn pri" data-add="task:add">Tambah</button></div>
    ${items || '<div class="empty">Belum ada tugas.</div>'}
    ${hasDone ? '<div class="row center gap"><button class="btn" data-act="task:clearDone">Hapus yang selesai</button></div>' : ''}</div>`;
}

function vWater() {
  const w = S.water, st = S.settings;
  const g = Array.from({ length: w.goal }, (_, i) => `<div class="glass ${i < w.count ? 'on' : ''}"></div>`).join('');
  return header('Minum', 'Target harian') + `<div class="body">
    <div class="big">${w.count}/${w.goal}</div><div class="cap">gelas hari ini</div>
    <div class="glasses">${g}</div>
    <div class="row center"><button class="btn" data-act="water:add" data-n="-1">− 1</button>
      <button class="btn blue" data-act="water:add" data-n="1">+ 1 gelas</button></div>
    <div class="info">${PN()} mengingatkan minum tiap ${st.waterIntervalMin} menit (${pad(st.waterFromHour)}.00–${pad(st.waterToHour)}.00) selama target belum tercapai. Ubah waktunya di Pengaturan (ikon gear).</div></div>`;
}

function vMaghrib() {
  const m = S.maghrib, next = S.prayers.find((p) => p.ts > Date.now());
  const rows = S.prayers.map((p) => `<div class="set ${next && next.id === p.id ? 'next' : ''}"><span>${p.name}<small>${p.time}${next && next.id === p.id ? ' · berikutnya' : ''}</small></span>
    <button class="switch ${p.enabled ? 'on' : ''}" data-prayer="${p.id}" data-value="${!p.enabled}" aria-label="Ingatkan ${p.name}"><i></i></button></div>`).join('');
  return header('Waktu sholat', m.place) + `<div class="body">
    <div class="cap">Semua waktu sholat diingatkan secara bawaan. Matikan tombol di kanan untuk waktu yang tidak perlu.</div>
    ${rows}
    <div class="info">Dihitung offline untuk wilayah ${esc(m.place)} (metode mirip Kemenag, sudah +2 menit ihtiyat). Bisa berbeda 1–2 menit dari jadwal resmi. Untuk kota lain, ubah <b>LOCATION</b> di <b>src/main.js</b>.</div></div>`;
}

function vNotes() {
  const list = [...S.notes].sort((a, b) => (b.pinned - a.pinned) || (b.ts - a.ts));
  const hexOf = (id) => (S.noteColors.find((c) => c.id === id) || S.noteColors[0]).hex;
  const swatches = (attrs, selected) => S.noteColors.map((c) =>
    `<button class="sw ${c.id === selected ? 'sel' : ''}" style="background:${c.hex}" title="${c.name}" ${attrs(c.id)}></button>`).join('');
  const items = list.map((n) => `<div class="item note" style="background:${hexOf(n.color)}">
    ${editing === n.id
      ? `<div class="t"><textarea id="editbox" rows="3" maxlength="1000">${esc(editText != null ? editText : n.text)}</textarea>
         <div class="row" style="margin-top:6px"><button class="btn pri" data-savenote="${n.id}">Simpan</button><button class="btn" data-canceledit>Batal</button></div></div>`
      : `<div class="t">${esc(n.text)}</div>`}
    <div class="acts">${n.pinned ? '<span class="tag">DITEMPEL</span>' : '<span style="margin-right:auto"></span>'}
      <button class="mini" data-act="note:pin" data-id="${n.id}">${n.pinned ? 'Lepas' : 'Tempel'}</button>
      <button class="mini" data-togglecolor="${n.id}">Warna</button>
      <button class="mini" data-edit="${n.id}">Ubah</button>
      <button class="mini" data-act="note:delete" data-id="${n.id}">Hapus</button></div>
    ${colorOpen === n.id ? `<div class="swrow">${swatches((id) => `data-act="note:color" data-id="${n.id}" data-color="${id}"`, n.color)}</div>` : ''}
  </div>`).join('');
  return header('Catatan', `${S.notes.length} catatan · ${S.notes.filter((n) => n.pinned).length} ditempel`) + `<div class="body">
    <textarea id="draft" rows="3" maxlength="1000" placeholder="Tulis catatan… (Ctrl+Enter untuk simpan)"></textarea>
    <div class="swrow"><span class="lbl">Warna</span>${swatches((id) => `data-pickcolor="${id}"`, noteColor)}</div>
    <div class="row gap" style="margin-top:8px"><button class="btn pri" data-add="note:add">Simpan catatan</button></div>
    <div class="cap" style="margin-top:10px;text-align:left">Tombol <b>Tempel</b> menaruh catatan sebagai kertas kecil di desktop.</div>
    ${items || '<div class="empty">Belum ada catatan.</div>'}</div>`;
}

function vClips() {
  const items = S.clips.map((c) => `<div class="item clip"><div class="t">${esc(c.text.length > 220 ? c.text.slice(0, 220) + '…' : c.text)}</div>
    <div style="display:flex;flex-direction:column"><button class="mini" data-act="clip:copy" data-id="${c.id}">Salin</button>
    <button class="mini" data-act="clip:delete" data-id="${c.id}">Hapus</button></div></div>`).join('');
  return header('Clipboard', 'Riwayat salinan teks (hanya di memori)') + `<div class="body">
    ${S.clips.length ? '<div class="row center"><button class="btn red" data-act="clip:clear">Hapus semua</button></div>' : ''}
    ${items || '<div class="empty">Belum ada teks yang disalin.<br>Salin teks di aplikasi mana pun.</div>'}</div>`;
}

// ---- Pembaruan aplikasi (v1.7) ----
function vUpdate() {
  const u = S.update || { state: 'disabled', note: '' }, st = S.settings;
  const hhmm = (t) => { const d = new Date(t); return `${pad(d.getHours())}.${pad(d.getMinutes())}`; };
  let line, btn = '';
  switch (u.state) {
    case 'disabled': line = esc(u.note || 'Pembaruan otomatis tidak aktif.'); break;
    case 'checking': line = 'Mengecek pembaruan…'; break;
    case 'downloading': line = `Mengunduh v${esc(u.version)}… ${u.percent}%`; break;
    case 'ready': line = `<b>v${esc(u.version)}</b> siap dipasang`; btn = '<button class="btn pri" data-act="update:install">Pasang &amp; mulai ulang</button>'; break;
    case 'error': line = `Gagal mengecek: ${esc(u.error)}`; btn = '<button class="btn" data-act="update:check">Coba lagi</button>'; break;
    default: line = `Sudah versi terbaru ✓${u.checkedAt ? ` · dicek ${hhmm(u.checkedAt)}` : ''}`; btn = '<button class="btn" data-act="update:check">Cek sekarang</button>';
  }
  const auto = u.state === 'disabled' ? '' : `<div class="set" style="padding-top:8px"><span>Cek otomatis<small>Tiap 6 jam, diunduh di latar belakang</small></span>${sw('autoUpdateCheck', st.autoUpdateCheck !== false)}</div>`;
  return `<div class="sec"><span class="lbl">Pembaruan · v${esc(S.version || '')}</span><div class="updbox"><div class="updline">${line}</div>${btn}</div>${auto}</div>`;
}
// ---- Agenda / jadwal (v1.7) ----
const REP_LABEL = { none: 'Sekali', daily: 'Setiap hari', weekdays: 'Hari kerja (Sen-Jum)', weekly: 'Tiap minggu' };
const DOW = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
function vAgenda() {
  const now = new Date(), pad2 = (n) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const nextHour = `${pad2((now.getHours() + 1) % 24)}:00`;
  const lead = S.settings.eventLeadMin || 10;
  const fmtDay = (t) => { const d = new Date(t), k = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; return k === today ? 'Hari ini' : `${DOW[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}`; };
  const items = (S.events || []).map((e) => `<div class="item evt"><div class="t"><b>${esc(e.time.replace(':', '.'))}</b> ${esc(e.title)}
      <small class="evs">${e.repeat === 'weekly' ? 'Tiap ' + DOW[e.dow] : esc(REP_LABEL[e.repeat] || '')}${e.next ? ' · berikutnya ' + fmtDay(e.next) : ' · selesai'}</small></div>
      <button class="mini" data-act="event:delete" data-id="${e.id}">Hapus</button></div>`).join('');
  return header('Agenda', 'Jadwal yang diingatkan') + `<div class="body">
    <div class="evform">
      <input type="text" id="evtitle" maxlength="80" placeholder="Apa jadwalnya? mis. Rapat tim">
      <div class="row wrap" style="margin-top:8px"><input type="time" id="evtime" value="${nextHour}"><input type="date" id="evdate" value="${today}">
        <select id="evrep">${Object.entries(REP_LABEL).map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
      <div class="row" style="margin-top:8px"><button class="btn pri" data-addevent>Tambah jadwal</button></div>
      <small class="cap" style="display:block;text-align:left;margin-top:6px">Tanggal dipakai untuk jadwal sekali (dan hari untuk "Tiap minggu").</small>
    </div>
    <div class="set" style="padding-top:6px"><span>Ingatkan sebelum<small>${PN()} datang lebih awal</small></span>
      <select data-sel="eventLeadMin">${[5, 10, 15, 30, 60].map((n) => `<option value="${n}" ${n === lead ? 'selected' : ''}>${n} menit</option>`).join('')}</select></div>
    ${items || '<div class="empty">Belum ada jadwal.<br>Tambahkan di atas, ' + PN() + ' akan mengingatkan.</div>'}</div>`;
}

// ---- Lemari aksesori (v1.7) ----
function vWardrobe() {
  const X = S.xp || { level: 1 };
  if (!S.accSupported) return header('Lemari', 'Aksesori') + `<div class="body"><div class="empty">${PN()} belum punya aksesori.<br>Coba karakter Naga, Phoenix, Serigala, atau Robot.</div></div>`;
  const card = (a) => `<button class="acard ${a.id === S.accEquipped ? 'on' : ''} ${a.unlocked ? '' : 'lock'}" ${a.unlocked ? `data-acc="${a.id}"` : 'disabled'}>
    <div class="athumb"><img src="../assets/characters/${esc(S.character)}/acc/${a.id}.png" alt="">${a.unlocked ? '' : '<span class="alock">🔒</span>'}</div>
    <b>${esc(a.name)}</b><small>${a.id === S.accEquipped ? 'Dipakai' : (a.unlocked ? 'Pakai' : `Level ${a.level}`)}</small></button>`;
  const none = `<button class="acard ${S.accEquipped ? '' : 'on'}" data-acc=""><div class="athumb"><span class="anone">✕</span></div><b>Polos</b><small>${S.accEquipped ? 'Lepas' : 'Dipakai'}</small></button>`;
  return header('Lemari', `Level kamu: ${X.level} · aksesori terbuka makin tinggi level`) + `<div class="body"><div class="agrid">${none}${(S.accessories || []).map(card).join('')}</div>
    <div class="cap" style="margin-top:10px">Naikkan level dengan fokus, minum, sholat, regangan, dan menyelesaikan tugas.</div></div>`;
}
const sw = (key, on) => `<button class="switch ${on ? 'on' : ''}" data-set="${key}" data-value="${!on}"><i></i></button>`;
function vSettings() {
  const st = S.settings;
  const hours = (sel) => Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === sel ? 'selected' : ''}>${pad(h)}.00</option>`).join('');
  const chips = [30, 45, 60, 90, 120].map((n) => `<button class="chip ${st.waterIntervalMin === n ? 'on' : ''}" data-setn="waterIntervalMin" data-v="${n}">${n} mnt</button>`).join('');
  const seg = (key, opts, cur) => `<div class="seg">${opts.map(([v, l]) => `<button class="${cur === v ? 'on' : ''}" data-setv="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
  return header('Pengaturan', `${PN()} jalan ke tengah layar saat mengingatkan`) + `<div class="body">
    <div class="field"><label for="namebox">Nama kamu</label>
      <div class="row"><input type="text" id="namebox" maxlength="24" placeholder="Ketik namamu…" value="${esc(st.userName || '')}"><button class="btn pri" data-savename>Simpan</button></div>
      <small>${PN()} akan menyebut namamu di setiap pengingat.</small></div>
    <div class="field"><label>Karakter</label>
      ${(S.characters || []).map((c) => { const on = c.id === S.character; return `<div class="charcard ${on ? 'on' : ''}">
        <div class="cav" style="background-image:url(${c.avatar})"></div>
        <div class="cinfo"><div class="chead"><b>${esc(c.label)}</b>${on ? '<span class="cnow">Dipakai</span>' : `<button class="chip" data-selchar="${c.id}">Pakai</button>`}</div>
          <div class="row"><input type="text" id="pn-${c.id}" maxlength="16" placeholder="${esc(c.defaultName)}" value="${esc(c.name)}"><button class="mini" data-savepn="${c.id}">Simpan</button></div></div></div>`; }).join('')}
      <small>Tiap karakter punya nama sendiri. Kosongkan nama untuk kembali ke nama bawaan.</small></div>
    <div class="set"><span>Karakter utama tampil<small>Matikan agar hanya teman yang bermain di layar (pengingat jadi notifikasi Windows)</small></span><button class="switch ${S.mainVisible ? 'on' : ''}" data-act="main:set" data-on="${!S.mainVisible}" aria-label="Tampilkan karakter utama"><i></i></button></div>
    <div class="field"><label>Teman di desktop (maks. ${S.compMax || 5})</label>
      <div class="chips">${(S.characters || []).map((c) => `<button class="chip ${(S.companions || []).includes(c.id) ? 'on' : ''}" data-act="comp:toggle" data-id="${c.id}">${esc(c.label)}</button>`).join('')}</div>
      <small>Teman mondar-mandir pelan di tepi layar, tidak bisa diklik (tidak mengganggu), kadang tidur, dan menyapa ${PN()} saat berpapasan. Tiap teman memakai ± 60 MB memori. Pengingat tetap oleh ${PN()}.</small></div>
    <div class="sec"><span class="lbl">Tampilan</span>${seg('theme', [['dark', 'Gelap'], ['light', 'Cerah'], ['auto', 'Otomatis']], st.theme)}</div>
    <div class="sec"><span class="lbl">Warna latar</span><div class="chips">${[['default', 'Bawaan', 'linear-gradient(135deg,#ffb6d1,#432a63)'], ['ungu', 'Ungu muda', '#e2d2fa'], ['coklat', 'Coklat muda', '#e8d2b4'], ['putih', 'Putih', '#ffffff'], ['hitam', 'Hitam', '#111114'],
      ['langit', 'Biru langit', '#8fc3f5'], ['navy', 'Navy', '#1d3c6e'], ['army', 'Army', '#3d5f2c'], ['baja', 'Baja', '#4a5866'], ['marun', 'Marun', '#7a2a2c']]
      .map(([v, l, c]) => `<button class="chip ${(st.bg || 'default') === v ? 'on' : ''}" data-setv="bg" data-v="${v}"><i class="bgdot" style="background:${c}"></i>${l}</button>`).join('')}</div></div>
    <div class="sec"><div class="set" style="padding-top:4px"><span>Pengingat minum<small>Tiap ${st.waterIntervalMin} menit, ${pad(st.waterFromHour)}.00–${pad(st.waterToHour)}.00</small></span>${sw('remindWater', st.remindWater)}</div>
      <div class="chips">${chips}</div>
      <div class="row wrap" style="margin-top:8px"><input type="number" id="waterint" min="1" max="720" value="${st.waterIntervalMin}"><span class="cap">menit</span>
        <button class="btn" data-saveint>Atur</button><button class="mini" data-setn="waterIntervalMin" data-v="60">Default 60</button></div>
      <div class="row wrap" style="margin-top:10px"><span class="cap">Jam aktif (minum &amp; berdiri):</span><select data-sel="waterFromHour">${hours(st.waterFromHour)}</select>
        <span class="cap">sampai</span><select data-sel="waterToHour">${hours(st.waterToHour)}</select></div></div>
    <div class="sec"><div class="set" style="padding-top:4px"><span>Berdiri &amp; regangan 🧘<small>Tiap ${st.stretchIntervalMin} menit · ${PN()} ngambek kalau kamu menolak 😤</small></span>${sw('remindStretch', st.remindStretch)}</div>
      <div class="chips">${[15, 30, 45, 60].map((n) => `<button class="chip ${st.stretchIntervalMin === n ? 'on' : ''}" data-setn="stretchIntervalMin" data-v="${n}">${n} mnt</button>`).join('')}</div>
      <div class="row wrap" style="margin-top:8px"><input type="number" id="stretchint" min="1" max="720" value="${st.stretchIntervalMin}"><span class="cap">menit</span>
        <button class="btn" data-savestretch>Atur</button><button class="mini" data-setn="stretchIntervalMin" data-v="30">Default 30</button></div></div>
    <div class="set"><span>Fokus & istirahat<small>Saat sesi pomodoro selesai</small></span>${sw('remindFocus', st.remindFocus)}</div>
    <div class="set"><span>Catatan tempel di atas<small>Selalu tampil di atas jendela lain</small></span>${sw('stickyOnTop', st.stickyOnTop)}</div>
    <div class="set"><span>Jalan otomatis saat laptop menyala<small>${S.packaged ? 'Mpuy langsung aktif setelah Windows login' : 'Berlaku setelah aplikasi di-install (.exe)'}</small></span>${sw('autoStart', st.autoStart)}</div>
    <div class="set"><span>Sapaan saat menyala<small>Selamat pagi/siang/sore/malam + semangat kerja</small></span>${sw('greetOnStart', st.greetOnStart)}</div>
    <div class="field"><label for="citysel">Kota untuk waktu sholat</label>
      <select data-selstr="city" id="citysel">${(S.cities || []).map((c) => `<option value="${c.id}" ${c.id === (st.city || 'jakarta') ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <small>Dihitung offline dari koordinat kota (metode Kemenag RI).</small></div>
    <div class="set"><span>Pengingat sholat<small>Semua menyala bawaan; matikan yang tidak perlu</small></span><button class="btn" data-go="maghrib">Atur</button></div>
    <div class="set"><span>Pintasan keyboard<small>Ctrl+Alt+P panel · N catatan cepat · H sembunyikan/tampilkan · M mode meeting · F fokus mulai/jeda</small></span>${sw('shortcutsOn', st.shortcutsOn !== false)}</div>
    ${vUpdate()}
    <div class="row center gap"><button class="btn blue" data-act="test:remind">Tes minum</button><button class="btn" data-act="test:prayer">Tes sholat</button><button class="btn" data-act="test:stretch">Tes berdiri</button><button class="btn" data-act="test:greet">Tes sapaan</button></div>
    <div class="verfoot">Desktop Pet <b>v${esc(S.version || '')}</b> · ${S.packaged ? 'terpasang' : 'mode pengembangan'}</div></div>`;
}

// ---- Kalender pengeluaran (v1.8) ----
const CATS = { makan: ['🍜', 'Makan'], transport: ['🚌', 'Transport'], belanja: ['🛍️', 'Belanja'], tagihan: ['🧾', 'Tagihan'], lain: ['📦', 'Lain'] };
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const rp = (n) => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const rpShort = (n) => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.', ',') + 'jt' : n >= 1000 ? Math.round(n / 1000) + 'rb' : String(n);
const dkey = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const nowD = new Date();
let spendYM = { y: nowD.getFullYear(), m: nowD.getMonth() };   // bulan yang ditampilkan
let spendDay = dkey(nowD.getFullYear(), nowD.getMonth(), nowD.getDate());   // hari yang dipilih
let spendCat = 'makan';
function parseRp(t) {                       // "25000", "25.000", "25rb", "25k", "1,5jt"
  let s = String(t || '').toLowerCase().replace(/rp/g, '').replace(/\s/g, ''), mult = 1;
  if (/(jt|juta)$/.test(s)) { mult = 1e6; s = s.replace(/(jt|juta)$/, ''); }
  else if (/(rb|k|ribu)$/.test(s)) { mult = 1e3; s = s.replace(/(rb|ribu|k)$/, ''); }
  if (mult > 1) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/[.,]/g, '');
  const n = Number(s) * mult;
  return Number.isFinite(n) ? Math.round(n) : 0;
}
function vSpend() {
  const { y, m } = spendYM, ex = S.expenses || [];
  const prefix = dkey(y, m, 1).slice(0, 7), days = new Date(y, m + 1, 0).getDate(), first = new Date(y, m, 1).getDay();
  const inMonth = ex.filter((e) => e.date.startsWith(prefix)), byDay = {}, byCat = {};
  let total = 0;
  for (const e of inMonth) { byDay[e.date] = (byDay[e.date] || 0) + e.amount; byCat[e.cat] = (byCat[e.cat] || 0) + e.amount; total += e.amount; }
  const tk = dkey(nowD.getFullYear(), nowD.getMonth(), nowD.getDate());
  const isCur = y === nowD.getFullYear() && m === nowD.getMonth();
  const elapsed = isCur ? nowD.getDate() : days;                       // rata-rata dihitung sampai hari ini bila bulan berjalan
  const maxDay = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0];
  const max = maxDay ? maxDay[1] : 0;
  let cells = '<i></i>'.repeat(first);
  for (let d = 1; d <= days; d++) {
    const k = dkey(y, m, d), v = byDay[k] || 0, heat = v && max ? Math.max(.18, v / max) : 0;
    cells += `<button class="cal-d ${k === spendDay ? 'sel' : ''} ${k === tk ? 'today' : ''}" data-spday="${k}" style="${v ? `--h:${heat.toFixed(2)}` : ''}"><b>${d}</b>${v ? `<small>${rpShort(v)}</small>` : ''}</button>`;
  }
  const dayItems = ex.filter((e) => e.date === spendDay);
  const [sy, sm, sd] = spendDay.split('-').map(Number);
  const dayTotal = dayItems.reduce((a, e) => a + e.amount, 0);
  const list = dayItems.map((e) => `<div class="item"><div class="t">${CATS[e.cat] ? CATS[e.cat][0] : '📦'} <b>${rp(e.amount)}</b>${e.note ? ' · ' + esc(e.note) : ''}</div>
      <button class="mini" data-act="spend:delete" data-id="${e.id}">Hapus</button></div>`).join('');
  const catRows = Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) =>
    `<div class="cat-r"><span>${(CATS[c] || CATS.lain)[0]} ${(CATS[c] || CATS.lain)[1]}</span><i><u style="width:${Math.max(4, Math.round(v / total * 100))}%"></u></i><b>${Math.round(v / total * 100)}%</b><em>${rp(v)}</em></div>`).join('');
  return header('Pengeluaran', 'Kalender harian') + `<div class="body">
    <div class="spend-sum"><div class="ym"><button class="ib sm" data-spmove="-1" title="Bulan sebelumnya">${ICON.back}</button>
      <b>${MONTHS[m]} ${y}</b><button class="ib sm flip" data-spmove="1" title="Bulan berikutnya">${ICON.back}</button></div>
      <div class="big">${rp(total)}</div>
      <small>${inMonth.length ? `${inMonth.length} catatan · rata-rata ${rp(total / elapsed)}/hari${maxDay ? ` · terboros tgl ${Number(maxDay[0].slice(8))} (${rp(maxDay[1])})` : ''}` : 'Belum ada catatan bulan ini'}</small></div>
    <div class="cal-h">${['M', 'S', 'S', 'R', 'K', 'J', 'S'].map((x) => `<span>${x}</span>`).join('')}</div>
    <div class="cal">${cells}</div>
    <div class="evform"><div class="lbl2">${sd} ${MONTHS[sm - 1]} ${sy} · ${rp(dayTotal)}</div>
      <div class="chips">${Object.entries(CATS).map(([id, [ic, nm]]) => `<button class="chip ${spendCat === id ? 'on' : ''}" data-spcat="${id}">${ic} ${nm}</button>`).join('')}</div>
      <div class="row" style="margin-top:8px"><input type="text" id="spamt" inputmode="numeric" maxlength="14" placeholder="Jumlah, mis. 25000 / 25rb">
        <input type="text" id="spnote" maxlength="60" placeholder="Untuk apa? (opsional)"></div>
      <div class="row" style="margin-top:8px"><button class="btn pri" data-addspend>Catat pengeluaran</button></div></div>
    ${list || '<div class="empty" style="padding:10px 0">Belum ada pengeluaran di tanggal ini.</div>'}
    ${total ? `<div class="sec"><span class="lbl">Rincian ${MONTHS[m]}</span>${catRows}</div>` : ''}</div>`;
}

const VIEWS = { spend: vSpend, agenda: vAgenda, wardrobe: vWardrobe, home: vHome, focus: vFocus, tasks: vTasks, water: vWater, maghrib: vMaghrib, notes: vNotes, clips: vClips, settings: vSettings };
const TYPING = new Set(['tasks', 'notes']);

function applyTheme() { if (S) { document.documentElement.dataset.theme = S.theme; document.documentElement.dataset.bg = (S.settings && S.settings.bg) || 'default'; } }
let lastView = null;                                   // tampilan yang terakhir digambar: posisi gulir hanya dipertahankan jika tampilannya sama
function render(focusInput) {
  if (!S) return;
  applyTheme();
  const scroller = () => app.querySelector('.body, .home');
  const keep = (lastView === view && scroller()) ? scroller().scrollTop : 0;   // klik tombol menggambar ulang isi; jangan lompat ke atas
  app.innerHTML = VIEWS[view]();
  lastView = view;
  if (keep && scroller()) scroller().scrollTop = keep;
  const d = document.getElementById('draft');
  if (d) { d.value = draft; if (focusInput) { d.focus(); d.setSelectionRange(d.value.length, d.value.length); } }
}
// Perbarui DOM seperlunya (tanpa mengganti elemen) agar klik tidak hilang saat timer berjalan
function sync(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { a.replaceWith(b.cloneNode(true)); return; }
  if (a.nodeType === 3) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  for (const at of [...a.attributes]) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
  for (const at of [...b.attributes]) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
  const ac = [...a.childNodes], bc = [...b.childNodes];
  if (ac.length !== bc.length) { a.replaceChildren(...bc.map((n) => n.cloneNode(true))); return; }
  ac.forEach((n, i) => sync(n, bc[i]));
}
function patch() {
  if (!S) return;
  const t = document.createElement('div');
  t.innerHTML = VIEWS[view]();
  const ac = [...app.childNodes], bc = [...t.childNodes];
  if (ac.length !== bc.length) return render();
  ac.forEach((n, i) => sync(n, bc[i]));
}
function goto(v) { view = v; draft = ''; editing = null; editText = null; colorOpen = null; render(TYPING.has(v)); }

// ---------- event ----------
const setKey = async (key, value) => { S = await api.act('settings:set', { key, value }); render(); };
app.addEventListener('click', async (e) => {
  const t = e.target.closest('button, [data-go]'); if (!t) return;
  const d = t.dataset;
  if (t.hasAttribute('data-close')) return api.closePanel();
  if (d.go) return goto(d.go);
  if (t.hasAttribute('data-savename')) {
    const v = (document.getElementById('namebox').value || '').trim(); if (!v) return;
    return setKey('userName', v);
  }
  if (t.hasAttribute('data-addevent')) {
    const title = (document.getElementById('evtitle').value || '').trim(); if (!title) { document.getElementById('evtitle').focus(); return; }
    S = await api.act('event:add', { title, time: document.getElementById('evtime').value, date: document.getElementById('evdate').value, repeat: document.getElementById('evrep').value });
    return render();
  }
  if (d.spday) { spendDay = d.spday; return render(); }
  if (d.spcat) {
    const a = document.getElementById('spamt'), n = document.getElementById('spnote'), va = a ? a.value : '', vn = n ? n.value : '';
    spendCat = d.spcat; render();
    document.getElementById('spamt').value = va; document.getElementById('spnote').value = vn; return;
  }
  if (d.spmove) {
    const dt = new Date(spendYM.y, spendYM.m + Number(d.spmove), 1); spendYM = { y: dt.getFullYear(), m: dt.getMonth() };
    const cur = dt.getFullYear() === nowD.getFullYear() && dt.getMonth() === nowD.getMonth();
    spendDay = dkey(dt.getFullYear(), dt.getMonth(), cur ? nowD.getDate() : 1); return render();
  }
  if (t.hasAttribute('data-addspend')) {
    const amt = parseRp(document.getElementById('spamt').value); if (!amt) { document.getElementById('spamt').focus(); return; }
    S = await api.act('spend:add', { amount: amt, date: spendDay, note: document.getElementById('spnote').value, cat: spendCat });
    return render();
  }
  if (d.acc !== undefined) { S = await api.act('acc:set', { id: d.acc }); return render(); }
  if (d.selchar) { S = await api.act('pet:character', { id: d.selchar }); return render(); }
  if (d.savepn) { S = await api.act('pet:name', { id: d.savepn, name: (document.getElementById('pn-' + d.savepn).value || '').trim() }); return render(); }
  if (t.hasAttribute('data-savestretch')) {
    const v = Number(document.getElementById('stretchint').value); if (!Number.isFinite(v) || v < 1) return;
    return setKey('stretchIntervalMin', v);
  }
  if (t.hasAttribute('data-saveint')) {
    const v = Number(document.getElementById('waterint').value); if (!Number.isFinite(v) || v < 1) return;
    return setKey('waterIntervalMin', v);
  }
  if (d.setv) return setKey(d.setv, d.v);
  if (d.setn) return setKey(d.setn, Number(d.v));
  if (d.set) return setKey(d.set, d.value === 'true');
  if (d.prayer) { S = await api.act('prayer:set', { id: d.prayer, on: d.value === 'true' }); return render(); }
  if (d.pickcolor) { noteColor = d.pickcolor; return render(true); }
  if (d.togglecolor) { colorOpen = colorOpen === d.togglecolor ? null : d.togglecolor; return render(); }
  if (d.edit) { editing = d.edit; editText = null; return render(); }
  if (t.hasAttribute('data-canceledit')) { editing = null; editText = null; return render(); }
  if (d.savenote) {
    const text = document.getElementById('editbox').value.trim();
    editing = null; editText = null;
    S = await api.act('note:edit', { id: d.savenote, text }); return render();
  }
  if (d.add) {
    const text = draft.trim(); if (!text) return;
    draft = ''; S = await api.act(d.add, { text, color: noteColor }); return render(true);
  }
  if (d.act) {
    const p = { id: d.id, color: d.color, n: d.n ? Number(d.n) : undefined, on: d.on === 'true' };
    S = await api.act(d.act, p); render();
  }
});
app.addEventListener('change', async (e) => {
  const ss = e.target.closest('select[data-selstr]');                       // pilihan bernilai teks (mis. kota)
  if (ss) { setKey(ss.dataset.selstr, ss.value); return; }
  const sel = e.target.closest('select[data-sel]'); if (!sel) return;
  setKey(sel.dataset.sel, Number(sel.value));
});
app.addEventListener('input', (e) => { if (e.target.id === 'draft') draft = e.target.value; else if (e.target.id === 'editbox') editText = e.target.value; });
app.addEventListener('keydown', (e) => {
  if (e.target.id === 'stretchint' && e.key === 'Enter') { e.preventDefault(); app.querySelector('[data-savestretch]').click(); return; }
  if (e.target.id === 'waterint' && e.key === 'Enter') { e.preventDefault(); app.querySelector('[data-saveint]').click(); return; }
  if ((e.target.id || '').startsWith('pn-') && e.key === 'Enter') { e.preventDefault(); const b = app.querySelector(`[data-savepn="${e.target.id.slice(3)}"]`); if (b) b.click(); return; }
  if ((e.target.id === 'spamt' || e.target.id === 'spnote') && e.key === 'Enter') { e.preventDefault(); app.querySelector('[data-addspend]').click(); return; }
  if (e.target.id === 'namebox' && e.key === 'Enter') { e.preventDefault(); app.querySelector('[data-savename]').click(); return; }
  if (e.target.id !== 'draft') return;
  const btn = app.querySelector('[data-add]');
  if (!btn) return;
  if ((e.key === 'Enter' && e.target.tagName === 'INPUT') || (e.key === 'Enter' && e.ctrlKey)) { e.preventDefault(); btn.click(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.closePanel(); });

// Ada tulisan yang belum disimpan? Panel yang tertutup (mis. klik ke jendela lain) dibuka kembali di tempat yang sama, tulisan tetap ada.
const hasUnsaved = () => TYPING.has(view) && (!!draft.trim() || (editing && editText != null));
api.onOpen((d) => {
  const keep = !d.view && hasUnsaved();
  lastView = null; document.documentElement.style.setProperty('--tail', Math.max(36, Math.min(340, d.tailX - 8)) + 'px');
  if (!keep) { view = (d.view && VIEWS[d.view]) ? d.view : 'home'; draft = ''; editing = null; editText = null; }
  render(TYPING.has(view)); });
api.onState((s) => {
  S = s; applyTheme();
  if (!TYPING.has(view) && view !== 'settings' && view !== 'spend') patch();      // timer & hitung mundur ikut berjalan
});
api.get().then((s) => { S = s; render(); });
