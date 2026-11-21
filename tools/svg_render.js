// Merender semua berkas .svg di sebuah folder menjadi PNG transparan beresolusi tinggi memakai Chromium milik Electron (kurva Bezier mulus, gradien, filter).
// Pakai:  electron tools/svg_render.js <folder-svg> <folder-png> [skala=4]
// Ukuran dasar diambil dari atribut width/height pada <svg>.
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const [inDir, outDir, scaleArg] = process.argv.slice(process.argv.indexOf('--') + 1 > 0 ? process.argv.indexOf('--') + 1 : 2);
const SCALE = Number(scaleArg) || 4;
app.commandLine.appendSwitch('force-device-scale-factor', '1');   // abaikan skala DPI layar: 1 piksel CSS = 1 piksel gambar
app.setPath('userData', require('path').join(require('os').tmpdir(), 'svg-render-profile-' + process.pid));   // profil sementara: tidak mewarisi zoom lama
app.disableHardwareAcceleration();                    // render perangkat lunak: hasil konsisten, tidak butuh GPU
app.on('window-all-closed', () => {});

app.whenReady().then(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const files = fs.readdirSync(inDir).filter((f) => f.endsWith('.svg'));
  for (const f of files) {
    const svg = fs.readFileSync(path.join(inDir, f), 'utf8');
    const m = svg.match(/<svg[^>]*\swidth="(\d+)"[^>]*\sheight="(\d+)"/);
    const W = m ? Number(m[1]) : 540, H = m ? Number(m[2]) : 460;
    const win = new BrowserWindow({ width: W * SCALE, height: H * SCALE, useContentSize: true, show: false, frame: false, transparent: true, backgroundColor: '#00000000', webPreferences: { offscreen: true } });
    const html = `<!doctype html><html><body style="margin:0;background:transparent;overflow:hidden">${svg.replace(/<svg /, `<svg style="width:${W * SCALE}px;height:${H * SCALE}px;display:block" `)}</body></html>`;
    await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    win.webContents.setZoomFactor(1);                    // zoom tersimpan di profil Chromium; paksa 1 supaya tidak terskala ganda
    await new Promise((r) => setTimeout(r, 300));
    const img = await win.webContents.capturePage({ x: 0, y: 0, width: W * SCALE, height: H * SCALE });
    fs.writeFileSync(path.join(outDir, f.replace(/\.svg$/, '.png')), img.toPNG());
    win.destroy();
  }
  console.log('dirender', files.length, 'berkas ->', outDir, `(skala ${SCALE}x)`);
  app.quit();
});
