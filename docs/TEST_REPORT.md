# Test Report

Dibuat otomatis oleh `npm run test:report` pada 27/12/2026, 20.49.02 WIB.

Ringkasan: **135 dari 135 test otomatis lulus** (backend Vitest + Supertest terhadap PostgreSQL uji, frontend Vitest + Testing Library).

Status: Lulus = test otomatis lulus. Manual (Choeron) = butuh perangkat/server nyata. Konfigurasi = diverifikasi saat deploy.

## Authentication

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| TC-AUT-01 | Lulus | `backend/tests/auth.test.js` |  |
| TC-AUT-02 | Lulus | `backend/tests/auth.test.js` |  |
| TC-AUT-03 | Lulus | `backend/tests/auth.test.js` |  |
| TC-AUT-04 | Lulus | `backend/tests/auth.test.js` |  |
| TC-AUT-05 | Lulus | `backend/tests/auth.test.js` |  |
| TC-AUT-06 | Lulus | `backend/tests/auth.test.js` |  |
| TC-AUT-07 | Lulus | `backend/tests/auth.test.js` |  |
| TC-AUT-08 | Lulus | `backend/tests/auth.test.js` |  |

## Borrowing

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| TC-BOR-01 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-BOR-02 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-BOR-03 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-BOR-04 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-BOR-05 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-BOR-06 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-BOR-07 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-BOR-08 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-BOR-09 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-BOR-10 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-BOR-11 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-BOR-12 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-BOR-13 | Lulus | `backend/tests/borrow_return.test.js` |  |

## Returning

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| TC-RET-01 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-RET-02 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-RET-03 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-RET-04 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-RET-05 | Lulus | `backend/tests/borrow_return.test.js` |  |

## Overdue

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| TC-OVD-01 | Lulus | `backend/tests/overdue_lost.test.js` |  |
| TC-OVD-02 | Lulus | `backend/tests/overdue_lost.test.js` |  |
| TC-OVD-03 | Lulus | `backend/tests/overdue_lost.test.js` |  |
| TC-OVD-04 | Lulus | `backend/tests/overdue_lost.test.js` |  |
| TC-OVD-05 | Lulus | `backend/tests/overdue_lost.test.js` | Scheduler dipanggil tanpa sesi; di produksi berjalan via node-cron di proses PM2. |
| TC-OVD-06 | Lulus | `backend/tests/overdue_lost.test.js` |  |

## Lost Tool

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| TC-LST-01 | Lulus | `backend/tests/overdue_lost.test.js` |  |
| TC-LST-02 | Lulus | `backend/tests/overdue_lost.test.js` |  |
| TC-LST-03 | Lulus | `backend/tests/overdue_lost.test.js` | Isi email diuji dengan transport tiruan. Pengiriman ke SMTP nyata menunggu akun SMTP (A5/B8). |
| TC-LST-04 | Lulus | `backend/tests/overdue_lost.test.js` |  |
| TC-LST-05 | Lulus | `backend/tests/overdue_lost.test.js` |  |
| TC-LST-06 | Lulus | `backend/tests/overdue_lost.test.js` |  |
| TC-LST-07 | Lulus | `backend/tests/overdue_lost.test.js` |  |

## History, QR, Admin, Konkurensi

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| TC-HIS-01 | Lulus | `backend/tests/history_admin.test.js` |  |
| TC-HIS-02 | Lulus | `backend/tests/crud_qr.test.js` |  |
| TC-HIS-03 | Lulus | `backend/tests/history_admin.test.js` |  |
| TC-HIS-04 | Lulus | `backend/tests/history_admin.test.js` |  |
| TC-QR-01 | Lulus | `backend/tests/crud_qr.test.js` |  |
| TC-QR-02 | Manual (Choeron) | – | Butuh QR tercetak dan perangkat scan terpilih. Label 30 mm tersedia di fitur Cetak label. |
| TC-QR-03 | Lulus | `backend/tests/crud_qr.test.js` |  |
| TC-ADM-01 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-ADM-02 | Lulus | `backend/tests/history_admin.test.js` |  |
| TC-ADM-03 | Lulus | `backend/tests/history_admin.test.js` |  |
| TC-DB-01 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-DB-02 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-NTF-01 | Lulus | `backend/tests/history_admin.test.js` |  |
| TC-BKP-01 | Lulus (verifikasi agen) | – | pg_dump → pg_restore ke DB uji: jumlah tools/transactions/audit_logs/qr_codes dan hash transaksi identik (4 Des 2026). Ulangi mingguan di server. |

