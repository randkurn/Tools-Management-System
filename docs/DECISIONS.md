# Decision log implementasi

Dokumen sumber: Phase 3 (desain) > Phase 2 (kebutuhan) > Phase 4–5. Keputusan B1–B10 di Phase 3 Bab 1 dipakai apa adanya. Catatan di bawah berisi keputusan baru selama implementasi dan konflik antardokumen.

## Keputusan teknis

| ID | Keputusan | Alasan |
|---|---|---|
| D01 | Dua role database: `tms_owner` (pemilik skema, migrasi, seed) dan `tms_app` (runtime). Migrasi memberi `tms_app` hak SELECT/INSERT/UPDATE/DELETE lalu mencabut UPDATE, DELETE, TRUNCATE pada `audit_logs`. | Phase 3 Bab 4.4 meminta audit append-only lewat REVOKE. Ini hanya berlaku bila aplikasi tidak terhubung sebagai pemilik tabel. TC-SEC-13 membuktikannya. |
| D02 | `GET /api/auth/csrf` ditambahkan. | Phase 3 Bab 5 mewajibkan `X-CSRF-Token` untuk semua non-GET, termasuk login. Klien butuh token sebelum login. |
| D03 | Endpoint tambahan: `/staff/directory`, `/staff/me/qr`, `/staff/me/qr-payload`, `/users/:id/qr/regenerate`, `/staff/:id/qr/regenerate`, `/overdue/:id/resend-email`, `/notifications/read-all`, `/notifications/email-outbox`. Semua ada di `docs/openapi.yaml` dan diberi tanda *tambahan*. | Phase 3 Bab 7.4 meminta tombol kirim ulang email di Overdue Alert dan regenerate QR untuk semua tipe; filter History per TM butuh daftar nama TM tanpa membuka `/api/staff` (khusus Admin). |
| D04 | `DELETE /api/tools/:id`: tanpa histori → 204 dan baris dihapus; punya histori → 200 `{ mode: "deactivated" }`. | Phase 3 menulis "204; 409 jika punya histori (tool dinonaktifkan)". Mengembalikan 409 untuk aksi yang berhasil membingungkan UI. A12 mengizinkan TM menghapus tool tanpa histori. Tool yang sedang dipinjam/pending tetap 409. |
| D05 | Kode transaksi `TRX-YYYYMMDD-NNNN` memakai tanggal WIB dan sequence global. Nomor tidak diulang dari 1 tiap hari. | Unik dijamin sequence database tanpa lock tambahan. |
| D06 | Laporan hilang tanpa transaksi aktif langsung berstatus `slot_decision = released`. | Tidak ada slot yang perlu diputuskan Admin. |
| D07 | Keputusan slot `released` menutup laporan (`status = closed`) dan transaksi menjadi `lost_closed`. `retained` membiarkan laporan open dan transaksi `lost_open` (slot tetap terpakai). | BR-02 + FR-24. Admin dapat melepas slot nanti hanya lewat perbaikan data karena keputusan bersifat sekali. |
| D08 | Tool Lost dapat dipulihkan ke Available hanya oleh Admin, setelah slot diputuskan. | Tool yang ditemukan kembali perlu jalur resmi; dokumen tidak mengatur. |
| D09 | Return rusak menyetel `tools.condition = damaged`; mengembalikan tool Maintenance ke Available menyetel kondisi `good`. | FR-16. |
| D10 | Email: transport `file` di dev (tersimpan di `backend/var/outbox`), `smtp` di produksi, `test` di Vitest. Percobaan pertama langsung saat mark-lost, sisanya oleh scheduler tiap menit sampai 3 kali. Gagal final → `email_status = failed` + notifikasi in-app ke Admin. | Akun SMTP belum ada (B8). Prompt menyarankan mailhog; transport file tidak butuh layanan tambahan di Windows. |
| D11 | Notifikasi in-app memakai satu flag `is_read` per baris, bukan per staf. | Skema Phase 3 tidak punya tabel penerima. Cukup untuk tim gudang kecil; catat bila nanti butuh per orang. |
| D12 | Jam bisnis lewat `clock` di backend. Test memajukan jam untuk overdue, hold pending, lockout, dan idle timeout. | Phase 5 meminta uji overdue dengan jam yang dapat dimanipulasi. |
| D13 | Idle timeout sesi 30 menit (`SESSION_IDLE_MINUTES`), dicek di server dan cookie rolling. | NFR-05. Nilai tidak ditentukan dokumen. |
| D14 | Login: rate limit 30 request/15 menit per IP + lockout 5 kali/15 menit per akun. | TC-SEC-10 menerima 429 atau 423. |
| D15 | Status `maintenance` memakai warna #A0612B (karat) + ikon kunci pas. | Phase 3 Bab 7.5 tidak memberi warna untuk Maintenance. Lima warna lain dipakai persis. |
| D16 | Font IBM Plex Sans/Mono dibundel lewat `@fontsource`. Tidak ada aset dari CDN. | Server berjalan di LAN dan bisa tanpa internet. |
| D17 | Semua sudut 0 (tanpa rounded corner), termasuk radio/checkbox. | Permintaan pengguna. |
| D18 | Backend mendengarkan `127.0.0.1:3000` (env `HOST`). Di produksi hanya Nginx yang terbuka ke LAN. | Phase 3 Bab 3.2. |
| D19 | Dev Windows memakai cluster PostgreSQL 18 terpisah di `.pgdata` port 5433 (`npm run db:local`). | Password superuser PostgreSQL lokal tidak diketahui; cluster terpisah tidak mengganggu instalasi yang ada. |
| D20 | Akun demo dibuat dengan password acak, dicetak sekali dan disimpan di `backend/var/demo-credentials.txt` (di-ignore Git). `create-admin` menanyakan password secara interaktif. | Larangan password di kode. |
| D21 | Foto wajib untuk tool baru, setiap peminjaman, dan setiap pengembalian (kondisi baik maupun rusak). Foto transaksi tidak bisa diubah atau dihapus (trigger database). Guest hanya melihat foto barang. File disimpan di `PHOTO_DIR`, metadata di tabel `photos`; browser mengecilkan foto ke sisi terpanjang 1280 px sebelum dikirim. | Permintaan pengguna, di luar dokumen Phase 2–5. Tool lama tanpa foto tetap bisa dipinjam dan fotonya ditambahkan lewat Edit. |
| D22 | Tool Master memilih batas kembali saat peminjaman: durasi (jam/hari) atau tanggal dan jam. `borrow_duration_hours` menjadi nilai awal, `max_borrow_hours` (default 720 jam) menjadi batas terlama. | Permintaan pengguna; memperluas BR-03 yang memakai satu durasi untuk semua. |
| D23 | Foto diarsipkan per bulan (ZIP) lalu file yang lebih lama dari `photo_retention_months` (default 6) dihapus setelah masuk arsip. Baris `photos` tetap ada dengan `archived_in` dan `purged_at`. Integrasi Drive lewat folder tersinkron (`PHOTO_ARCHIVE_DIR`) atau unduh manual, tanpa API Google. | Permintaan pengguna agar storage tidak penuh. Cara ini tidak butuh akun atau kunci Google di server. |
| D24 | `npm run lan` melayani aplikasi dengan HTTPS dan sertifikat buatan sendiri dari Node, tanpa Nginx. Hanya untuk uji coba dari HP; `npm run dev` tetap hanya menerima koneksi dari laptop. | Kamera browser di HP butuh HTTPS. |

