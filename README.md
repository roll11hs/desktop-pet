# Desktop Pet (Windows 10/11)

Aplikasi desktop transparan dengan karakter dari `pet-removebg-preview.png`, dilengkapi animasi frame dan jalan otomatis. Jendela selalu di depan aplikasi lain, dapat dipindahkan, dan mempunyai menu klik kanan serta ikon system tray.

## Kebutuhan
- Windows 10 atau Windows 11 64-bit
- Node.js versi LTS (disarankan Node.js 20 atau 22)
- Koneksi internet saat pertama kali memasang dependency

## 1. Menjalankan dari source
Buka PowerShell di folder `desktop-pet-windows`, lalu jalankan:

```powershell
npm install
npm start
```

## 2. Membuat installer .exe

```powershell
npm install
npm run dist
```

Installer dibuat di folder `release` dengan nama `Desktop-Pet-Setup-<versi>.exe`. Jalankan installer itu untuk memasang aplikasi.

**Jika muncul error `Cannot create symbolic link : A required privilege is not held by the client` (winCodeSign):**
Itu terjadi karena electron-builder mengunduh paket `winCodeSign` (berisi berkas macOS bertipe symbolic link) dan Windows menolak membuat symbolic link tanpa hak khusus. Proyek ini sudah diatur `"signAndEditExecutable": false` di `package.json` sehingga paket itu tidak lagi diunduh. Jika Anda tetap melihat error yang sama:
1. Hapus cache yang rusak: `Remove-Item -Recurse -Force "$env:LOCALAPPDATA\electron-builder\Cache\winCodeSign"`, lalu jalankan `npm run dist` lagi.
2. Pastikan `package.json` Anda memuat `"signAndEditExecutable": false` di bagian `build.win`.
3. Alternatif: aktifkan **Developer Mode** (Pengaturan > Privasi & keamanan > Untuk pengembang) atau jalankan PowerShell sebagai **Administrator**.

Dengan `signAndEditExecutable: false`, ikon Mpuy terpasang pada installer dan uninstaller, tetapi berkas `Desktop Pet.exe` di dalamnya masih memakai ikon bawaan Electron. Jika Anda ingin ikon Mpuy juga menempel pada `.exe` aplikasi, aktifkan Developer Mode (atau pakai Administrator), lalu ubah menjadi `"signAndEditExecutable": true`.

## Cara menggunakan
- **Klik karakter (Mpuy):** membuka panel berisi timer Fokus, Minum, Maghrib, Tugas, Catatan, Clipboard, dan Mode meeting. Klik di luar panel atau tekan Esc untuk menutup.
- **Seret karakter:** tekan dan geser untuk memindahkan. Gerakan di bawah 5 px dianggap klik.
- **Klik kanan karakter:** menu Sembunyikan, Buka panel, Jalan ke tengah layar sekarang, Tes pengingat minum, Ukuran, dan Keluar.
- **System tray:** klik ikon untuk menyembunyikan/menampilkan karakter; klik kanan untuk menu.

## Isi panel
- **Fokus:** pomodoro 25 menit fokus, 5 menit istirahat (15 menit setelah sesi ke-4). Mulai/Jeda/Reset/Lewati.
- **Tugas:** daftar tugas dengan centang.
- **Catatan:** pilih 1 dari 6 warna (kuning, pink, biru, hijau, ungu, oranye) saat menulis, lalu ubah warna/teks kapan saja. Tombol **Tempel** menaruh catatan sebagai kertas kecil di desktop: bisa diseret, diketik langsung, ganti warna lewat ikon palet, dan dilepas lewat tombol X. Posisinya diingat dan catatan yang ditempel muncul lagi saat aplikasi dibuka.
- **Minum:** hitung gelas per hari (target 8), reset otomatis tiap hari. Interval pengingat bisa diatur di Pengaturan: pilihan cepat 30/45/60/90/120 menit atau angka bebas 1–720 menit (default 60), plus jam aktif (default 08.00–21.00).
- **Waktu sholat:** kartu Sholat di beranda menampilkan waktu sholat **berikutnya** (Subuh, Dzuhur, Ashar, Maghrib, atau Isya) dengan hitung mundur; membukanya menampilkan 5 waktu sholat dengan tombol pengingat masing-masing. **Semua waktu sholat diingatkan secara bawaan**; matikan tombol untuk waktu yang tidak diinginkan. Dihitung offline untuk Jakarta; ubah `LOCATION` di `src/main.js` untuk kota lain.
- **Clipboard:** riwayat 30 teks terakhir yang disalin. Hanya disimpan di memori dan hilang saat aplikasi ditutup (agar password yang tersalin tidak tersimpan di file).
- **Mode meeting:** Mpuy tidur dan pengingat ditahan; setelah dimatikan, pengingat yang tertahan diringkas dalam satu bubble.
- **Ikon gear / sapaan:** Pengaturan: nama, tema (Gelap / Cerah / Otomatis ikut Windows), pengingat minum, fokus, catatan tempel selalu di atas, dan tes pengingat.