## Security

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| TC-SEC-01 | Lulus | `backend/tests/security.test.js` |  |
| TC-SEC-02 | Lulus | `backend/tests/security.test.js` |  |
| TC-SEC-03 | Lulus | `backend/tests/security.test.js` |  |
| TC-SEC-04 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-SEC-05 | Lulus | `backend/tests/crud_qr.test.js` |  |
| TC-SEC-06 | Lulus | `backend/tests/security.test.js` |  |
| TC-SEC-07 | Lulus | `backend/tests/borrow_return.test.js` |  |
| TC-SEC-08 | Lulus | `backend/tests/security.test.js` |  |
| TC-SEC-09 | Lulus | `backend/tests/security.test.js` |  |
| TC-SEC-10 | Lulus | `backend/tests/auth.test.js` |  |
| TC-SEC-11 | Lulus | `backend/tests/auth.test.js` | HttpOnly + SameSite diuji otomatis. Flag Secure (COOKIE_SECURE=true) dan redirect HTTP→HTTPS ada di Nginx, diverifikasi saat deploy. |
| TC-SEC-12 | Konfigurasi (Choeron) | – | PostgreSQL listen_addresses=127.0.0.1 + firewall 5432 ditutup; verifikasi dari perangkat LAN saat deploy. |
| TC-SEC-13 | Lulus | `backend/tests/security.test.js` |  |
| TC-SEC-14 | Lulus | `backend/tests/history_admin.test.js` |  |
| TC-SEC-15 | Lulus | `backend/tests/security.test.js` |  |

## Integration

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| INT-01 | Lulus | `backend/tests/integration.test.js` |  |
| INT-02 | Lulus | `backend/tests/history_admin.test.js` |  |
| INT-03 | Lulus | `backend/tests/borrow_return.test.js` |  |
| INT-04 | Lulus | `backend/tests/overdue_lost.test.js` |  |
| INT-05 | Lulus | `backend/tests/borrow_return.test.js` |  |
| INT-06 | Manual (Choeron) | – | Butuh scanner/kamera nyata di server HTTPS. Input manual/USB diuji otomatis di frontend. |
| INT-07 | Lulus (sebagian otomatis) | – | Catch-up scheduler saat start diuji di TC-OVD-06; restart PM2 diverifikasi saat deploy. |
| INT-08 | Lulus | `backend/tests/integration.test.js` |  |

## Acceptance Criteria Phase 2

| AC | Diuji oleh | Status |
|---|---|---|
| AC-01 | TC-AUT-05, TC-AUT-06, TC-SEC-01 | Lulus |
| AC-02 | TC-BOR-01 | Lulus |
| AC-03 | TC-BOR-10 | Lulus |
| AC-04 | TC-DB-01 | Lulus |
| AC-05 | TC-BOR-02, TC-BOR-06, TC-SEC-05 | Lulus |
| AC-06 | TC-RET-01 | Lulus |
| AC-07 | TC-RET-02 | Lulus |
| AC-08 | TC-OVD-03, TC-OVD-04 | Lulus |
| AC-09 | TC-OVD-02 | Lulus |
| AC-10 | TC-LST-01, TC-LST-03 | Lulus |
| AC-11 | TC-HIS-02 | Lulus |
| AC-12 | TC-ADM-03 | Lulus |
| AC-13 | TC-SEC-02 | Lulus |
| AC-14 | TC-SEC-07 | Lulus |

## 22 kriteria sukses (Phase 5-6 Bab 12)