## Arah desain UI (unslop)

- Produk: sistem tool crib gudang alat; Tool Master memindai QR untuk pinjam/kembali, papan status publik untuk semua orang.
- Karakter: presisi, kokoh, terbaca dari jarak lengan.
- Dunia: gudang alat workshop, pegboard, label aset berstempel, rak baja.
- Momen: papan status di Home (grid label aset dengan strip warna status) dan stepper scanner 3 langkah dengan countdown hold.
- Signature: kode aset mono dalam kotak bergaris (TL-0001) dan strip status 6 px di kiri setiap label.
- Netral abu-abu grafit, satu aksen navy #1F3864 dari Phase 3, warna status hanya untuk status dan selalu disertai ikon + teks.

## Konflik dokumen

| Konflik | Keputusan |
|---|---|
| DELETE tool: "204; 409 jika punya histori" | D04 |
| Prompt menyebut Node 20 dan PostgreSQL 16; mesin dev memakai Node 24 dan PostgreSQL 18 | Kode memakai fitur yang tersedia di Node ≥ 20 dan PostgreSQL ≥ 13. Versi aktual dicatat saat instalasi server. |
| Role matrix: TM "Ubah status tool (terbatas)" | TM boleh available ↔ maintenance. Lost → available khusus Admin (D08). |

## Masih menunggu stakeholder

| Item | Pemilik | Dampak bila belum diputuskan |
|---|---|---|
| Akun SMTP (A5) dan penerima email kehilangan (A7/B8) | Irham, Choeron | Email tersimpan sebagai `failed` dan bisa dikirim ulang setelah diisi di Settings/.env |
| Hostname dan sertifikat HTTPS (B5) | Choeron | Kamera HP butuh HTTPS; scanner USB dan input manual tetap jalan |
| OS dan spesifikasi server (A3, NFR-14) | Choeron | Panduan memberi contoh Ubuntu dan Windows |
| Jumlah pengguna bersamaan (A14) | Humas | Pool koneksi 15 cukup untuk target sementara 20 |