## Pengingat berdiri & meregang
Tiap 30 menit (bisa diubah di Pengaturan: pilihan cepat 15/30/45/60 atau angka bebas, selama jam aktif) Mpuy berjalan ke tengah dan bertanya apakah kamu mau berdiri dan meregang. **Mpuy tetap di tengah sampai kamu menjawab** (tidak kembali ke pinggir sendiri, bubble tidak hilang sendiri, dan tidak ada tombol X).
- **Oke, regangkan!** Mpuy meregang bersama kamu sekitar 9 detik, lalu melompat senang dan kembali ke pinggir.
- **Nanti dulu:** Mpuy **marah** (muka cemberut, bergetar) atau **sedih** (alis turun, menangis), diacak; makin sering ditolak, makin sering marah dan makin keras kata-katanya. Diingatkan lagi 5 menit kemudian.
- **Tidak dijawab:** setelah 20 detik Mpuy mulai marah ("kok diam aja?!"), setelah 50 detik makin marah. Jika 10 menit tetap tidak ada respons, Mpuy menyerah dengan sedih lalu pulang dan mengingatkan lagi 10 menit kemudian.

## Mode kontrol (main seperti game)
1. **Tekan dan tahan** karakter selama **3 detik** tanpa menggeser mouse. Mpuy melompat kecil dan petunjuk muncul di atas layar.
2. **Panah** (atau **W A S D**) menggerakkan Mpuy ke atas, bawah, kiri, kanan sesuka hati. **Spasi** = lompat.
3. **Angka 0 sampai 9** = ekspresi: 1 mata hati, 2 mata bintang, 3 kiss, 4 ngakak, 5 melet, 6 kaget, 7 pusing, 8 juling, 9 marah, 0 sedih.
4. **Klik kanan satu kali di mana saja** (atau Esc) untuk keluar. Posisi terakhir menjadi tempat Mpuy.

Selama mode kontrol aktif, sebuah jendela transparan menutupi layar untuk menangkap tombol keyboard dan klik kanan, jadi aplikasi lain tidak bisa diklik sampai kamu keluar. Pengingat yang datang saat itu menunggu sampai mode kontrol selesai. Mode ini tidak bisa dimulai saat pengingat sedang tampil atau Mode meeting aktif.

## Ganti nama karakter
Buka Pengaturan (ikon gear) > **Nama karakter**, ketik nama baru lalu Simpan. Nama itu dipakai di semua bubble, panel, dan tooltip tray. Kosongkan untuk kembali ke "Mpuy".

## Nama kamu
Isi nama di kotak "Siapa namamu?" pada panel (atau di ikon gear > Pengaturan). Mpuy akan menyebut nama itu di setiap pengingat, misalnya "Minum dulu yuk, Budi!".

