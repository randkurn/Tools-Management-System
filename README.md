# Tool Management System

Web app untuk inventaris alat gudang dan peminjaman lewat QR Code. Tool Master memindai tiga QR (Tool Master, peminjam, tool) untuk meminjamkan alat dan dua QR untuk menerima pengembalian. Foto kondisi wajib saat alat dipinjam dan dikembalikan, dan Tool Master memilih durasi atau batas waktu kembali. Sistem membatasi 5 alat aktif per peminjam, menandai keterlambatan otomatis, mencatat kehilangan beserta permintaan pengadaan lewat email, dan menyimpan histori serta audit log permanen. Aplikasi berjalan di server lokal (LAN).

Dokumen desain ada di `docs/`: Phase 2–5, `openapi.yaml`, `DECISIONS.md`, `TEST_REPORT.md`, `LAST_STATE.md`.

## Isi repositori

```
backend/    Express API, service layer, scheduler, test (Vitest + Supertest)
frontend/   React + Vite + Tailwind
db/         migrasi Knex dan seed
scripts/    seed, create-admin, backup/restore, dev runner, test report
deploy/     contoh Nginx, PM2, pembuat sertifikat HTTPS lokal
docs/       dokumen proyek dan dokumentasi teknis
```

## Kebutuhan

- Node.js 20 LTS atau lebih baru
- PostgreSQL 13 atau lebih baru (diuji di 18)
- Untuk produksi: Nginx, PM2, sertifikat HTTPS lokal

## Menjalankan di komputer dev

1. Pasang dependensi.

   ```powershell
   npm install
   ```

2. Salin konfigurasi lalu isi bila perlu.

   ```powershell
   Copy-Item .env.example .env
   ```

3. Siapkan database. Ada dua cara:
   - **Cluster lokal terpisah (Windows, tanpa password superuser):** `npm run db:local -- init` membuat cluster di `.pgdata` port 5433 dengan role `tms_owner`, `tms_app`, database `tms_db` dan `tms_test`. Setelah komputer restart, jalankan `npm run db:local` untuk menyalakannya. Nilai di `.env.example` sudah cocok.
   - **PostgreSQL yang sudah ada:** buat role dan database sendiri, lalu sesuaikan `DATABASE_URL`, `MIGRATION_DATABASE_URL`, `TEST_*` di `.env`.

     ```sql
     CREATE ROLE tms_owner LOGIN PASSWORD '...';
     CREATE ROLE tms_app LOGIN PASSWORD '...';
     CREATE DATABASE tms_db OWNER tms_owner;
     CREATE DATABASE tms_test OWNER tms_owner;
     ```

4. Migrasi, isi data demo, jalankan.

   ```powershell
   npm run migrate
   ```

   ```powershell
   npm run seed:demo
   ```

   ```powershell
   npm run dev
   ```

   Buka http://localhost:5173. `seed:demo` mencetak username dan password acak untuk 3 akun staf dan menyimpannya di `backend/var/demo-credentials.txt`. Untuk data kosong tanpa demo pakai `npm run seed` lalu `npm run create-admin`.

Kamera browser hanya aktif di `localhost` atau HTTPS. Di komputer dev, scan bisa lewat kamera laptop, scanner USB (mengetik isi QR lalu Enter), atau tempel isi QR (`TMS1.xxxx`) ke kolom input. Isi QR tiap tool/user terlihat di endpoint detail dan di tab QR.

## Membuka dari HP di jaringan yang sama

```powershell
npm run lan
```

Perintah ini mem-build web, membuat sertifikat HTTPS untuk alamat IP laptop, lalu menampilkan alamat dan QR untuk dipindai HP. Database harus sudah menyala (`npm run db:local`).

- HP dan laptop harus di Wi-Fi yang sama. Wi-Fi kampus sering memblokir koneksi antarperangkat; pakai hotspot bila halaman tidak terbuka.
- Browser menampilkan peringatan karena sertifikat dibuat sendiri. Periksa alamat IP-nya, lalu pilih Lanjutkan.
- Bila alamat IP laptop berubah, hentikan lalu jalankan lagi perintahnya. Port bisa diganti lewat env `LAN_PORT` (default 8443).
- Cara ini untuk uji coba. Untuk pemakaian harian ikuti bagian Deploy.

## Test

```powershell
npm test
```

Test backend memakai database `TEST_DATABASE_URL`, melakukan rollback dan migrasi ulang setiap kali jalan, lalu mengosongkan tabel sebelum tiap test. Jangan arahkan ke database produksi.

```powershell
npm run test:report
```

Perintah di atas menulis `docs/TEST_REPORT.md` berisi status setiap TC Phase 5, 14 AC Phase 2, dan 22 kriteria sukses.

```powershell
npm run lint
```

## Variabel environment

