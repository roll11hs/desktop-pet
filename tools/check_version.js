// Pengaman sebelum build rilis: hentikan jika versi di package.json SUDAH ada sebagai rilis/tag di GitHub (mencegah tabrakan tag dan
// pembaruan yang tidak terdeteksi, karena aplikasi hanya menawarkan versi yang LEBIH TINGGI dari yang terpasang).
// Jika tidak ada internet, hanya memberi peringatan. Lewati dengan: PET_ALLOW_SAME_VERSION=1
const fs = require('fs');
const path = require('path');
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
const pub = (pkg.build.publish || [])[0] || {};
if (pub.provider !== 'github') process.exit(0);

(async () => {
  const tag = `v${pkg.version}`;
  const url = `https://api.github.com/repos/${pub.owner}/${pub.repo}/releases/tags/${tag}`;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'desktop-pet-release-check', Accept: 'application/vnd.github+json' } });
    if (r.status === 200) {
      if (process.env.PET_ALLOW_SAME_VERSION) { console.warn(`PERINGATAN: ${tag} sudah ada di GitHub (dilewati karena PET_ALLOW_SAME_VERSION).`); return; }
      console.error(`\nBERHENTI: rilis ${tag} sudah ada di GitHub.\nNaikkan versi dulu:  npm run bump   (lalu isi catatan di src/changelog.json)  -> kemudian npm run release\n`);
      process.exit(1);
    }
    console.log(`Versi ${pkg.version} belum dirilis di GitHub: aman untuk dibuild.`);
  } catch (e) {
    console.warn(`Peringatan: tidak bisa mengecek GitHub (${e.message}). Pastikan ${tag} belum pernah dirilis.`);
  }
})();
