# Panduan Pembaruan Otomatis (v1.7+) dengan GitHub

Pengguna yang sudah memasang v1.7.0 atau lebih baru **mengecek pembaruan sendiri** (45 detik setelah aplikasi menyala, lalu tiap 6 jam), mengunduhnya di latar belakang, lalu karakter bertanya "Pasang sekarang?". Jika dijawab "Nanti", pembaruan terpasang otomatis saat aplikasi ditutup berikutnya.

> Pengguna yang masih memakai v1.6.1 atau lebih lama **harus memasang v1.7.0 secara manual satu kali**. Sesudah itu semuanya otomatis.

Tidak perlu domain atau server sendiri: **GitHub Releases gratis** dan cukup.

## Pengaturan satu kali (±10 menit)

Sudah dikerjakan untuk akun **roll11hs**: repo publik `https://github.com/roll11hs/desktop-pet` sudah dibuat dan `package.json` sudah mengarah ke sana:
```json
"publish": [ { "provider": "github", "owner": "roll11hs", "repo": "desktop-pet", "releaseType": "release" } ]
```
- Repo ini hanya untuk menyimpan installer. **Kode program tidak perlu diunggah** ke sana.
- Harus *Public*: pengguna tidak punya akun Anda, jadi file di repo privat tidak bisa mereka unduh.
- Konfigurasi ini ikut tertanam di installer. Jangan mengganti nama repo/akun setelah installer dibagikan.

Rilis pertama: jalankan `npm run release`, unggah 3 berkas di `release/upload` sebagai release dengan tag sesuai versi di `package.json` (langkah di bawah). Pengguna yang sudah memasang versi lebih lama (>= 1.7.0) akan menerimanya otomatis; selain itu bagikan installer-nya untuk pemasangan manual pertama.

## Setiap kali merilis versi baru

1. Naikkan `version` di `package.json` (mis. `1.7.0` -> `1.7.1`). Isi juga catatannya di `src/changelog.json`. Isi itu muncul sebagai bubble "Desktop Pet sudah v1.7.1" setelah pengguna diperbarui.
2. Jalankan `npm run release`. Folder `release/upload` berisi 3 berkas.
3. Di GitHub: buka repo > **Releases > Draft a new release**.
   - Tag: `v1.7.1` (harus sama dengan versi, diawali `v`).
   - Seret ketiga berkas dari `release/upload` ke "Attach binaries".
   - **Jangan** centang "Set as a pre-release". Klik **Publish release**.
4. Selesai. Pengguna menerima pembaruan dalam beberapa jam, atau langsung lewat Pengaturan > Pembaruan > Cek sekarang.

## Menguji sebelum dirilis (opsional)

Jalankan server uji lokal yang berisi `latest.yml` + installer versi lebih tinggi, lalu:

```powershell
$env:PET_UPDATE_URL = 'http://127.0.0.1:8765/'
npm start
```

Log (tray > Buka folder log) mencatat setiap langkah (`updater: ...`).

## Alternatif: hosting sendiri

Ganti `build.publish` dengan `{ "provider": "generic", "url": "https://domainanda.com/desktop-pet/" }` (harus HTTPS) lalu unggah isi `release/upload` ke folder itu: `.exe` dan `.blockmap` dulu, `latest.yml` terakhir.

## Catatan keamanan

- Pembaruan **belum ditandatangani sertifikat code-signing**. Keamanan bergantung pada akun GitHub Anda: siapa pun yang bisa membuat release di repo itu bisa mengirim program ke semua pengguna. **Aktifkan 2FA** di GitHub.
- Windows SmartScreen mungkin menampilkan peringatan saat pertama memasang installer yang tidak bertanda tangan.