| Nama | Contoh | Keterangan |
|---|---|---|
| `NODE_ENV` | `production` | |
| `HOST`, `PORT` | `127.0.0.1`, `3000` | Backend hanya di localhost; Nginx yang terbuka ke LAN |
| `DATABASE_URL` | `postgres://tms_app:***@127.0.0.1:5432/tms_db` | Role runtime tanpa hak UPDATE/DELETE audit log |
| `MIGRATION_DATABASE_URL` | `postgres://tms_owner:***@127.0.0.1:5432/tms_db` | Untuk migrasi, seed, create-admin, backup |
| `DB_APP_ROLE` | `tms_app` | Role yang diberi hak oleh migrasi |
| `SESSION_SECRET` | 32+ karakter acak | Wajib di produksi |
| `SESSION_IDLE_MINUTES` | `30` | Idle timeout sesi |
| `COOKIE_SECURE`, `TRUST_PROXY` | `true`, `true` | Aktifkan di belakang Nginx HTTPS |
| `APP_BASE_URL` | `https://tools.local` | Tautan di email |
| `EMAIL_TRANSPORT` | `smtp` / `file` / `disabled` | `file` menyimpan email ke `backend/var/outbox` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | | Menunggu akun SMTP. Password hanya di env |
| `LOST_EMAIL_RECIPIENT` | `pengadaan@...` | Bila kosong dipakai Settings `lost_email_recipient` |
| `PHOTO_DIR` | `backend/var/photos` | Folder file foto, ikut dicadangkan oleh skrip backup |
| `PHOTO_ARCHIVE_DIR` | `G:/My Drive/TMS` | Folder arsip ZIP bulanan. Kosong = `backend/var/photo-archive` |
| `SCHEDULER_ENABLED` | `true` | Matikan bila menjalankan instance kedua |

Nilai bisnis (durasi pinjam awal dan terlama, kuota, hold pending, info peminjam publik, penerima email) diubah Admin di menu Settings dan tersimpan di tabel `system_settings`.

## Deploy ke server lokal

Panduan lengkap ada di Phase 5–6 Bab 7–11. Ringkasnya untuk Ubuntu/Debian:

1. Pasang Node.js LTS, PostgreSQL, Nginx, PM2. Buat role `tms_owner`, `tms_app`, database `tms_db`.
2. Salin repositori ke `/opt/tms`, `npm ci`, isi `.env` (izin baca hanya user aplikasi).
3. `npm run migrate && npm run seed && npm run build`.
4. `npm run create-admin` (password diminta interaktif).
5. Sertifikat: `deploy/make-cert.sh tools.local <IP server>`, pasang `tms.crt` di setiap perangkat scan.
6. Nginx: salin `deploy/nginx/tms.conf` ke `/etc/nginx/sites-available/tms`, aktifkan, `sudo nginx -t && sudo systemctl reload nginx`.
7. PM2: `pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup`.
8. Firewall: buka 443 (dan 80 untuk redirect) ke LAN; tutup 3000 dan 5432 dari luar localhost.
9. Backup harian: `0 2 * * * /opt/tms/scripts/backup.sh`. Database disimpan sebagai dump harian; foto cukup disalin sekali ke folder `photos`. Uji restore mingguan dengan `scripts/restore.sh <file> <db_uji>`.

Memperbarui versi yang sudah terpasang: `git pull`, `npm ci`, `npm run migrate`, `npm run build`, lalu restart aplikasi.

Server Windows: jalankan backend dengan PM2 (`pm2-windows-startup`) atau NSSM, Nginx for Windows dengan konfigurasi yang sama, dan `scripts/backup.ps1` lewat Task Scheduler.

Dokumentasi API interaktif tersedia di `/api/docs` untuk akun Admin.

## Penyimpanan foto

- Setelah satu bulan berakhir, semua foto bulan itu dijadikan satu file `tms-foto-YYYY-MM.zip` berisi foto per tool dan `daftar-foto.csv`.
- Foto yang lebih lama dari `photo_retention_months` (Settings, default 6, 0 = tidak pernah) dihapus dari server, hanya bila sudah ada di arsip. Foto barang yang berlaku, foto kondisi terakhir tiap tool, dan foto pinjaman aktif tidak dihapus. Catatan transaksinya tetap ada dan History menunjukkan nama arsipnya.
- Simpan ke Google Drive dengan salah satu cara:
  - **Otomatis:** pasang Google Drive for Desktop di server, isi `PHOTO_ARCHIVE_DIR` dengan folder Drive, lalu restart aplikasi. Jalankan aplikasi dengan akun Windows yang sama dengan Drive.
  - **Manual:** buka **Penyimpanan foto**, unduh ZIP, upload ke Drive, lalu hapus ZIP dari server.

## Peran

| Fitur | Admin | Tool Master | Guest |
|---|---|---|---|
| Home publik | ya | ya | ya (info peminjam sesuai Settings) |
| Tool dan User Database | ya | ya (hapus user khusus Admin) | tidak |
| Pinjam, kembali, Mark Lost | ya | ya | tidak |
| Keputusan slot Lost, status pengadaan | ya | tidak | tidak |
| History dan export | ya | lihat dan export | tidak |
| Galeri foto | ya | ya | tidak |
| Penyimpanan dan arsip foto | ya | tidak | tidak |
| Akun staf, Settings, Audit log | ya | tidak | tidak |