## Jalan otomatis & sapaan saat laptop menyala
- **Auto-start:** aplikasi hasil install (`Desktop-Pet-Setup-x.exe`) otomatis berjalan setiap kali kamu login ke Windows (didaftarkan lewat `app.setLoginItemSettings`). Matikan/nyalakan di panel > ikon lonceng > **Jalan otomatis saat laptop menyala**, atau lewat Pengaturan Windows > Aplikasi > Startup. Saat dijalankan dengan `npm start` (mode pengembangan) fitur ini tidak aktif karena belum berupa aplikasi terpasang. Jika ingin meng-uninstall, matikan dulu tombolnya agar entri startup tidak tertinggal.
- **Sapaan:** sekitar 8 detik setelah aplikasi menyala, Mpuy berjalan ke tengah dan menyapa sesuai jam, memanggil namamu, plus semangat kerja: pagi (04.00-10.59), siang (11.00-14.59), sore (15.00-17.59), malam (18.00-03.59, dengan pesan khusus jika sudah lewat tengah malam). Tekan **Semangat!** atau tunggu beberapa detik, lalu Mpuy kembali ke pinggir.
- Sapaan tidak diulang jika aplikasi dibuka lagi dalam 1 jam. Matikan lewat tombol **Sapaan saat menyala**. Untuk mencoba: menu klik kanan > **Tes sapaan**.

## Pengingat sholat
Semua waktu sholat (Subuh, Dzuhur, Ashar, Maghrib, Isya) mengingatkan secara bawaan; matikan yang tidak diperlukan di kartu sholat. Saat waktunya tiba, Mpuy berjalan ke tengah dan **menunggu sampai kamu menjawab** (tidak hilang sendiri):
- **Siap, aku sholat:** Mpuy mengucapkan doa singkat lalu pulang ke pinggir.
- **Ingatkan 10 menit lagi:** Mpuy pulang dan datang lagi 10 menit kemudian.
- Jika dicuekin, teksnya berubah makin penasaran, lalu sedih. Setelah 1 jam tanpa jawaban Mpuy pulang dan mengingatkan lagi 10 menit kemudian.
- Jika aplikasi baru dibuka sampai 45 menit setelah waktu sholat, pengingatnya tetap muncul.
- Pengingat sholat didahulukan dari pengingat lain yang sedang mengantre. Setiap pengingat sholat dicatat di `mpuy-log.txt`.

## Pengingat
Saat pengingat muncul (minum, Maghrib, fokus/istirahat selesai), Mpuy berjalan ke tengah layar, melompat, menampilkan bubble sekitar 6 detik, lalu **langsung kembali ke pinggir** (posisi "rumah"-nya). Mpuy tidak menetap di tengah:
- Jika Anda melepas Mpuy di dekat tengah layar, ia otomatis pindah ke pinggir terdekat.
- Jika Anda menaruhnya di tempat lain (dekat pinggir), tempat itu menjadi rumah barunya.
- Jika karakter sedang disembunyikan, pengingat tampil sebagai notifikasi Windows.
- Jalan-jalan berkala tiap 5 menit juga kembali ke pinggir beberapa detik kemudian.

Data tugas/catatan/pengaturan tersimpan di `%APPDATA%\desktop-pet\mpuy-data.json`.

## Catatan penting
- Menekan tombol X tidak digunakan untuk menutup aplikasi; aplikasi berjalan di system tray sampai memilih Keluar.
- Jika ikon tray berada di menu ikon tersembunyi Windows, klik tanda panah `^` dekat jam.
- Animasi memakai 40 frame PNG di `assets/characters/melody/frames/` yang dibuat dari SATU gambar (`assets/characters/melody/character.png`) oleh `tools/gen_frames.py`: napas, kedip, jalan, lompat, tidur, marah, sedih, meregang, dan 8 ekspresi lucu. Untuk mengganti karakter: timpa `assets/characters/melody/character.png`, lalu jalankan `pip install pillow numpy scipy opencv-python` dan `python tools/gen_frames.py` (posisi mata dan mulut di skrip disesuaikan dengan gambar).
- Pengaturan di bagian atas `src/main.js`: `WALK_INTERVAL_MS`, `WALK_SPEED`, `LOCATION`, durasi pomodoro, jam pengingat minum, dan lama bubble. Untuk mencoba jalan tanpa menunggu: klik kanan > **Jalan ke tengah layar sekarang**.
- Saat diam, karakter bernapas, berkedip acak, sesekali melompat atau tidur.
- **Hover 3 detik:** arahkan kursor ke badan karakter (bukan area transparan) selama 3 detik, lalu Mpuy memasang ekspresi acak: melet, pusing, kiss, kaget, mata hati, mata bintang, ngakak, atau juling. Kursor yang masih diam di sana memicu ekspresi lain 3 detik kemudian.
- Aplikasi belum mengaktifkan auto-start Windows secara default. Ini sengaja agar aplikasi tidak langsung berjalan saat login tanpa persetujuan pengguna.
- Installer belum ditandatangani sertifikat code-signing, sehingga Windows SmartScreen mungkin menampilkan peringatan untuk aplikasi yang dibuat sendiri.

