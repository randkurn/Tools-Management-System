# Kelanjutan deployment Windows TMS

Diperbarui 28 Desember 2026.

## Konteks
Aplikasi inventaris dan peminjaman alat (React, Express, PostgreSQL, Knex) untuk PC Windows di PT: offline, LAN, autostart, operator non-programmer. Arsitektur: Nginx (HTTPS, frontend) ke Express di 127.0.0.1:3000 ke PostgreSQL. Service `tms-app` dan `tms-nginx` lewat NSSM. Folder `C:\TMS`.

## Status repo
- Lokasi di PC pemilik: `C:\Users\ASUS\Downloads\Proyek Konsultasi\tms`
- Branch `feat/windows-deployment`. Di GitHub: `485bba3`. Commit sesudahnya belum di-push; cek `git log -3` dan `git status`.
- Commit hanya atas nama `randkurn`. Jangan push tanpa izin.

## Selesai (diimplementasikan)
- `scripts/windows/`: preflight, setup (wizard), install, uninstall, start, stop, restart, status, health-check, diagnostics, backup, restore, update, update-github, set-ip, manager (GUI dan `-Menu`), make-cert
- `installer/`: `build.mjs`, `tms-setup.nsi`, `prasyarat.txt`
- `/api/health`, 503 `DB_UNAVAILABLE`, pengaman database test dan seed demo
- Dokumen di `docs/`

## Build dan test
| Status | Bagian |
|---|---|
| Built | `usb/TMS-Setup-v1.1.0.exe` dan `usb/tms-v1.1.0.zip` (tidak di Git) |
| Diuji di Linux | test dan lint aplikasi, migrasi dari paket, backup, restore, update, rollback (service tiruan) |
| Divalidasi di Windows | **belum sama sekali** |
| Siap produksi | **belum** |

## Belum ada
Installer Node.js, PostgreSQL, Nginx, dan NSSM di `usb/prasyarat` (unduh manual). Tanda tangan digital `.exe`. SMTP, Tailscale, impor CSV.

## Masalah dan risiko
- GitHub Actions tidak jalan: akun terkunci karena billing.
- Paling rawan: beda PowerShell 5.1, hak LocalService, argumen NSSM, GUI WinForms.
- 2 advisory high lewat `exceljs`.
- Mengulang instalasi uji butuh `uninstall.ps1`, hapus `C:\TMS`, database `tms_db`, role `tms_owner` dan `tms_app`. Hanya di PC uji.

## Langkah berikutnya
1. Buka billing GitHub lalu jalankan ulang workflow, atau instal di PC/VM Windows uji.
2. Perbaiki error dari `C:\TMS\logs` atau log workflow.
3. Uji semua tombol Manager, restart PC, restore, update, uninstall.
4. Jalankan `docs/PT_INSTALLATION_CHECKLIST.md`.

## Instruksi untuk penerus
Baca file ini, `docs/WINDOWS_SERVER_TEST_REPORT.md`, `scripts/windows/common.ps1`, `install.ps1`, `manager.ps1`. Jangan membuat ulang Manager atau installer. Jangan menandai apa pun "teruji di Windows" tanpa log. Langkah pertama: minta log instalasi Windows.

## Hasil terbaru
`usb/` (exe, zip, sha256, SHA256SUMS, dokumen, prasyarat).

## Prompt lanjutan
> Baca TMS_WINDOWS_DEPLOYMENT_CONTINUATION.md di repo Tools-Management-System branch feat/windows-deployment, audit kondisi repo, lalu lanjutkan. Saya sudah mencoba di Windows ____ dan hasilnya: ____. Commit hanya atas nama randkurn, jangan push tanpa izin.