| No | Kriteria | Bukti | Status | Catatan |
|---|---|---|---|---|
| 1 | Aplikasi berjalan di local server | TC-AUT-05 | Lulus | Berjalan di dev (Windows, PostgreSQL 18). Server produksi menunggu A3. |
| 2 | Guest mengakses Home tanpa login | TC-AUT-05 | Lulus |  |
| 3 | Lima halaman utama tersedia | Pemeriksaan UI/dokumen | Lulus | Home, Tool Database, User Database, History, Management (UI diperiksa di browser). |
| 4 | Admin dan Tool Master punya hak akses berbeda | TC-ADM-02, TC-SEC-02 | Lulus |  |
| 5 | QR Code dibuat otomatis | TC-QR-01 | Lulus |  |
| 6 | Sistem membaca QR Tool Master | TC-BOR-01 | Lulus |  |
| 7 | Sistem membaca QR User | TC-BOR-01 | Lulus |  |
| 8 | Sistem membaca QR Tool | TC-BOR-01 | Lulus |  |
| 9 | Peminjaman melalui scanning | TC-BOR-01 | Lulus | INT-06 (perangkat nyata) manual. |
| 10 | Pengembalian melalui scanning | TC-RET-01 | Lulus | INT-06 (perangkat nyata) manual. |
| 11 | Status tool berubah otomatis setelah transaksi | TC-BOR-01, TC-RET-01 | Lulus |  |
| 12 | Maksimal lima tool aktif per user | TC-BOR-10, TC-DB-01 | Lulus |  |
| 13 | Keterlambatan terdeteksi otomatis | TC-OVD-03, TC-OVD-05 | Lulus |  |
| 14 | Durasi overdue dapat dihitung | TC-OVD-04 | Lulus |  |
| 15 | Overdue tampil merah di dashboard | TC-OVD-03 | Lulus | Warna merah + ikon + teks di Home (diperiksa di browser). |
| 16 | Tool Master dapat mengubah status ke Lost | TC-LST-01 | Lulus |  |
| 17 | Email laporan kehilangan dan pengadaan terkirim | TC-LST-03 | Lulus | Diuji dengan transport tiruan; SMTP nyata menunggu A5/B8. |
| 18 | Histori transaksi tersimpan benar | TC-HIS-01, TC-HIS-02 | Lulus |  |
| 19 | Semua transaksi memiliki timestamp | TC-BOR-01 | Lulus |  |
| 20 | Sistem memiliki audit log | TC-ADM-03 | Lulus |  |
| 21 | Tidak ada celah akses antar-role yang kritis | TC-SEC-01, TC-SEC-02, TC-SEC-03 | Lulus |  |
| 22 | Dokumentasi teknis dan user manual tersedia | Pemeriksaan UI/dokumen | Lulus | README.md, docs/openapi.yaml, docs/DECISIONS.md, panduan Phase 5-6. |

## Semua test otomatis