## Troubleshooting
Jika `npm` tidak dikenali, instal Node.js LTS dari situs resmi Node.js lalu tutup dan buka kembali PowerShell.
Jika build gagal karena jaringan, jalankan kembali `npm install`, lalu `npm run dist`.


## Jika karakter atau panel tidak bisa diklik
1. Pastikan **tidak ada Mpuy versi lama yang masih berjalan** (cek ikon di system tray dekat jam, klik kanan, lalu Keluar). Aplikasi hanya mengizinkan satu salinan, jadi menjalankan versi baru saat versi lama masih aktif akan tetap menampilkan versi lama. Tooltip ikon tray menampilkan nomor versi.
2. Klik ikon Mpuy di system tray: itu juga membuka panel.
3. Klik kanan karakter lalu pilih **Buka panel**.
4. Klik kanan ikon tray lalu **Buka folder log** dan kirim isi `mpuy-log.txt` jika masalah berlanjut.

## Karakter tidak lagi melebar
Ukuran jendela dikunci dan diperiksa tiap detik. Di layar Windows dengan skala 125%/150%, memindahkan jendela berulang kali bisa menambah ukurannya sedikit demi sedikit; sekarang gerakan memakai `setPosition` dan gambar selalu digambar proporsional.


## Bubble ikut bergerak
Bubble pengingat menempel di atas kepala karakter: saat karakter diseret, berjalan, atau dikendalikan, bubble ikut berpindah. Saat Mpuy menunggu jawaban, klik pada karakter hanya membuatnya melompat (tidak membuka panel yang bisa menutupi bubble), dan Mpuy tidak lari ke pinggir walau dilepas di dekat tengah layar.


## Warna latar
Di panel > ikon lonceng > **Warna latar**, pilih: **Bawaan** (mengikuti tema Gelap/Cerah/Otomatis), **Ungu muda**, **Coklat muda**, **Putih**, atau **Hitam**. Warna latar berlaku untuk panel dan bubble pengingat; teks, tombol, dan garis menyesuaikan otomatis agar tetap terbaca. Kartu berwarna (Fokus, Minum, Tugas, dll.) dan catatan tempel tetap memakai warnanya sendiri. Untuk menambah warna lain, tambahkan blok `[data-bg=...]` di `src/panel.css` dan `src/bubble.html`, lalu daftarkan namanya di `src/main.js` (cari `'ungu', 'coklat'`).


## Sapaan saat laptop menyala (v1.5.4)
- Aplikasi hasil install (.exe) otomatis jalan saat Windows login (bisa dimatikan di Pengaturan). Saat `npm start`, jalan otomatis tidak berlaku.
- Sapaan tampil jika laptop baru menyala (uptime < 20 menit atau dijalankan otomatis), dengan jeda minimal 5 menit dari sapaan sebelumnya. Jika aplikasi dibuka manual, sapaan hanya tampil bila sudah lewat 1 jam.
- Pengingat sholat susulan ditahan 40 detik pertama agar sapaan tidak tertahan.
- Alasan sapaan tampil atau dilewati dicatat di `mpuy-log.txt` (menu tray > Buka folder log).


