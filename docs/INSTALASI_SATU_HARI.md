# Instalasi satu hari

## H-1 (di laptop, butuh internet)

1. Uji di Windows: workflow `windows-install` hijau, atau instalasi penuh di PC/VM uji. Jangan berangkat tanpa salah satunya.
2. `node installer/build.mjs v1.1.0` (butuh Git dan NSIS).
3. Isi `usb\prasyarat`: installer Node.js (major sama dengan laptop), installer PostgreSQL, folder `nginx`, `nssm.exe`.
4. Latihan penuh di PC atau VM Windows lain, internet dimatikan.
5. Salin folder `usb` ke dua flashdisk.
6. Kirim ke IT PT: minta hak Administrator, IP tetap, disk backup, dan izin memasang sertifikat di HP.

## Hari H

| Jam | Langkah | Selesai bila |
|---|---|---|
| 08.00 | Catat versi Windows, IP, disk. Minta IT mengunci IP. Sambungkan LAN dan UPS | IP tetap |
| 08.30 | Pasang Node.js, lalu PostgreSQL (port 5432). Password `postgres` dicatat dan dipegang PT | `node -v` jalan, service PostgreSQL Running |
| 09.15 | Salin folder `usb` ke `C:\tms-usb`. Klik dua kali `TMS-Setup-v1.1.0.exe`, pilih Yes | Muncul "TERPASANG" |
| 10.00 | Di PC server buka `https://<IP>`, login Admin | Halaman tampil |
| 10.30 | PC client: buka `http://<IP>/ca.crt`, pasang ke Trusted Root, buka `https://<IP>` | Tanpa peringatan |
| 11.00 | HP: pasang `ca.crt`, buka aplikasi, izinkan kamera | QR terbaca |
| 11.30 | Buat akun Tool Master, masukkan beberapa tool dan user, cetak QR | Data tersimpan |
| 13.00 | Jalankan `PT_INSTALLATION_CHECKLIST.md` bagian Uji terima | Semua dicentang |
| 14.30 | Restart PC tanpa login, buka dari client | Aplikasi tampil |
| 15.00 | `backup.ps1`, salin `ca.key` ke media offline | `Backup OK` |
| 15.30 | Latih operator dengan `PT_OPERATOR_GUIDE.md`, tanda tangan | Serah terima |

Instalasi di server tidak butuh internet dengan paket ini. SmartScreen memperingatkan karena `.exe` belum ditandatangani: More info, Run anyway, sesudah hash cocok dengan `SHA256SUMS.txt`.

## Bila waktu mepet

Wajib sebelum Go-Live: instalasi, HTTPS di perangkat scan, pinjam dan kembali dengan foto, backup, restart otomatis.

Boleh menyusul: email SMTP, Tailscale, arsip Google Drive, salinan backup kedua, impor data massal, hostname `tools.local` (pakai IP).

## Batas berhenti

Bila jam 12.00 aplikasi belum bisa dibuka di PC server, jalankan `diagnostics.ps1`, jangan pakai data asli, dan jadwalkan lanjutan. Jangan memakai `npm run dev` atau `npm run lan` sebagai server produksi.
