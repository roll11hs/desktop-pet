// Jadwal pengingat (v1.7). Fungsi murni (tanpa Electron) supaya mudah diuji.
// Jadwal: { id, title, time:'HH:MM', date:'YYYY-MM-DD', repeat:'none'|'daily'|'weekdays'|'weekly', dow:0-6 (untuk weekly) }
const REPEATS = ['none', 'daily', 'weekdays', 'weekly'];
const REPEAT_LABEL = { none: 'Sekali', daily: 'Setiap hari', weekdays: 'Hari kerja', weekly: 'Tiap minggu' };
const DOW_LABEL = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function at(dayDate, hhmm) { const [h, m] = hhmm.split(':').map(Number); const d = new Date(dayDate); d.setHours(h, m, 0, 0); return d.getTime(); }

// Waktu mulai kejadian pertama yang >= `from` (ms), atau null jika sudah lewat semua.
function nextOccurrence(ev, from) {
  if (ev.repeat === 'none' || !ev.repeat) {
    const t = at(new Date(`${ev.date}T00:00:00`), ev.time);
    return t >= from ? t : null;
  }
  const base = new Date(from); base.setHours(0, 0, 0, 0);
  for (let i = 0; i < 8; i++) {
    const day = new Date(base); day.setDate(base.getDate() + i);
    const dow = day.getDay();
    const ok = ev.repeat === 'daily' || (ev.repeat === 'weekdays' && dow >= 1 && dow <= 5) || (ev.repeat === 'weekly' && dow === ev.dow);
    if (!ok) continue;
    const t = at(day, ev.time);
    if (t >= from) return t;
  }
  return null;
}

// Jadwal yang harus diingatkan sekarang: kejadian mulai dalam `leadMin` menit ke depan (atau baru lewat <= graceMin menit) dan belum pernah diingatkan.
function due(events, now, leadMin, graceMin = 5) {
  const out = [];
  for (const ev of events) {
    const occ = nextOccurrence(ev, now - graceMin * 60000);
    if (occ == null) continue;
    const key = `${ev.id}@${occ}`;
    if (ev.fired === key) continue;
    if (now >= occ - leadMin * 60000) out.push({ ev, occ, key });
  }
  return out;
}

function validate(p) {
  const title = String(p.title || '').trim().slice(0, 80);
  if (!title) return null;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(p.time || ''))) return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(p.date || '')) ? p.date : ymd(new Date());
  const repeat = REPEATS.includes(p.repeat) ? p.repeat : 'none';
  const dow = new Date(`${date}T00:00:00`).getDay();
  return { title, time: p.time, date, repeat, dow };
}

module.exports = { nextOccurrence, due, validate, ymd, REPEATS, REPEAT_LABEL, DOW_LABEL };