| File | Test | Hasil |
|---|---|---|
| `backend/tests/auth.test.js` | TC-AUT-01 Admin berhasil login, audit LOGIN | Lulus |
| `backend/tests/auth.test.js` | TC-AUT-02 Tool Master login; Settings/Staff ditolak | Lulus |
| `backend/tests/auth.test.js` | TC-AUT-03 Password salah: 401 generik, failed_attempts +1, audit | Lulus |
| `backend/tests/auth.test.js` | TC-AUT-04 / TC-SEC-10 Lockout setelah 5 kali gagal (423, 15 menit) | Lulus |
| `backend/tests/auth.test.js` | TC-AUT-05 Guest mengakses Home publik | Lulus |
| `backend/tests/auth.test.js` | TC-AUT-06 Guest mengakses API internal: 401 | Lulus |
| `backend/tests/auth.test.js` | TC-AUT-07 Logout mencabut sesi; cookie lama 401 | Lulus |
| `backend/tests/auth.test.js` | TC-AUT-07b Cookie lama dipakai ulang setelah logout tetap 401 | Lulus |
| `backend/tests/auth.test.js` | TC-AUT-08 Idle timeout: sesi habis setelah melewati batas | Lulus |
| `backend/tests/auth.test.js` | TC-SEC-11 Cookie sesi HttpOnly dan SameSite=Lax | Lulus |
| `backend/tests/auth.test.js` | Akun nonaktif tidak bisa login dan sesinya dicabut | Lulus |
| `backend/tests/borrow_return.test.js` | TC-BOR-01 / AC-02 Berhasil meminjam: Borrowed, peminjam, otorisator, borrowed_at, due_at +24 jam, audit | Lulus |
| `backend/tests/borrow_return.test.js` | TC-BOR-02 QR User tidak valid: 404, tidak ada transaksi | Lulus |
| `backend/tests/borrow_return.test.js` | TC-BOR-03 QR Tool palsu: 404, status tool tetap | Lulus |
| `backend/tests/borrow_return.test.js` | TC-BOR-04 QR Tool Master palsu ditolak | Lulus |
| `backend/tests/borrow_return.test.js` | TC-BOR-05 QR TM milik TM lain: 403 TM_MISMATCH | Lulus |
| `backend/tests/borrow_return.test.js` | TC-BOR-06 / AC-05 QR user lama setelah regenerate: 410 QR_INACTIVE | Lulus |
| `backend/tests/borrow_return.test.js` | TC-BOR-07 Tool sudah dipinjam: 409 TOOL_NOT_AVAILABLE | Lulus |
| `backend/tests/borrow_return.test.js` | TC-BOR-08 Tool Maintenance tidak bisa dipinjam, alasan jelas | Lulus |
| `backend/tests/borrow_return.test.js` | TC-BOR-09 User nonaktif: 403 USER_INACTIVE | Lulus |
| `backend/tests/borrow_return.test.js` | TC-BOR-10 / AC-03 Batas lima tool: 422 LIMIT_REACHED, pesan persis, tanpa perubahan data | Lulus |
| `backend/tests/borrow_return.test.js` | TC-BOR-11 Overdue tetap memakai slot (4 borrowed + 1 overdue) | Lulus |
| `backend/tests/borrow_return.test.js` | TC-BOR-12 Hold PENDING kedaluwarsa: 410, tool Available, slot kembali | Lulus |
| `backend/tests/borrow_return.test.js` | TC-BOR-13 Batalkan hold: tool Available, slot kembali | Lulus |
| `backend/tests/borrow_return.test.js` | TC-SEC-04 Konfirmasi ganda (double-click) hanya satu yang berhasil; ulangan 409 | Lulus |
| `backend/tests/borrow_return.test.js` | TC-SEC-07 / AC-14 Manipulasi kuota dari frontend diabaikan | Lulus |
| `backend/tests/borrow_return.test.js` | TC-DB-01 / AC-04 Dua borrow bersamaan untuk slot terakhir: hanya satu berhasil | Lulus |
| `backend/tests/borrow_return.test.js` | TC-DB-02 Dua TM scan tool yang sama bersamaan: hanya satu transaksi aktif | Lulus |
| `backend/tests/borrow_return.test.js` | Unique index parsial menolak transaksi aktif kedua untuk tool yang sama (BR-01) | Lulus |
| `backend/tests/borrow_return.test.js` | Konfirmasi oleh TM lain ditolak; QR salah tipe di langkah user 422 | Lulus |
| `backend/tests/borrow_return.test.js` | borrow/token/validate memberi info slot awal | Lulus |
| `backend/tests/borrow_return.test.js` | TC-ADM-01 Durasi pinjam 12 jam dari Settings | Lulus |
| `backend/tests/borrow_return.test.js` | TC-RET-01 / AC-06 Return baik: Available, returned_at, slot kembali, audit | Lulus |
| `backend/tests/borrow_return.test.js` | TC-RET-02 / AC-07 Return rusak: Maintenance, bukan Available; slot kembali | Lulus |
| `backend/tests/borrow_return.test.js` | Kondisi wajib dipilih sebelum konfirmasi | Lulus |
| `backend/tests/borrow_return.test.js` | TC-RET-03 Return tanpa transaksi aktif: 404 NO_ACTIVE_TRANSACTION | Lulus |
| `backend/tests/borrow_return.test.js` | TC-RET-04 / INT-03 Return tool overdue: merah di Home, overdue_minutes final tersimpan | Lulus |
| `backend/tests/borrow_return.test.js` | TC-RET-05 QR TM tidak cocok saat return: 403 TM_MISMATCH | Lulus |
| `backend/tests/borrow_return.test.js` | INT-05 Return rusak lalu dikembalikan ke Available; tidak dipinjamkan selama Maintenance | Lulus |
| `backend/tests/crud_qr.test.js` | TC-QR-01 QR dibuat otomatis dan unik saat tambah tool/user | Lulus |
| `backend/tests/crud_qr.test.js` | TC-QR-03 Regenerate: QR lama nonaktif (410), QR baru aktif | Lulus |
| `backend/tests/crud_qr.test.js` | TC-SEC-05 Pemalsuan QR: token acak, dimodifikasi, berisi nama → 404 QR_INVALID | Lulus |
| `backend/tests/crud_qr.test.js` | Serial number dan email ganda ditolak 409; validasi wajib 400 | Lulus |
| `backend/tests/crud_qr.test.js` | Update tool tidak mengubah status; PATCH status available↔maintenance | Lulus |
| `backend/tests/crud_qr.test.js` | TC-HIS-02 / AC-11 Hapus tool/user berhistori = nonaktif; histori tetap tampil | Lulus |
| `backend/tests/crud_qr.test.js` | Tool tanpa histori benar-benar dihapus (204) | Lulus |
| `backend/tests/crud_qr.test.js` | TM tidak bisa menghapus user (Admin saja); kategori unik | Lulus |
| `backend/tests/crud_qr.test.js` | Staff: password min 10, admin terakhir tidak boleh dinonaktifkan, QR TM dibuat | Lulus |
| `backend/tests/crud_qr.test.js` | Staff: edit profil, reset password, dan buka kunci tersimpan serta tercatat di audit tanpa password | Lulus |
| `backend/tests/crud_qr.test.js` | borrowing-limit dihitung dari database | Lulus |
| `backend/tests/crud_qr.test.js` | QR user dan staf bisa diunduh; QR staf hanya Admin | Lulus |
| `backend/tests/health.test.js` | GET /api/health menjawab 200 dengan versi skema dari localhost | Lulus |
| `backend/tests/health.test.js` | klien LAN tidak mendapat versi | Lulus |
| `backend/tests/health.test.js` | gagal query database menghasilkan 503 | Lulus |
| `backend/tests/health.test.js` | error koneksi dipetakan ke DB_UNAVAILABLE | Lulus |
| `backend/tests/history_admin.test.js` | TC-HIS-01 Filter history: user, tool, TM, status, q, tanggal | Lulus |
| `backend/tests/history_admin.test.js` | TC-HIS-03 History tidak dapat dihapus (405), juga oleh Admin | Lulus |
| `backend/tests/history_admin.test.js` | TC-HIS-04 / TC-SEC-14 Export CSV sesuai filter, tanpa injeksi rumus; audit EXPORT | Lulus |
| `backend/tests/history_admin.test.js` | Export XLSX: sel berbahaya diawali kutip | Lulus |
| `backend/tests/history_admin.test.js` | TC-ADM-02 TM mengakses Settings: 403 | Lulus |
| `backend/tests/history_admin.test.js` | TC-ADM-03 / AC-12 Audit log mencatat siapa, apa, kapan; hanya Admin | Lulus |
| `backend/tests/history_admin.test.js` | Settings: validasi tipe dan rentang; email penerima divalidasi | Lulus |
| `backend/tests/history_admin.test.js` | TC-NTF-01 Notifikasi in-app muncul sesuai role; tandai dibaca | Lulus |
| `backend/tests/history_admin.test.js` | Kirim notifikasi manual (Admin) dan endpoint overdue/check manual | Lulus |
| `backend/tests/history_admin.test.js` | INT-02 Pinjam 5, ke-6 ditolak, kembalikan satu, pinjam lagi berhasil | Lulus |
| `backend/tests/integration.test.js` | INT-01 Tambah tool+user, unduh QR, pinjam, kembalikan: Home, History, audit konsisten | Lulus |
| `backend/tests/integration.test.js` | INT-08 / FR-34 SSE /api/public/stream mengirim tool.updated saat transaksi terjadi | Lulus |
| `backend/tests/openapi.test.js` | semua route Express ada di openapi.yaml dengan method yang sama | Lulus |
| `backend/tests/overdue_lost.test.js` | TC-OVD-01 Belum melewati due_at: tetap Borrowed | Lulus |
| `backend/tests/overdue_lost.test.js` | TC-OVD-02 / AC-09 Tepat pada due_at: belum Overdue | Lulus |
| `backend/tests/overdue_lost.test.js` | TC-OVD-03 Melewati due_at: Overdue, merah di Home (status overdue), notifikasi in-app | Lulus |
| `backend/tests/overdue_lost.test.js` | TC-OVD-04 / AC-08 Durasi: borrow 10 Nov 09.00, due 11 Nov 09.00, now 12 Nov 09.00 = 24 jam | Lulus |
| `backend/tests/overdue_lost.test.js` | TC-OVD-05 Scheduler berjalan tanpa sesi/browser (proses backend) | Lulus |
| `backend/tests/overdue_lost.test.js` | TC-OVD-06 Catch-up saat start: overdue yang terlewat saat server mati terdeteksi | Lulus |
| `backend/tests/overdue_lost.test.js` | Scheduler membatalkan hold pending yang kedaluwarsa | Lulus |
| `backend/tests/overdue_lost.test.js` | Advisory lock: dua eksekusi paralel tidak menggandakan update | Lulus |
| `backend/tests/overdue_lost.test.js` | Email overdue diantrekan bila diaktifkan (FR-29) | Lulus |
| `backend/tests/overdue_lost.test.js` | TC-LST-01 / AC-10 Mark Lost: status Lost, lost_report, replacement Pending, audit | Lulus |
| `backend/tests/overdue_lost.test.js` | TC-LST-02 Keterangan kosong / tanpa konfirmasi: 400, tidak ada perubahan | Lulus |
| `backend/tests/overdue_lost.test.js` | TC-LST-03 Email "Tool Lost – Replacement Purchase Request" berisi seluruh field wajib | Lulus |
| `backend/tests/overdue_lost.test.js` | TC-LST-04 SMTP gagal: request tetap tercatat, email failed setelah 3x retry, Admin dinotifikasi, Resend tersedia | Lulus |
| `backend/tests/overdue_lost.test.js` | TC-LST-05 Lost saat dipinjam: transaksi lost_open, slot tetap terpakai | Lulus |
| `backend/tests/overdue_lost.test.js` | TC-LST-06 Admin melepas slot: slot kembali, histori tetap; TM tidak boleh | Lulus |
| `backend/tests/overdue_lost.test.js` | TC-LST-07 Transisi pengadaan tidak valid (Pending → Received): 400; alur lengkap INT-04 | Lulus |
| `backend/tests/overdue_lost.test.js` | Tool Lost dipulihkan ke Available hanya oleh Admin setelah slot diputuskan | Lulus |
| `backend/tests/overdue_lost.test.js` | Laporan overdue dan lost (FR-33) | Lulus |
| `backend/tests/photo_archive.test.js` | Foto di atas 6 bulan diarsipkan lalu dihapus; histori menunjuk ke arsip | Lulus |
| `backend/tests/photo_archive.test.js` | Tidak pernah dihapus: foto barang berlaku, kondisi terakhir, dan foto pinjaman aktif | Lulus |
| `backend/tests/photo_archive.test.js` | Foto barang yang sudah diganti ikut dihapus setelah lama | Lulus |
| `backend/tests/photo_archive.test.js` | Bila arsip gagal dibuat, tidak ada foto yang dihapus | Lulus |
| `backend/tests/photo_archive.test.js` | Retensi 0 mematikan penghapusan; bulan berjalan belum diarsipkan | Lulus |
| `backend/tests/photo_archive.test.js` | Foto yang terlambat masuk mendapat arsip baru, arsip lama tidak ditimpa | Lulus |
| `backend/tests/photo_archive.test.js` | Pelindung foto transaksi tetap berlaku selain penanda arsip | Lulus |
| `backend/tests/photo_archive.test.js` | Halaman penyimpanan hanya untuk Admin: info, jalankan, unduh, hapus | Lulus |
| `backend/tests/photo_archive.test.js` | Galeri: daftar tool memuat foto terakhir dan bisa disaring yang belum punya foto | Lulus |
| `backend/tests/photo_due.test.js` | Tool baru wajib punya foto; foto bisa diganti dan yang lama tetap tersimpan | Lulus |
| `backend/tests/photo_due.test.js` | Peminjaman tanpa foto ditolak dan hold tetap bisa dikonfirmasi | Lulus |
| `backend/tests/photo_due.test.js` | Pengembalian kondisi good tanpa foto ditolak, data tidak berubah | Lulus |
| `backend/tests/photo_due.test.js` | Pengembalian kondisi damaged tanpa foto ditolak, data tidak berubah | Lulus |
| `backend/tests/photo_due.test.js` | Foto pinjam dan kembali tampil di return, History, dan sebagai kondisi terakhir | Lulus |
| `backend/tests/photo_due.test.js` | Isi yang bukan gambar ditolak walau labelnya gambar; tidak ada file tersisa | Lulus |
| `backend/tests/photo_due.test.js` | Konfirmasi ganda hanya menyimpan satu foto | Lulus |
| `backend/tests/photo_due.test.js` | Foto transaksi tidak bisa diubah atau dihapus lewat koneksi aplikasi | Lulus |
| `backend/tests/photo_due.test.js` | Guest melihat foto barang saja, tanpa ID internal; foto transaksi butuh login | Lulus |
| `backend/tests/photo_due.test.js` | Tool tanpa histori yang dihapus ikut menghapus file fotonya | Lulus |
| `backend/tests/photo_due.test.js` | Durasi dalam jam | Lulus |
| `backend/tests/photo_due.test.js` | Sampai tanggal dan jam tertentu, lalu overdue mengikuti waktu itu | Lulus |
| `backend/tests/photo_due.test.js` | Ditolak: waktu lampau, durasi 0, pecahan, dua-duanya diisi; hold tetap ada | Lulus |
| `backend/tests/photo_due.test.js` | Batas terlama diatur Admin dan ditegakkan server | Lulus |
| `backend/tests/security.test.js` | TC-SEC-01 Guest akses API admin: 401 | Lulus |
| `backend/tests/security.test.js` | TC-SEC-02 / AC-13 TM akses fitur Admin: 403 + audit ACCESS_DENIED | Lulus |
| `backend/tests/security.test.js` | TC-SEC-03 Manipulasi role dari klien diabaikan | Lulus |
| `backend/tests/security.test.js` | TC-SEC-06 SQL injection tidak berefek | Lulus |
| `backend/tests/security.test.js` | TC-SEC-08 XSS disimpan apa adanya sebagai teks; CSP aktif | Lulus |
| `backend/tests/security.test.js` | TC-SEC-09 CSRF: POST tanpa / salah token ditolak 403 | Lulus |
| `backend/tests/security.test.js` | TC-SEC-13 Role aplikasi tidak bisa UPDATE/DELETE audit_logs | Lulus |
| `backend/tests/security.test.js` | TC-SEC-15 Data publik tanpa email, telepon, ID internal; peminjam sesuai setting | Lulus |
| `backend/tests/security.test.js` | Format respons error sesuai Bab 3.3 | Lulus |
| `backend/tests/unit.test.js` | Hitung overdue: tepat due_at = 0, sesudahnya dibulatkan ke bawah per menit | Lulus |
| `backend/tests/unit.test.js` | Token QR 128-bit acak, payload TMS1.<token> | Lulus |
| `backend/tests/unit.test.js` | Sanitasi sel export | Lulus |
| `backend/tests/unit.test.js` | Format durasi dan pesan kuota | Lulus |
| `frontend/src/test/ui.test.jsx` | available punya label dan ikon | Lulus |
| `frontend/src/test/ui.test.jsx` | borrowed punya label dan ikon | Lulus |
| `frontend/src/test/ui.test.jsx` | overdue punya label dan ikon | Lulus |
| `frontend/src/test/ui.test.jsx` | lost punya label dan ikon | Lulus |
| `frontend/src/test/ui.test.jsx` | pending_authorization punya label dan ikon | Lulus |
| `frontend/src/test/ui.test.jsx` | maintenance punya label dan ikon | Lulus |
| `frontend/src/test/ui.test.jsx` | warna sesuai spesifikasi | Lulus |
| `frontend/src/test/ui.test.jsx` | durasi overdue | Lulus |
| `frontend/src/test/ui.test.jsx` | input WIB dikonversi ke UTC | Lulus |
| `frontend/src/test/ui.test.jsx` | Enter mengirim isi QR lalu mengosongkan input | Lulus |
| `frontend/src/test/ui.test.jsx` | tidak mengirim saat disabled | Lulus |
| `frontend/src/test/ui.test.jsx` | durasi hari dan jam | Lulus |
| `frontend/src/test/ui.test.jsx` | sampai waktu tertentu dibaca sebagai WIB | Lulus |