## Ucapan semangat (v1.6)
Tombol **💪 Semangatin aku!** di beranda panel (atau menu tray > "Semangatin aku") membuat karakter berjalan ke tengah dan mengucapkan kalimat semangat yang **dipilih acak** dari 30 kalimat (tidak pernah sama dua kali berturut-turut). Ingin menambah kalimat? Edit daftar `CHEERS` di `src/main.js`.

## Pilihan karakter (v1.6)
Pengaturan (ikon gear) > **Karakter**: pilih **Kelinci pink** atau **T-Rex** dengan tombol *Pakai*. Tiap karakter punya **nama sendiri**: ketik nama di kotaknya lalu *Simpan* (kosongkan untuk kembali ke nama bawaan: Mpuy dan Rexy). Karakter juga bisa diganti dari menu klik kanan atau tray > "Ganti karakter". Pilihan dan nama tersimpan.

### Menambah karakter baru
1. Siapkan gambar PNG transparan, taruh di `assets/characters/<id>/character.png`.
2. Salin `tools/gen_frames_trex.py` menjadi `tools/gen_frames_<id>.py`, lalu sesuaikan posisi mata (`EYE_L`, `EYE_R`) dan jalur folder. Jalankan: `python tools/gen_frames_<id>.py` (butuh `pillow numpy scipy opencv-python`). Skrip membuat 40 frame, `meta.json`, `avatar.png`, dan `tray.png`.
3. Tambahkan satu baris di `src/characters.json` (`id`, `label`, `defaultName`).


## Yang baru di v1.7.1
- **Naga biru dari ilustrasi, tampak samping dan garang** (gambar acuan dari pengguna di `tools/src_img/dragon.png`). Ekspresi bawaan memakai gambar asli; ekspresi lain (senang, sedih, tidur, hati, bintang, dll.) menambal mata & alis asli lalu menggambar yang baru dengan gaya yang sama. Mulut tetap terbuka bergigi seperti Rexy.
- **Ukuran semua karakter disamakan** berdasarkan luas piksel terlihat (dihitung otomatis oleh `tools/gen_frames_svg.py` ke `charW` di `meta.json`; naga bisa dibesarkan/dikecilkan lewat `SIZE` di `tools/dragon_img.py`).
- **Teman di desktop sampai 5 karakter**, dan **karakter utama bisa disembunyikan** (Pengaturan > Karakter utama tampil, atau menu tray) sehingga hanya teman yang bermain di layar. Pilihan itu diingat. Saat karakter utama tersembunyi, pengingat tampil sebagai notifikasi Windows.

## Yang baru di v1.7.0
- **4 karakter baru (gaya SVG halus):** Naga biru (Draco), Phoenix api (Feni), Serigala abu (Lupo), Robot (Bolt). Masing-masing punya 40 frame (napas, kedip, jalan, lompat, tidur, marah, sedih, meregang, 8 ekspresi lucu). Pilih di Pengaturan > Karakter, menu klik kanan, atau tray.
- **Aksesori & Lemari:** 8 aksesori (pita, kacamata bulat, syal, headphone, kacamata hitam, topi penyihir, mahkota, halo) dibuka **lewat level** (daftar & syarat level di `src/accessories.json`). Tombol 👑 di baris level beranda membuka Lemari. Aksesori menempel di kepala/leher dan ikut bergerak di setiap frame. Tersedia untuk Naga, Phoenix, Serigala, dan Robot (Melody dan T-Rex belum).
- **Teman di desktop:** Pengaturan > Teman di desktop. Pilih sampai 5 karakter pendamping yang mondar-mandir pelan di tepi layar, tembus-klik (tidak mengganggu), kadang tidur, dan menyapa karakter utama saat berpapasan. Pengingat tetap hanya oleh karakter utama. Teman bersembunyi saat Mode meeting.
- **Agenda:** tombol 📅 di beranda (atau Ctrl+Alt+N untuk catatan). Tambah jadwal (judul, jam, sekali/harian/hari kerja/mingguan); karakter mengingatkan sebelum waktunya (5-60 menit, bisa diatur) dan bisa diingatkan lagi 5 menit kemudian.
- **Level & XP:** fokus selesai +20, sholat +10, regangan +8, minum +3, tugas selesai +4, check-in harian +10 (+2 per hari beruntun, maks 7). Ada batas harian per jenis.
- **Nomor versi di panel** (beranda & bawah Pengaturan) dan **5 warna latar bertema cowok**: Biru langit, Navy, Army, Baja, Marun (aksen tombol & kartu ikut berganti).
- **Penjaga keberadaan karakter:** karakter dipulangkan otomatis jika tertinggal di luar layar (monitor dicabut, resolusi/skala DPI berubah, setelah sleep), ditampilkan lagi jika tersembunyi, urutan "paling atas" ditegaskan tiap 15 detik, dan tampilan dimuat ulang jika proses render/GPU berhenti. Semua tindakan dicatat di log (`penjaga: ...`). Menu tray: **Panggil karakter ke sini** dan **Mode kompatibel GPU**.
- **Pembaruan otomatis** lewat GitHub Releases: lihat `PANDUAN-UPDATE.md`.
- **Pintasan keyboard global:** `Ctrl+Alt+P` panel, `Ctrl+Alt+N` catatan cepat, `Ctrl+Alt+H` sembunyikan/tampilkan, `Ctrl+Alt+M` mode meeting, `Ctrl+Alt+F` fokus. Bisa dimatikan di Pengaturan.
- **Kota untuk waktu sholat:** 50 kota (Pengaturan > Kota; tambah di `src/cities.json`).
- `store.js` toleran terhadap file data ber-BOM.

