# Update aplikasi

Server tidak menarik kode tanpa diminta. Operator atau developer menekan tombol, membaca versinya, lalu mengonfirmasi.

## Membuat rilis (developer, butuh Node.js, Git, NSIS)

```powershell
node installer/build.mjs v1.2.0
```

Yang dipaket adalah commit HEAD. Di GitHub, buat Release dengan tag `v1.2.0` dan lampirkan `usb\tms-v1.2.0.zip`. Menerbitkan Release berarti menyetujuinya; draft dan pre-release diabaikan.

## Memasang di server

- **Update GitHub** di Manager: butuh internet. Repo publik, jadi tanpa token. SHA256 diambil dari GitHub. Hash ini menjaga keutuhan unduhan, tidak melindungi bila akun GitHub dibajak, jadi aktifkan 2FA.
- **Update dari File**: salin zip dan `.sha256` dari flashdisk. Tidak butuh internet.

`update.ps1` memeriksa hash, meminta `LANJUT` bila database berubah, menghentikan web dan aplikasi, backup, migrasi, pindah versi, health check. Bila gagal, database dan versi lama dikembalikan. Hasil di `C:\TMS\state\deploy.json`.

## Aturan rilis
- Tambah migrasi baru, jangan ubah yang sudah dirilis.
- Downgrade ditolak bila database punya migrasi yang tidak ada di paket.
- Perubahan konfigurasi Nginx atau service diterapkan manual.
