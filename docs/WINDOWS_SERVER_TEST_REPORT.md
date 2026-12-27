# Laporan uji Windows Server

Tanggal: 27 Desember 2026. Lingkungan: Ubuntu 24, Node 22, PostgreSQL 16, PowerShell 7.4. **Bukan Windows.**

## Lulus

| Uji | Hasil |
|---|---|
| `npm run test:report` | 135/135 (131 lama, 4 baru untuk health dan database mati) |
| `npm run lint` | bersih |
| Parse semua `.ps1` di PowerShell 7.4 | tanpa error sintaks |
| Sertifikat `make-cert.mjs` | `openssl verify` lulus untuk hostname dan IP |
| Migrasi dengan owner non-superuser | lulus |
| `backup.ps1` + salinan kedua | lulus, `.env` tersensor |
| `restore.ps1` | data kembali ke waktu dump, foto kembali, audit log tetap tidak bisa dihapus |
| `update.ps1` sukses | v1.0.0 ke v1.0.1 |
| `update.ps1` rilis rusak dengan migrasi | rollback: versi lama, tabel baru hilang, data lama utuh |
| `update.ps1` hash salah dan paket lama | ditolak |
| PostgreSQL dimatikan | `/api/health` dan API menjawab 503, pulih setelah database menyala |

Uji update, backup, dan restore memakai tiruan untuk service Windows (start/stop proses biasa, Nginx dilewati).

## Gagal

Tidak ada test gagal. Catatan: 9 test arsip foto gagal bila role database test bukan superuser.

## Belum bisa diuji (butuh Windows)

`preflight.ps1`, `install.ps1`, `uninstall.ps1`, `start.ps1`, `stop.ps1`, `status.ps1` di Windows, `diagnostics.ps1`, `health-check.ps1`, `installer/build.mjs` di Windows, NSSM, Nginx for Windows, `icacls`, firewall, Task Scheduler, autostart, semua skrip di Windows PowerShell 5.1.

## Uji manual di PT

Lihat bagian Uji terima di `PT_INSTALLATION_CHECKLIST.md`.

## Dependensi

`npm audit --omit=dev`: 2 high, 1 moderate, semuanya lewat `exceljs` (`unzipper`, `uuid`). Perbaikan otomatis menurunkan `exceljs` ke 1.7.0 (breaking), jadi tidak dijalankan. Celah `unzipper` menyangkut ekstraksi zip; aplikasi memakai `exceljs` untuk export. Pantau rilis `exceljs`.

## Installer dan Manager (28 Desember 2026)

Lulus di Linux: `installer/build.mjs` menghasilkan `.exe` (NSIS), isi paket berisi binary `argon2` win32-x64 dan frontend hasil build, `update.ps1` memasang paket offline, `backup.ps1 -Only`, `update-github.ps1` dengan respons GitHub tiruan.

Belum diuji di Windows: menjalankan `.exe`, GUI `manager.ps1`, menu teks, pintasan, entri uninstall.

Workflow `windows-install` untuk commit `485bba3` gagal sebelum mulai: akun GitHub terkunci karena masalah billing.
