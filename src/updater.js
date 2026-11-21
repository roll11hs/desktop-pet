// Pembaruan otomatis (v1.7) memakai electron-updater.
// Alur: aplikasi mengecek `latest.yml` di server (build.publish di package.json) -> jika ada versi lebih baru, diunduh di latar belakang
// -> karakter menawarkan "Pasang sekarang" (atau otomatis terpasang saat aplikasi ditutup berikutnya).
// Untuk uji di mode pengembangan: set env PET_UPDATE_URL=http://localhost:8080/ (server yang berisi latest.yml + installer).
const fs = require('fs');
const path = require('path');

let autoUpdater = null, hooks = {}, log = () => {};
const st = { enabled: false, state: 'idle', version: '', percent: 0, error: '', checkedAt: 0, note: '' };

function setState(patch) { Object.assign(st, patch); try { hooks.onChange && hooks.onChange(); } catch (_) { /* abaikan */ } }
const getState = () => ({ ...st });

function feedText() {
  try { return fs.readFileSync(path.join(process.resourcesPath, 'app-update.yml'), 'utf8'); } catch (_) { return ''; }
}

function init(app, logFn, h) {
  log = logFn; hooks = h || {};
  const devUrl = process.env.PET_UPDATE_URL || '';
  if (!app.isPackaged && !devUrl) { setState({ state: 'disabled', note: 'Pembaruan hanya aktif pada aplikasi hasil install (.exe).' }); return; }
  if (app.isPackaged && !devUrl) {
    const t = feedText();
    if (!t) { setState({ state: 'disabled', note: 'Server pembaruan belum diatur saat aplikasi dibuat (build.publish di package.json).' }); return; }
    if (/GANTI/i.test(t)) { setState({ state: 'disabled', note: 'Konfigurasi pembaruan masih contoh. Isi build.publish di package.json (username GitHub) lalu build ulang.' }); return; }
  }
  try { autoUpdater = require('electron-updater').autoUpdater; }
  catch (e) { log('updater: modul electron-updater tidak ditemukan', e); setState({ state: 'disabled', note: 'Modul pembaruan tidak ditemukan.' }); return; }
  if (devUrl) { autoUpdater.forceDevUpdateConfig = true; autoUpdater.setFeedURL({ provider: 'generic', url: devUrl }); log('updater: memakai server uji', devUrl); }
  autoUpdater.logger = { info: (...a) => log('updater:', ...a), warn: (...a) => log('updater (warn):', ...a), error: (...a) => log('updater (error):', ...a), debug: () => {} };
  autoUpdater.autoDownload = true;                // unduh diam-diam di latar belakang
  autoUpdater.autoInstallOnAppQuit = true;        // jika pengguna memilih "Nanti", terpasang saat aplikasi ditutup
  autoUpdater.allowPrerelease = false;
  autoUpdater.on('checking-for-update', () => setState({ state: 'checking', error: '' }));
  autoUpdater.on('update-available', (i) => { log('updater: versi baru tersedia', i && i.version); setState({ state: 'downloading', version: (i && i.version) || '', percent: 0 }); });
  autoUpdater.on('update-not-available', () => setState({ state: 'none', checkedAt: Date.now() }));
  autoUpdater.on('download-progress', (p) => setState({ state: 'downloading', percent: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', (i) => {
    log('updater: terunduh', i && i.version);
    setState({ state: 'ready', version: (i && i.version) || st.version, percent: 100, checkedAt: Date.now() });
    try { hooks.onReady && hooks.onReady(i); } catch (e) { log('updater onReady', e); }
  });
  autoUpdater.on('error', (e) => { log('updater: galat', e); setState({ state: 'error', error: String((e && e.message) || e).split('\n')[0].slice(0, 160), checkedAt: Date.now() }); });
  setState({ enabled: true, state: 'idle', note: '' });
}

function check() {
  if (!autoUpdater || st.state === 'checking' || st.state === 'downloading' || st.state === 'ready') return;
  autoUpdater.checkForUpdates().catch((e) => { log('updater: cek gagal', e); setState({ state: 'error', error: String((e && e.message) || e).split('\n')[0].slice(0, 160), checkedAt: Date.now() }); });
}
function install() { if (autoUpdater && st.state === 'ready') autoUpdater.quitAndInstall(true, true); }   // diam-diam, lalu jalankan lagi aplikasinya

module.exports = { init, check, install, getState };
