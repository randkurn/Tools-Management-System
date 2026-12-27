# Update aplikasi

Deploy manual lewat VPN. Server tidak menarik kode sendiri dari GitHub dan tidak menyimpan token GitHub.

## Alur

1. Developer: merge, `npm test`, tag `vX.Y.Z`, `make-release.ps1`, catat SHA256. Zip boleh ditaruh di GitHub Releases.
2. Kirim zip ke server lewat RDP.
3. Server, di luar jam kerja:

```powershell
C:\TMS\scripts\update.ps1 -Package C:\tmp\tms-v1.2.0.zip -Sha256 <hash>
```

`update.ps1` memeriksa hash, membangun versi baru saat versi lama masih jalan, meminta `LANJUT` bila ada migrasi, mematikan Nginx dan aplikasi, backup, migrasi, memindahkan junction, lalu health check. Nginx baru menyala sesudah versi baru sehat, sehingga tidak ada transaksi pengguna yang hilang saat rollback.

Bila gagal, skrip memulihkan database dari backup tadi (hanya bila migrasi sempat jalan) dan kembali ke versi lama. Hasilnya ada di `C:\TMS\state\deploy.json`, log di `C:\TMS\logs\update_*.log`.

## Aturan rilis

- Tambah migrasi baru, jangan ubah yang sudah dirilis.
- Utamakan perubahan yang menambah (kolom atau tabel baru). Baca ulang setiap `DROP` dan `DELETE`.
- Downgrade ditolak bila database sudah punya migrasi yang tidak ada di paket.
- `npm ci` butuh internet. Bila server tidak boleh online, proses ini perlu diubah.
- Perubahan pada konfigurasi Nginx atau service tidak ikut ter-update. Terapkan manual.

Simpan dua versi terakhir di `C:\TMS\releases`, hapus yang lebih lama.
