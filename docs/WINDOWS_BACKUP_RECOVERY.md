# Backup dan pemulihan

## Yang dibackup

Tiap hari pukul 12.00 (atau saat PC menyala berikutnya): dump database yang diverifikasi dengan `pg_restore --list`, foto, arsip foto, dan `.env` tanpa rahasia. Salinan kedua ke `BACKUP_MIRROR_DIR` bila diisi. Dump disimpan 30 hari (`BACKUP_KEEP_DAYS`). Foto di folder backup tidak dihapus otomatis, jadi pantau ruang disk.

Tidak ikut: `ca.key` dan password. Simpan `C:\TMS\certs\ca.key` di flashdisk terkunci. Simpan paket zip rilis yang terpasang.

`BackupDir` berisi data karyawan. Batasi aksesnya untuk Administrator.

```powershell
C:\TMS\scripts\backup.ps1
```

`status.ps1` memberi peringatan bila backup gagal atau lebih dari 26 jam.

## Restore

```powershell
C:\TMS\scripts\restore.ps1 -Dump D:\backup\tms\tms_2026-12-27_120000.dump
```

Skrip meminta nama database sebagai konfirmasi, menghentikan aplikasi, membackup kondisi sekarang, mengosongkan schema, memulihkan dump dan foto, lalu menyalakan aplikasi. Transaksi setelah waktu dump hilang.

## Server rusak total

1. Pasang Windows, Node.js, PostgreSQL.
2. Jalankan `install.ps1` dengan paket versi yang sama dan folder backup baru.
3. Jalankan `restore.ps1` dengan dump terakhir dari disk kedua.
4. Kembalikan `ca.key` dan `ca.crt` ke `C:\TMS\certs`, buat ulang sertifikat server.

## Uji restore

Lakukan sebulan sekali di PC uji, bukan di server produksi. Catat tanggal dan jumlah baris.
