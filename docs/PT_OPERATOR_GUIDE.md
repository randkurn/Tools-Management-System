# Panduan operator

Alamat aplikasi: `https://________`

## Menyalakan server
Tekan tombol power, tunggu 2 sampai 3 menit. Tidak perlu login atau membuka terminal.

## Memeriksa status
Buka alamat aplikasi. Bisa juga buka `https://<IP>/api/health`: `"status":"ok"` berarti sehat.

Di server: klik Start, ketik PowerShell, klik kanan, Run as administrator:

```powershell
C:\TMS\scripts\status.ps1
```

## Restart layanan

```powershell
C:\TMS\scripts\stop.ps1
C:\TMS\scripts\start.ps1
```

Bila masih bermasalah, restart PC lewat menu Start. Jangan tahan tombol power.

## Tanda database bermasalah
Muncul pesan "Database tidak bisa dihubungi. Data TIDAK tersimpan." Catat peminjaman di kertas, restart PC, hubungi developer bila pesan masih muncul. Masukkan catatan kertas setelah normal.

## Backup
Jalan otomatis tiap pukul 12.00. Untuk backup manual:

```powershell
C:\TMS\scripts\backup.ps1
```

Harus muncul `Backup OK`.

## Menghubungi developer

```powershell
C:\TMS\scripts\diagnostics.ps1
```

Kirim file zip di Desktop beserta jam kejadian dan foto layar. Jangan kirim password.

Developer: ________
