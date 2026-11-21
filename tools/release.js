// Menyiapkan folder `release/upload` berisi TIGA berkas yang harus diunggah ke server pembaruan:
//   latest.yml, Desktop-Pet-Setup-<versi>.exe, Desktop-Pet-Setup-<versi>.exe.blockmap
// Pakai:  npm run release     (otomatis build + menyiapkan folder). Lalu unggah isi folder `release/upload` ke URL di build.publish.
// PENTING: unggah latest.yml TERAKHIR, supaya pengguna tidak melihat versi baru sebelum installer-nya lengkap.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const rel = path.join(root, 'release'), up = path.join(rel, 'upload');
const v = pkg.version;
const files = ['latest.yml', `Desktop-Pet-Setup-${v}.exe`, `Desktop-Pet-Setup-${v}.exe.blockmap`];
const pub = (pkg.build.publish || [])[0] || {};
const url = pub.provider === 'github' ? `https://github.com/${pub.owner}/${pub.repo}/releases` : (pub.url || '');

const missing = files.filter((f) => !fs.existsSync(path.join(rel, f)));
if (missing.length) { console.error('Berkas belum ada di release/: ' + missing.join(', ') + '\nJalankan build dulu (npm run release).'); process.exit(1); }
const yml = fs.readFileSync(path.join(rel, 'latest.yml'), 'utf8');
if (!new RegExp('^version:\\s*' + v.replace(/\./g, '\\.') + '\\s*$', 'm').test(yml)) { console.error(`latest.yml bukan untuk versi ${v}. Build ulang.`); process.exit(1); }

fs.rmSync(up, { recursive: true, force: true }); fs.mkdirSync(up, { recursive: true });
for (const f of files) fs.copyFileSync(path.join(rel, f), path.join(up, f));
console.log(`\nSiap diunggah (versi ${v}) -> ${up}`);
for (const f of files) console.log(`  - ${f}  (${(fs.statSync(path.join(up, f)).size / 1048576).toFixed(1)} MB)`);
if (pub.provider === 'github') {
  console.log(`\nBuka: ${url}/new   (Draft a new release)`);
  console.log(`  - Tag: v${v}   - Judul: Desktop Pet v${v}   - Seret ketiga berkas di atas ke kotak "Attach binaries"`);
  console.log('  - Pastikan BUKAN "Pre-release" dan BUKAN draft, lalu klik "Publish release".');
} else {
  console.log(`\nUnggah ke: ${url}`);
  console.log('Urutan: .exe dan .blockmap dulu, latest.yml TERAKHIR.');
}
if (/GANTI/i.test(JSON.stringify(pub))) console.log('\nPERINGATAN: build.publish di package.json masih contoh (GANTI-USERNAME-GITHUB). Aplikasi dengan konfigurasi ini tidak akan mengecek pembaruan sampai diisi lalu di-build ulang.');
