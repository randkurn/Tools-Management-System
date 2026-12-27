# Panduan operator

Alamat aplikasi: `https://________`

## Sehari-hari
Nyalakan PC server dan tunggu 3 menit. Aplikasi menyala sendiri, tanpa login.

## TMS Server Manager
Klik dua kali ikon **TMS Server Manager** di Desktop server, lalu pilih **Yes** pada permintaan izin. Menutup Manager tidak mematikan server.

| Tombol | Kegunaan |
|---|---|
| Start / Stop / Restart Server | Menyalakan, mematikan, mengulang aplikasi |
| Health Check | Memeriksa apakah aplikasi dan database sehat |
| Buka Aplikasi / Salin Alamat | Membuka atau menyalin alamat untuk komputer lain |
| Backup Database | Menyimpan data transaksi |
| Backup File | Menyimpan foto dan arsip foto |
| Restore | Mengembalikan data lama. Hubungi developer dulu |
| Update GitHub / Update dari File | Memasang versi baru, sesudah konfirmasi |
| Lihat Log / Folder Log | Catatan kesalahan |
| Kirim Diagnosa | Membuat file zip di Desktop untuk developer |
| Keluar | Menutup Manager |

Bagian atas menunjukkan status aplikasi, database, backup terakhir, dan alamat. Kotak bawah menunjukkan SELESAI atau GAGAL.

## Bila bermasalah
1. Tekan Restart Server, tunggu, tekan Health Check.
2. Bila muncul "Database tidak bisa dihubungi", data **tidak tersimpan**. Catat di kertas dan restart PC lewat menu Start.
3. Bila masih bermasalah, tekan Kirim Diagnosa dan kirim zip-nya ke developer. Jangan kirim password.

Backup berjalan sendiri tiap pukul 12.00.

## Uninstall (hanya Admin IT)
Settings, Apps, Tool Management System. Data, database, dan backup tidak ikut terhapus.

Developer: ________
