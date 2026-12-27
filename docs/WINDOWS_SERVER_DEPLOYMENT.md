# Instalasi di server Windows

Status: skrip instalasi **belum pernah dijalankan di Windows**. Coba dulu di PC atau VM uji.

## Kebutuhan

- Windows Server 2019 ke atas atau Windows 10 1809 ke atas, 64-bit.
- Node.js 20 LTS atau lebih baru, terpasang untuk semua user.
- PostgreSQL 13 atau lebih baru dari installer resmi, beserta password user `postgres`.
- Nginx for Windows (folder hasil ekstrak) dan `nssm.exe`, keduanya dari situs resmi.
- Internet saat instalasi dan update. Pemakaian harian tidak butuh internet.

Skrip memakai NSSM, bukan PM2, karena service Windows hidup tanpa ada user yang login.

## Instalasi

1. Developer: `node installer/build.mjs v1.1.0`, lalu isi `usb\prasyarat` (lihat `BACA-DULU.txt`).
2. Server: klik dua kali `TMS-Setup-v1.1.0.exe`. Wizard menanyakan IP, hostname, folder backup, password `postgres`, dan akun Admin.

Wizard memasang Node.js dan PostgreSQL dari folder prasyarat bila belum ada, lalu membuat database, service, sertifikat, firewall, jadwal backup, dan pintasan **TMS Server Manager**.

Bila gagal di tengah, baca `TROUBLESHOOTING.md`. Installer tidak menyentuh database `tms_db` yang sudah ada tanpa `.env`.

Windows Server Core tidak punya GUI: jalankan `C:\TMS\scripts\manager.ps1 -Menu`.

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
