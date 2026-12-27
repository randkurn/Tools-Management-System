# Handoff

## Tujuan
Tool Management System berjalan di PC Windows milik PT: autostart, LAN, offline, maintenance jarak jauh, update terkontrol, backup/restore. Lanjutkan proyek, jangan buat ulang.

## Status
Branch `feat/windows-deployment` dari `170c6c1`, belum di-push.

Selesai di kode: audit, health endpoint, penanganan database mati, pengaman test dan seed, skrip `scripts/windows/`, template Nginx Windows, dokumen di `docs/`. Hasil uji: `WINDOWS_SERVER_TEST_REPORT.md`.

Belum: semua uji di Windows, uji HP/kamera/scanner, Tailscale, SMTP, impor CSV.

## Keputusan
NSSM (bukan PM2), folder rilis + junction, `.env` di luar rilis (`TMS_ENV_FILE`), paket zip + SHA256, deploy manual lewat VPN, rollback dengan restore dump saat Nginx mati, CA lokal.

## Risiko
Installer belum pernah jalan. Perbedaan PowerShell 5.1, hak akses LocalService, dan argumen NSSM paling mungkin bermasalah. `npm ci` butuh internet. 2 advisory high lewat `exceljs`.

## Tambahan untuk instalasi satu hari
Paket USB offline (`siapkan-usb.ps1`, `make-release.ps1 -Offline`), wizard `INSTALL.bat` + `setup.ps1`, `restart.ps1`, `set-ip.ps1`, unduhan `http://IP/ca.crt`, `INSTALASI_SATU_HARI.md`, `TROUBLESHOOTING.md`, workflow `.github/workflows/windows-install.yml` (belum pernah jalan).

## Langkah berikutnya
1. Push branch, tunggu workflow `windows-install`, perbaiki error.
2. `siapkan-usb.ps1`, latihan di VM Windows tanpa internet.
3. Instal di PT, jalankan checklist.

## Ditanyakan ke pemilik
Versi Windows PT, disk backup, IP, CA internal, izin Tailscale, akun SMTP.

## Prompt lanjutan
> Lanjutkan branch feat/windows-deployment di Tools-Management-System. Baca docs/HANDOFF.md. Hasil workflow atau log instalasi: ____. Perbaiki, jangan push tanpa izin. Commit hanya atas nama randkurn.
