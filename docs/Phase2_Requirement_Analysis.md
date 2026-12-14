## SHEET Ringkasan
| Tool Management System – Phase 2: Requirement Analysis |
| Total FR | 34 |
| FR Must | 30 |
| FR Should | 3 |
| FR Could | 1 |
| FR selesai | 0 |
| Total NFR | 14 |
| Total User Story | 16 |
| Total Use Case | 8 |
| Total Business Rule | 8 |
| Total Acceptance Criteria | 14 |
| AC lulus | 0 |
| Catatan: kolom Status (FR, Acceptance) dan PIC diisi tim; ringkasan terhitung otomatis. |
## SHEET PRD
| Item | Isi |
| Produk | Tool Management System |
| Visi | Satu sumber kebenaran status alat, peminjaman tercatat, dapat diaudit |
| Pengguna | Admin, Tool Master (TM), Guest, Peminjam terdaftar (tanpa login; diidentifikasi via QR) |
| Platform | Web, akses via LAN |
| Prioritas | MoSCoW: M = Must, S = Should, C = Could |
| Keputusan 1 | Peminjam terdaftar tidak login; identitas dibuktikan QR User yang dipindai TM |
| Keputusan 2 | TM login dengan password; QR TM dipindai sebagai konfirmasi otorisasi dan harus cocok dengan sesi login |
| Keputusan 3 | QR hanya berisi ID acak (UUID/token), divalidasi ke database |
| Keputusan 4 | Status tool: Available, Pending Authorization, Borrowed, Overdue, Lost, Maintenance/Damaged |
| Keputusan 5 | Overdue dihitung dari Due Date (default 24 jam, diubah Admin) |
## SHEET FR
| ID | Kebutuhan | Prioritas | Status | PIC |
| FR-01 | Login/logout Admin dan TM (password hash, session) | M | Belum |  |
| FR-02 | Guest melihat Home tanpa login | M | Belum |  |
| FR-03 | RBAC divalidasi di backend untuk semua endpoint | M | Belum |  |
| FR-04 | Home: total, available, borrowed, overdue, lost, daftar pinjam, durasi telat | M | Belum |  |
| FR-05 | Indikator warna: hijau, kuning, merah, abu-abu, biru | M | Belum |  |
| FR-06 | Pencarian dan filter kategori tool | M | Belum |  |
| FR-07 | CRUD tool (ID unik, kategori, brand, model, serial, kondisi) | M | Belum |  |
| FR-08 | Generate, unduh, cetak QR Tool otomatis | M | Belum |  |
| FR-09 | CRUD/deactivate user, QR User unik | M | Belum |  |
| FR-10 | Kelola akun TM (Admin) dan QR TM | M | Belum |  |
| FR-11 | Borrowing: scan QR TM, User, Tool lalu validasi | M | Belum |  |
| FR-12 | Validasi: QR aktif, kuota, status Available, hak TM | M | Belum |  |
| FR-13 | Transaksi sukses: status Borrowed, simpan peminjam, otorisator, timestamp, Due Date | M | Belum |  |
| FR-14 | Gagal: tampilkan alasan, tidak ada perubahan data | M | Belum |  |
| FR-15 | Returning: scan QR TM dan Tool, cek transaksi aktif | M | Belum |  |
| FR-16 | Cek kondisi: baik lalu Available; rusak lalu Maintenance/Damaged | M | Belum |  |
| FR-17 | Kuota maks. 5 tool aktif per user (Overdue dan Lost tetap menghitung) | M | Belum |  |
| FR-18 | Kuota anti race-condition (DB transaction + row lock) | M | Belum |  |
| FR-19 | Scheduler overdue otomatis (cron/node-cron, interval 1 menit) | M | Belum |  |
| FR-20 | Hitung dan tampilkan durasi overdue | M | Belum |  |
| FR-21 | TM menandai tool Lost dengan konfirmasi dan keterangan | M | Belum |  |
| FR-22 | Email otomatis 'Tool Lost – Replacement Purchase Request' | M | Belum |  |
| FR-23 | Replacement Request dengan status Pending, Approved, Rejected, Purchased, Received | M | Belum |  |
| FR-24 | Pelepasan slot tool Lost hanya oleh Admin | M | Belum |  |
| FR-25 | History: filter (tanggal, user, tool, TM, status), search, detail | M | Belum |  |
| FR-26 | Export CSV/Excel history | S | Belum |  |
| FR-27 | Histori tidak dapat dihapus (soft delete/nonaktif) | M | Belum |  |
| FR-28 | In-app notification (overdue, lost, borrow, return) | M | Belum |  |
| FR-29 | Email notification overdue ke peminjam/admin | S | Belum |  |
| FR-30 | WhatsApp notification (butuh API resmi) | C | Belum |  |
| FR-31 | System Settings: durasi pinjam, email, batas info publik | M | Belum |  |
| FR-32 | Audit log semua aksi penting | M | Belum |  |
| FR-33 | Laporan overdue dan lost | S | Belum |  |
| FR-34 | Dashboard update real-time (polling 5 detik atau WebSocket/SSE) | M | Belum |  |
## SHEET NFR
| ID | Kategori | Kebutuhan | Ukuran |
| NFR-01 | Performa | Respons halaman/API | ≤ 2 detik (LAN, beban normal) |
| NFR-02 | Performa | Transaksi scan sampai selesai | ≤ 1 menit |
| NFR-03 | Keamanan | Hash password | bcrypt/argon2 |
| NFR-04 | Keamanan | Proteksi SQLi, XSS, CSRF | Query parameterized, validasi input, token CSRF |
| NFR-05 | Keamanan | Sesi | Cookie HttpOnly, timeout idle |
| NFR-06 | Keandalan | Backup DB | Harian otomatis, uji restore |
| NFR-07 | Ketersediaan | Aplikasi auto-start saat server restart | Service/PM2/systemd |
| NFR-08 | Kegunaan | Responsive (HP, tablet, desktop) | Uji di 3 ukuran layar |
| NFR-09 | Kompatibilitas | Browser modern (Chrome/Edge/Firefox) | Kamera butuh HTTPS atau localhost |
| NFR-10 | Maintainability | Kode modular, dokumentasi API | Swagger/OpenAPI |
| NFR-11 | Auditabilitas | Log tidak bisa diubah via UI | Append-only |
| NFR-12 | Konkurensi | Multi-user bersamaan | Jumlah target perlu keputusan (sementara 20) |
| NFR-13 | Zona waktu | Semua timestamp konsisten | Simpan UTC, tampil WIB |
| NFR-14 | Kapasitas | Spesifikasi server belum diketahui | Dicek Choeron, tidak diasumsikan |
## SHEET Role_Matrix
| Fitur | Admin | TM | Guest |
| Home (status publik) | Y | Y | Y |
| Info peminjam di Home | Y | Y | Terbatas (setting) |
| CRUD tool | Y | Y (hapus sesuai kebijakan) | N |
| Ubah status tool | Y | Y (terbatas) | N |
| CRUD user | Y | Tambah/Edit | N |
| Kelola akun TM | Y | N | N |
| Generate QR | Y | Y | N |
| Borrow/Return | Y | Y | N |
| Mark Lost | Y | Y | N |
| Lepas slot Lost | Y | N | N |
| Replacement request (buat) | Y | Y | N |
| Ubah status pengadaan | Y | N | N |
| History | Y | V (hapus dilarang) | N |
| Hapus history | N | N | N |
| Laporan overdue/lost | Y | Y | N |
| System Settings | Y | N | N |
| Audit log | Y | N | N |
| Keterangan | Y = boleh, N = tidak, V = lihat saja |  |  |
## SHEET User_Stories
| ID | Sebagai | Saya ingin | Agar | FR |
| US-01 | Guest | melihat status alat tanpa login | tahu ketersediaan | FR-02, 04 |
| US-02 | Guest | mencari dan memfilter alat | cepat menemukan alat | FR-06 |
| US-03 | TM | login | mengakses fitur operasional | FR-01 |
| US-04 | TM | memindai 3 QR untuk meminjamkan | transaksi cepat dan valid | FR-11–13 |
| US-05 | TM | melihat alasan penolakan | bisa memberi tahu peminjam | FR-14 |
| US-06 | TM | memproses pengembalian dan cek kondisi | alat rusak tidak langsung tersedia | FR-15–16 |
| US-07 | TM | menandai alat hilang | pengadaan diproses | FR-21–23 |
| US-08 | TM | mencetak QR tool | alat dapat diidentifikasi | FR-08 |
| US-09 | Admin | mengatur durasi pinjam | sesuai kebijakan | FR-31 |
| US-10 | Admin | memutuskan slot tool Lost | tanggung jawab jelas | FR-24 |
| US-11 | Admin | melihat audit log | menelusuri aktivitas | FR-32 |
| US-12 | Admin | mengelola akun TM | akses terkontrol | FR-10 |
| US-13 | Admin/TM | melihat dan export history | pelaporan | FR-25–26 |
| US-14 | Peminjam | dibatasi 5 alat | alat terdistribusi adil | FR-17 |
| US-15 | Admin/TM | melihat overdue otomatis | tindak lanjut cepat | FR-19–20 |
| US-16 | Penerima email | menerima detail alat hilang | memproses pembelian | FR-22 |
## SHEET Use_Cases
| UC | Nama | Aktor | Pra-kondisi | Alur utama | Alur alternatif |
| UC-01 | Login | Admin, TM | Akun aktif | Input kredensial, validasi, sesi dibuat | Salah password: ditolak, dicatat; gagal berulang: lockout sementara |
| UC-02 | Borrow Tool | TM | TM login, tool Available | Scan TM, User, Tool; validasi; simpan; tool Borrowed; update dashboard | QR tidak valid/nonaktif, kuota penuh, tool tidak Available, TM tidak berhak: tolak dan tidak ada perubahan |
| UC-03 | Return Tool | TM | Ada transaksi aktif | Scan TM dan Tool; cek kondisi; catat waktu; Available; slot kembali | Rusak: Maintenance/Damaged; tidak ada transaksi aktif: tolak |
| UC-04 | Deteksi Overdue | Sistem | Transaksi aktif | Scheduler bandingkan now dan Due Date; status Overdue; notifikasi | Tool dikembalikan: Overdue selesai, durasi final tersimpan |
| UC-05 | Mark Lost | TM | Tool terdaftar | Pilih tool, konfirmasi, isi keterangan; status Lost; email; replacement request | Email gagal: antrean retry, request tetap dibuat |
| UC-06 | Kelola Tool/User | Admin, TM | Login | CRUD dan generate QR | Duplikat serial/email: ditolak |
| UC-07 | Update Pengadaan | Admin | Request ada | Ubah status Pending→Approved→Purchased→Received | Rejected: selesai |
| UC-08 | Lihat History | Admin, TM | Login | Filter, detail, export | - |
## SHEET Business_Rules
| ID | Aturan |
| BR-01 | 1 tool = 1 QR aktif; 1 tool maksimal 1 transaksi aktif |
| BR-02 | Slot user = jumlah transaksi aktif (Borrowed, Overdue, Lost belum diputuskan) ≤ 5 |
| BR-03 | Due Date = waktu pinjam + durasi setting (default 24 jam) |
| BR-04 | Overdue = now > Due Date dan belum return; durasi = now − Due Date |
| BR-05 | Tool Maintenance/Damaged tidak dapat dipinjam |
| BR-06 | Pending Authorization = transaksi tervalidasi sebagian, otomatis batal setelah timeout (usulan 5 menit) |
| BR-07 | User nonaktif tidak dapat meminjam; histori tetap |
| BR-08 | Hapus tool/user = nonaktif (soft delete) bila punya histori |
## SHEET Acceptance
| ID | Given | When | Then | Status |
| AC-01 | Guest | buka Home | data tampil tanpa login; halaman internal/API admin menolak (401/403) | Belum |
| AC-02 | 3 QR valid dan kuota < 5 | TM submit borrow | tool Borrowed; transaksi lengkap (peminjam, otorisator, timestamp, Due Date) | Belum |
| AC-03 | User punya 5 tool aktif | borrow ke-6 | ditolak 'Borrowing Limit Reached…'; tidak ada perubahan data | Belum |
| AC-04 | 2 request borrow bersamaan untuk slot terakhir | diproses | hanya 1 berhasil | Belum |
| AC-05 | QR tidak valid/nonaktif/palsu | scan | ditolak dengan pesan error jelas | Belum |
| AC-06 | Transaksi aktif | return kondisi baik | tool Available, slot kembali, waktu aktual tersimpan | Belum |
| AC-07 | Transaksi aktif | return kondisi rusak | status Maintenance/Damaged, bukan Available | Belum |
| AC-08 | Due Date terlewat | scheduler jalan | status Overdue merah, durasi benar (24 jam pada 12 Nov 09.00 untuk Due 11 Nov 09.00) | Belum |
| AC-09 | Tepat pada Due Date | cek status | belum Overdue (overdue jika now > Due Date) | Belum |
| AC-10 | TM mark Lost | submit | status Lost, lost report, replacement request Pending, email berisi semua field wajib | Belum |
| AC-11 | User/tool nonaktif | lihat history | histori tetap dapat dilihat | Belum |
| AC-12 | Aksi penting | terjadi | audit log tercatat (siapa, apa, kapan) | Belum |
| AC-13 | Peran User/TM | akses fitur Admin via API | 403 | Belum |
| AC-14 | Manipulasi kuota dari frontend | submit | backend tetap menolak | Belum |
## SHEET Keputusan
| ID | Pertanyaan | Rekomendasi | Keputusan Stakeholder |
| A12 | Apakah TM boleh menghapus tool? | Hanya jika tidak punya histori, selain itu nonaktif |  |
| A13 | Timeout Pending Authorization? | 5 menit |  |
| A14 | Jumlah pengguna bersamaan? | Konfirmasi Humas |  |
| A15 | Peminjam punya akun login juga? | Tidak untuk MVP |  |
| A16 | Mark Lost saat tool masih Borrowed: slot lepas otomatis? | Tidak, hanya Admin |  |