### Karakter dari gambar ilustrasi (seperti Rexy & Naga)
Cara tercepat mendapat karakter berkualitas tinggi: siapkan **PNG transparan** (dari generator gambar AI atau ilustrator), lalu:
1. Taruh di `tools/src_img/<id>.png`, salin `tools/dragon_img.py` menjadi `tools/<id>_img.py`.
2. Ubah koordinat mata (`E1S`, `E2S`: pusat x, y, jari-jari x, y dalam piksel gambar) dan garis alis (`BROWS`) agar pas dengan gambar. Lalu `ANCHORS`/`HEAD_BOX` untuk aksesori.
3. Jalankan `python tools/gen_frames_svg.py <id>`, tambahkan satu baris di `src/characters.json` (isi `facing`: `left` jika gambar menghadap kiri, `front` jika menghadap depan) dan nama bawaan di `src/store.js`.

### Membuat atau mengubah karakter berbasis SVG (Phoenix, Serigala, Robot)
Phoenix, Serigala, dan Robot digambar sebagai SVG berkurva Bezier lalu dirender oleh Chromium bawaan Electron (jadi `npm install` harus sudah dijalankan).
```powershell
pip install pillow numpy opencv-python
python tools/preview_char.py dragon C:\temp\pratinjau   # pratinjau cepat 8 ekspresi (untuk iterasi desain)
python tools/gen_frames_svg.py dragon                   # buat 40 frame + avatar + tray + sprite aksesori (assets/characters/dragon/)
```
- Gambar tubuh: `tools/<id>_svg.py` (palet warna di bagian atas, mis. ganti `BODY`/`GOLD` untuk naga merah). Wajah/ekspresi memakai `Face` bersama di `tools/svgkit.py`.
- Karakter baru: salin `tools/wolf_svg.py` menjadi `tools/<id>_svg.py`, ubah gambarnya, jalankan `gen_frames_svg.py <id>`, lalu tambahkan satu baris di `src/characters.json` (dan nama bawaan di `src/store.js`).
- Aksesori: bentuknya di `tools/acc_svg.py`, daftar/level di `src/accessories.json`; jalankan ulang `gen_frames_svg.py` setelah mengubahnya.

### Menambah warna latar baru
Tambahkan blok `:root[data-bg=nama]` di `src/panel.css` (salin salah satu tema cowok), blok `[data-bg=nama]` di `src/bubble.html`, tombolnya di `src/panel.js` (cari `'Marun'`), dan daftarkan id-nya di `BG_IDS` pada `src/main.js`.
