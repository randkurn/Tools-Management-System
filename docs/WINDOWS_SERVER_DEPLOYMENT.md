# Instalasi di server Windows

Status: skrip instalasi **belum pernah dijalankan di Windows**. Coba dulu di PC atau VM uji.

## Kebutuhan

- Windows Server 2019 ke atas atau Windows 10 1809 ke atas, 64-bit.
- Node.js 20 LTS atau lebih baru, terpasang untuk semua user.
- PostgreSQL 13 atau lebih baru dari installer resmi, beserta password user `postgres`.
- Nginx for Windows (folder hasil ekstrak) dan `nssm.exe`, keduanya dari situs resmi.
- Internet saat instalasi dan update. Pemakaian harian tidak butuh internet.

Skrip memakai NSSM, bukan PM2, karena service Windows hidup tanpa ada user yang login.

## Buat paket rilis (PC developer)

Naikkan versi, commit, lalu:

```powershell
git tag -a v1.1.0 -m "Rilis 1.1.0"
```

```powershell
.\scripts\windows\make-release.ps1 -Tag v1.1.0
```

Hasilnya `releases\tms-v1.1.0.zip` dan SHA256. Kirim hash lewat jalur yang berbeda dari file zip. Butuh Git 2.38 atau lebih baru.

## Instalasi (server, PowerShell Administrator)

Ekstrak zip ke folder sementara, masuk ke folder itu, lalu:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\windows\install.ps1 -Package C:\tmp\tms-v1.1.0.zip -Sha256 <hash> -ServerIp 192.168.1.10 -NssmPath C:\tmp\nssm.exe -NginxDir C:\tmp\nginx -BackupDir D:\backup\tms -BackupMirrorDir E:\tms
```

Installer menjalankan preflight, membuat database dan role dengan password acak, migrasi, seed dasar (tanpa data demo), akun Admin pertama, sertifikat, service, firewall, jadwal backup (12.00) dan health check (tiap 5 menit).

Bila gagal di tengah: perbaiki penyebabnya, jalankan `uninstall.ps1` jika service sudah terbuat, lalu ulangi. Tambahkan `-SkipAdmin` bila akun Admin sudah dibuat. Installer berhenti bila database `tms_db` sudah ada tanpa `.env`, dan tidak menyentuh isinya.

Untuk instalasi dari flashdisk tanpa internet, ikuti [INSTALASI_SATU_HARI.md](INSTALASI_SATU_HARI.md). Masalah umum: [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

## Susunan folder

```
C:\TMS\releases\vX.Y.Z   kode tiap versi
C:\TMS\current           junction ke versi aktif
C:\TMS\config\.env       rahasia (hanya Administrator, SYSTEM, LocalService)
C:\TMS\data              foto dan arsip
C:\TMS\certs, logs, state, nginx, scripts
```

## Autostart

`postgresql-x64-NN` menyala dulu, lalu `tms-app` (bergantung pada PostgreSQL), lalu `tms-nginx`. NSSM menyalakan ulang proses yang crash. Matikan sleep dan hibernate, dan aktifkan "Restore on AC power loss" di BIOS.

## Akses LAN

Minta IT mengunci IP server (DHCP reservation atau static).

| Dari | Cara |
|---|---|
| PC server | `https://<IP>` |
| PC Tool Master | `https://<IP>` atau `https://tools.local` |
| HP | `https://<IP>`, di Wi-Fi yang sama |
| Scanner USB | Colok ke PC Tool Master, mode keyboard dengan akhiran Enter, kursor di kolom scan |

`tools.local` tidak otomatis dikenali. Tambahkan record di DNS router, atau baris `192.168.1.10 tools.local` di `C:\Windows\System32\drivers\etc\hosts` tiap PC. HP sulit diubah hosts-nya, jadi pakai IP. Akhiran `.local` juga dipakai mDNS; bila bentrok, pilih `tools.lan` saat instalasi.

Hanya port 80 dan 443 yang dibuka, untuk subnet lokal. Jangan buat rule untuk 3000 atau 5432.

## HTTPS

Installer membuat CA lokal (10 tahun) dan sertifikat server (13 bulan). Pasang `C:\TMS\certs\ca.crt` di tiap perangkat:

- Windows: klik dua kali, Install Certificate, Local Machine, Trusted Root Certification Authorities.
- Android: Setelan, Keamanan, Enkripsi & kredensial, Instal sertifikat CA (nama menu beda per merek).
- iOS: pasang profil, lalu aktifkan di Umum, Mengenai, Pengaturan Kepercayaan Sertifikat.

Bila perusahaan punya CA internal, minta sertifikat dari IT dan timpa `tms.crt` dan `tms.key`.

Perbarui sertifikat sebelum habis (tanggalnya muncul di `status.ps1`), atau saat IP berubah:

```powershell
cd C:\TMS\current
node scripts\windows\make-cert.mjs C:\TMS\certs tools.local 192.168.1.10
Restart-Service tms-nginx
```

Bila IP berubah, ubah juga `server_name` di `C:\TMS\nginx\conf\tms.conf`.

Uji kamera di tiap HP sebelum menyatakan selesai.

## Arsip foto ke Google Drive

Service berjalan sebagai LocalService, jadi tidak melihat drive Google Drive milik user. Unduh ZIP dari halaman Penyimpanan foto, atau arahkan `PHOTO_ARCHIVE_DIR` ke disk lokal lain dan beri LocalService hak tulis.
