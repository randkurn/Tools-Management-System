# Audit kesiapan Windows Server

Tanggal: 27 Desember 2026. Dasar: commit `170c6c1` di branch `main`.

## Kondisi awal

- Fitur inti (pinjam, kembali, foto wajib, overdue, lost, history, audit log, role) sudah ada. Di mesin audit, 131 test lulus (118 backend, 13 frontend) dan lint bersih.
- Deploy tertulis untuk Ubuntu. Untuk Windows hanya ada `scripts/backup.ps1` dan satu paragraf di README.
- Frontend memanggil API lewat path relatif, font dibundel, tidak ada aset CDN. Aplikasi bisa jalan tanpa internet.
- Backend mendengarkan 127.0.0.1. Audit log dikunci lewat hak role database.

## Temuan

| No | Temuan | Dampak | Status |
|---|---|---|---|
| 1 | Pool sesi tidak punya handler `error` | PostgreSQL restart bisa mematikan proses Node | Diperbaiki |
| 2 | Database mati menghasilkan 500 umum | Operator tidak tahu data tidak tersimpan | Diperbaiki: 503 `DB_UNAVAILABLE` |
| 3 | Tidak ada health endpoint | Status tidak bisa dipantau | Ditambah `/api/health` |
| 4 | Setup test me-rollback semua migrasi pada URL apa pun di `TEST_MIGRATION_DATABASE_URL` | Salah isi `.env` menghapus data produksi | Diperbaiki: nama database wajib mengandung `test` |
| 5 | `seed:demo` bisa jalan di production | Data palsu masuk database PT | Diperbaiki: ditolak |
| 6 | `scripts/backup.ps1`: bila `PHOTO_DIR` salah, skrip membuat folder kosong lalu memindahkan cermin foto ke tempat sampah | Backup foto hilang setelah masa retensi | Skrip lama tidak diubah. Pakai `scripts/windows/backup.ps1` |
| 7 | `scripts/backup.ps1`: path PostgreSQL 18 tertanam, password ada di argumen proses, tidak ada status, tidak ada restore Windows | Backup gagal tanpa ketahuan | Diganti skrip baru |
| 8 | Contoh Nginx memakai path Linux | Tidak bisa dipakai di Windows | Ditambah `deploy/nginx/tms.windows.conf` |
| 9 | 9 test arsip foto butuh role test superuser (`session_replication_role`) | Test gagal di PostgreSQL dengan role biasa | Belum diubah. Hanya berlaku untuk test |

## Yang belum ada

- Impor data awal tool dan user (CSV).
- Akun SMTP dan penerima email. Installer memasang `EMAIL_TRANSPORT=disabled`.
- Uji di Windows, HP, scanner, dan jaringan PT.

## Yang perlu dicek di PT

Versi dan edisi Windows, disk fisik kedua atau NAS, IP tetap, DNS router, port 80/443 (IIS), akses internet saat instalasi dan update (`npm ci` mengunduh paket), izin memasang Tailscale.
