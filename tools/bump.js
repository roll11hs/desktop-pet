// Menaikkan versi di package.json dan menyiapkan catatan perubahan.
// Pakai:  npm run bump            (patch: 1.7.2 -> 1.7.3)
//         npm run bump -- minor   (minor: 1.7.2 -> 1.8.0)
//         npm run bump -- major
// Lalu isi/ubah catatan di src/changelog.json (4 poin pertama tampil di bubble "Desktop Pet sudah vX" setelah pengguna diperbarui).
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const pkgPath = path.join(root, 'package.json'), clPath = path.join(root, 'src', 'changelog.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const kind = process.argv[2] || 'patch';
let [a, b, c] = pkg.version.split('.').map(Number);
if (kind === 'major') { a++; b = 0; c = 0; } else if (kind === 'minor') { b++; c = 0; } else { c++; }
const next = `${a}.${b}.${c}`;
// ganti hanya baris "version" agar format package.json lainnya tidak berubah
const raw = fs.readFileSync(pkgPath, 'utf8').replace(/("version"\s*:\s*")[^"]+(")/, `$1${next}$2`);
fs.writeFileSync(pkgPath, raw);
const cl = JSON.parse(fs.readFileSync(clPath, 'utf8'));
if (!cl[next]) cl[next] = ['(isi catatan perubahan di src/changelog.json)'];
fs.writeFileSync(clPath, JSON.stringify(cl, null, 2) + '\n');
console.log(`Versi: ${pkg.version} -> ${next}\nIsi catatannya di src/changelog.json (kunci "${next}"), lalu jalankan: npm run release`);
