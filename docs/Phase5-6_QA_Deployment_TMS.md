TOOL MANAGEMENT SYSTEM
Web-Based QR Code Inventory & Borrowing Management
PHASE 5 & 6 — QUALITY ASSURANCE, DEPLOYMENT & FINALIZATION
Testing Strategy, Test Case, Risk Register, Security Testing, UAT, Installation, Deployment, Manual, Maintenance, Final Report
Versi 1.0 | 30 November 2026
Tim: Irham (Humas), Choeron (Hardware), Nafila (Software), Nayla (Documentation), Randy (Project Lead)
# PHASE 5 — QUALITY ASSURANCE
## 1. Testing Strategy
| Level | Tujuan | Cakupan | Alat (rekomendasi) | PIC |
| Unit test | Logika bisnis murni | Hitung overdue, hitung kuota, transisi status, validasi QR, pembuat token | Vitest/Jest | Nafila |
| API / integration test | Endpoint, RBAC, transaksi DB, constraint | Seluruh endpoint Phase 3 Bab 5; skenario konkurensi | Supertest + PostgreSQL uji terpisah | Nafila |
| UI / end-to-end | Alur pengguna di browser | Login, borrow, return, lost, history, Home publik | Playwright (atau manual berskrip) | Nafila, Nayla |
| Hardware test | Scanner dan jaringan | Kriteria uji Phase 4 Bab 7.3 | Manual terstruktur | Choeron |
| Security test | Celah akses dan injeksi | Bab 4 dokumen ini | Manual + skrip request | Choeron |
| UAT | Penerimaan pengguna | Bab 5 dokumen ini | Skrip skenario | Irham, Randy |

| Aspek | Ketentuan |
| Environment | Dev (laptop), Staging (server lokal, database terpisah), Produksi. Uji destruktif hanya di Dev/Staging |
| Data uji | Seed: 3 Admin/TM, 10 user, 30 tool berbagai status, 1 user dengan 5 tool aktif, 1 transaksi overdue |
| Entry criteria | Fitur selesai dan lulus unit test; build berjalan di Staging |
| Exit criteria | Seluruh test case Must lulus; tidak ada bug Critical/High terbuka; 14 AC Phase 2 lulus; 22 kriteria sukses terpenuhi |
| Waktu | Penulisan test case paralel dengan pengembangan (T26); eksekusi integrasi Minggu 7 (T27–T29) |
| Regression | Seluruh test case diulang setelah perbaikan bug High ke atas |

| Severity | Definisi | Target penanganan (usulan) |
| Critical | Kuota/otorisasi dapat dilewati, data hilang/rusak, celah keamanan, sistem tidak bisa dipakai | Segera, sebelum fitur lain |
| High | Fitur Must tidak berfungsi tanpa workaround | ≤ 2 hari kerja |
| Medium | Fitur berfungsi dengan masalah signifikan atau ada workaround | Sebelum UAT |
| Low | Kosmetik, teks, tata letak kecil | Jika waktu tersedia |

## 1.1 Bug Tracking Template
| Bug ID | Judul | Severity | Modul/TC | Langkah reproduksi | Expected | Actual | Pelapor | Penanggung jawab | Status (Open/In Progress/Fixed/Verified/Closed) | Tanggal buka/tutup |
| BUG-001 | (contoh) Kuota ke-6 lolos saat dua request bersamaan | Critical | TC-DB-01 | 1... 2... | Satu ditolak | Dua lolos | Nayla | Nafila | Open | - |

## 2. Test Case
Kolom Actual dan Status diisi saat eksekusi (Belum / Lulus / Gagal). PIC = penguji. Semua test case Must wajib lulus sebelum UAT.
| ID | Scenario | Preconditions | Steps | Expected Result | Actual Result | Status | PIC |
| Authentication |
| TC-AUT-01 | Admin berhasil login | Akun Admin aktif | Buka /login, isi kredensial benar | 200, sesi dibuat, menu Admin tampil, audit LOGIN |  | Belum | Nafila |
| TC-AUT-02 | Tool Master berhasil login | Akun TM aktif | Login sebagai TM | Menu TM tampil; Settings/Staff tidak tampil |  | Belum | Nafila |
| TC-AUT-03 | Password salah | Akun aktif | Login dengan password salah | 401 pesan generik; failed_attempts +1; audit |  | Belum | Choeron |
| TC-AUT-04 | Lockout setelah 5 kali gagal | Akun aktif | Login salah 6 kali | 423; akun terkunci 15 menit |  | Belum | Choeron |
| TC-AUT-05 | Guest mengakses Home | Tanpa login | Buka halaman Home | Status tool dan ringkasan tampil; tanpa tombol internal |  | Belum | Irham |
| TC-AUT-06 | Guest mengakses halaman internal | Tanpa login | Buka /tools, /users, /history | Diarahkan ke login / 401 |  | Belum | Choeron |
| TC-AUT-07 | Logout mencabut sesi | Login | Logout lalu pakai cookie lama | 401 |  | Belum | Nafila |
| TC-AUT-08 | Idle timeout | Login | Diam melewati batas timeout | Sesi habis, 401 |  | Belum | Nafila |
| Borrowing |
| TC-BOR-01 | Berhasil meminjam tool | TM login; user aktif slot < 5; tool Available | Scan TM, user, tool; konfirmasi | Tool Borrowed; transaksi berisi peminjam, otorisator, borrowed_at, due_at (+24 jam); audit; dashboard update |  | Belum | Nafila |
| TC-BOR-02 | QR User tidak valid | TM login | Scan QR token acak sebagai user | 404 QR_INVALID; tidak ada transaksi |  | Belum | Nafila |
| TC-BOR-03 | QR Tool tidak valid | TM login | Scan QR tool palsu | 404; status tool tetap |  | Belum | Nafila |
| TC-BOR-04 | QR Tool Master tidak valid | TM login | Scan QR TM palsu | 404 / ditolak; tidak ada perubahan |  | Belum | Nafila |
| TC-BOR-05 | QR TM tidak cocok akun login | TM A login | Scan QR milik TM B | 403 TM_MISMATCH |  | Belum | Nafila |
| TC-BOR-06 | QR nonaktif ditolak | QR user sudah diregenerate | Scan QR lama | 410 QR_INACTIVE |  | Belum | Nafila |
| TC-BOR-07 | Tool sudah dipinjam | Tool Borrowed | Scan tool tersebut | 409 TOOL_NOT_AVAILABLE |  | Belum | Nafila |
| TC-BOR-08 | Tool Maintenance tidak bisa dipinjam | Tool Maintenance | Scan tool | 409; alasan jelas |  | Belum | Nafila |
| TC-BOR-09 | User nonaktif | User inactive | Scan QR user | 403 USER_INACTIVE |  | Belum | Nafila |
| TC-BOR-10 | Batas lima tool | User punya 5 tool aktif | Pinjam tool ke-6 | 422 LIMIT_REACHED, pesan 'Borrowing Limit Reached...'; tidak ada perubahan data |  | Belum | Nafila |
| TC-BOR-11 | Overdue tetap memakai slot | User: 4 Borrowed + 1 Overdue | Pinjam tool ke-6 | Ditolak |  | Belum | Nafila |
| TC-BOR-12 | Hold PENDING kedaluwarsa | Validasi lolos | Tunggu > 5 menit lalu konfirmasi | 410 PENDING_EXPIRED; tool kembali Available; slot kembali |  | Belum | Nafila |
| TC-BOR-13 | Batalkan hold | Hold PENDING aktif | DELETE /api/borrow/:id | Tool Available; slot kembali |  | Belum | Nafila |
| Returning |
| TC-RET-01 | Return kondisi baik | Transaksi Borrowed | Scan TM dan tool; pilih Baik | Tool Available; returned_at tercatat; slot kembali; audit |  | Belum | Nafila |
| TC-RET-02 | Return kondisi rusak | Transaksi Borrowed | Pilih Rusak | Tool Maintenance (bukan Available); slot kembali |  | Belum | Nafila |
| TC-RET-03 | Return tanpa transaksi aktif | Tool Available | Scan TM dan tool | 404 NO_ACTIVE_TRANSACTION |  | Belum | Nafila |
| TC-RET-04 | Return tool Overdue | Transaksi Overdue | Proses return | overdue_minutes final tersimpan; status Returned |  | Belum | Nafila |
| TC-RET-05 | QR TM tidak cocok saat return | TM A login | Scan QR TM B | 403 TM_MISMATCH |  | Belum | Nafila |
| Overdue |
| TC-OVD-01 | Belum melewati due_at | due_at = sekarang + 1 menit | Jalankan scheduler | Tetap Borrowed |  | Belum | Nafila |
| TC-OVD-02 | Tepat pada due_at | now = due_at | Jalankan scheduler | Belum Overdue (overdue jika now > due_at) |  | Belum | Nafila |
| TC-OVD-03 | Melewati due_at | now = due_at + 1 menit | Jalankan scheduler | Overdue; merah di Home; notifikasi in-app |  | Belum | Nafila |
| TC-OVD-04 | Hitung durasi | Borrow 10 Nov 09.00, due 11 Nov 09.00 | Set now = 12 Nov 09.00 | Overdue Duration = 24 jam |  | Belum | Nafila |
| TC-OVD-05 | Scheduler tanpa browser terbuka | Tidak ada sesi aktif | Tunggu satu siklus | Status berubah otomatis |  | Belum | Choeron |
| TC-OVD-06 | Catch-up setelah restart | Server mati saat due_at lewat | Nyalakan server | Overdue terdeteksi saat start |  | Belum | Choeron |
| Lost Tool |
| TC-LST-01 | TM melaporkan tool hilang | TM login; tool Available | Pilih tool, Lost, konfirmasi, isi keterangan | Status Lost; lost_report; replacement_request Pending; audit |  | Belum | Nafila |
| TC-LST-02 | Keterangan kosong | Dialog Lost | Kosongkan keterangan | 400; tidak ada perubahan |  | Belum | Nafila |
| TC-LST-03 | Email terkirim | SMTP aktif | Selesaikan laporan | Email 'Tool Lost – Replacement Purchase Request' berisi seluruh field wajib |  | Belum | Irham |
| TC-LST-04 | SMTP gagal | SMTP dimatikan | Laporkan hilang | Request tetap tercatat; email_status failed setelah retry; Admin dinotifikasi; Resend tersedia |  | Belum | Choeron |
| TC-LST-05 | Lost saat sedang dipinjam | Tool Borrowed | Mark lost | Transaksi lost_open; slot peminjam tetap terpakai |  | Belum | Nafila |
| TC-LST-06 | Admin melepas slot | lost_open | slot-decision released | Slot kembali; histori tetap |  | Belum | Nafila |
| TC-LST-07 | Transisi pengadaan tidak valid | Status Pending | Ubah langsung ke Received | 400 |  | Belum | Nafila |
| History, QR, Admin, Konkurensi |
| TC-HIS-01 | Filter history | Data transaksi ada | Filter tanggal, user, tool, TM, status | Hasil sesuai filter |  | Belum | Nayla |
| TC-HIS-02 | Histori utuh setelah nonaktif | Tool dan user punya histori | Nonaktifkan tool dan user | Histori tetap tampil |  | Belum | Nayla |
| TC-HIS-03 | Histori tidak dapat dihapus | Login Admin | DELETE /api/history/:id | 404/405; tidak ada tombol hapus |  | Belum | Choeron |
| TC-HIS-04 | Export CSV | Filter aktif | Export | File sesuai filter, tanpa injeksi rumus |  | Belum | Nayla |
| TC-QR-01 | QR dibuat otomatis dan unik | TM login | Tambah tool/user | QR aktif unik terbentuk |  | Belum | Nafila |
| TC-QR-02 | QR cetak terbaca | QR tercetak | Scan dengan perangkat terpilih | Terbaca sesuai kriteria hardware |  | Belum | Choeron |
| TC-QR-03 | Regenerate QR | Tool punya QR | Regenerate | QR lama nonaktif, QR baru aktif |  | Belum | Nafila |
| TC-ADM-01 | Ubah durasi pinjam | Admin login | Set 12 jam; pinjam tool | due_at = borrowed_at + 12 jam |  | Belum | Nafila |
| TC-ADM-02 | TM mengakses Settings | TM login | Buka /api/settings | 403 |  | Belum | Choeron |
| TC-ADM-03 | Audit log | Aksi penting dilakukan | Buka audit log (Admin) | Aksi tercatat: siapa, apa, kapan |  | Belum | Nafila |
| TC-DB-01 | Dua borrow bersamaan, slot terakhir | User punya 4 tool | Kirim 2 request paralel | Hanya satu berhasil |  | Belum | Nafila |
| TC-DB-02 | Dua TM scan tool yang sama bersamaan | Tool Available | Dua request paralel | Hanya satu transaksi aktif |  | Belum | Nafila |
| TC-NTF-01 | Notifikasi in-app | Event borrow/return/overdue/lost | Buka notifikasi | Muncul sesuai role |  | Belum | Nafila |
| TC-BKP-01 | Backup dan restore | Backup harian ada | Restore ke database uji | Data identik, aplikasi berjalan |  | Belum | Choeron |

## 3. Integration Testing
| ID | Skenario end-to-end | Hasil yang diharapkan | PIC |
| INT-01 | Tambah tool dan user, cetak QR, pinjam, kembalikan (baik) | Seluruh data konsisten di Home, History, audit; slot kembali | Nafila |
| INT-02 | Pinjam 5 tool, coba ke-6, kembalikan satu, pinjam lagi | Ke-6 ditolak; setelah return berhasil | Nafila |
| INT-03 | Pinjam, biarkan lewat due_at, lihat Home, kembalikan | Overdue merah dengan durasi; saat return durasi final tersimpan | Nafila |
| INT-04 | Pinjam, laporkan hilang, Admin putuskan slot, pengadaan sampai Received | Alur status lengkap; email terkirim; histori utuh | Nafila |
| INT-05 | Return rusak lalu Admin/TM kembalikan ke Available | Tool tidak dipinjamkan selama Maintenance | Nafila |
| INT-06 | Scanner nyata (perangkat terpilih) di server HTTPS untuk borrow dan return | Satu transaksi ≤ 1 menit | Choeron |
| INT-07 | Restart server saat ada transaksi aktif | Data utuh; scheduler catch-up; sesi mengikuti kebijakan | Choeron |
| INT-08 | Dua perangkat membuka Home saat transaksi terjadi | Dashboard keduanya update ≤ 5 detik | Nafila |

# 4. Security Testing dan Mitigasi
| ID | Ancaman | Cara uji | Hasil yang diharapkan | Mitigasi di desain | PIC |
| TC-SEC-01 | Guest akses API admin | Request tanpa cookie ke /api/staff, /api/settings, /api/users | 401/403 | authenticate + authorize di backend | Choeron |
| TC-SEC-02 | User/TM akses fitur Admin | Login TM, panggil /api/staff dan /api/settings | 403 + audit ACCESS_DENIED | Allowlist role per endpoint | Choeron |
| TC-SEC-03 | Manipulasi role dari frontend | Ubah role di storage/request body | Tetap 403; role dibaca dari database | Role tidak dipercaya dari klien | Choeron |
| TC-SEC-04 | Transaksi ganda | Double-click dan request paralel | Satu transaksi | Row lock + unique index parsial + idempotensi | Nafila |
| TC-SEC-05 | Pemalsuan QR | Token acak, token dimodifikasi, QR berisi nama | 404 QR_INVALID | Token 128-bit acak, divalidasi database | Choeron |
| TC-SEC-06 | SQL injection | Payload ' OR 1=1 --, '; DROP TABLE di login, search, filter | Tidak ada efek; input ditolak/aman | Query parameterized, validasi zod | Choeron |
| TC-SEC-07 | Manipulasi token/kuota dari frontend | Kirim used=0 atau max=99 di body | Diabaikan; keputusan dari database | Kuota dihitung di backend dari transaksi | Choeron |
| TC-SEC-08 | XSS | Nama tool/user/notes berisi <script> | Teks ter-escape, tidak dieksekusi | Escape output, CSP via helmet | Choeron |
| TC-SEC-09 | CSRF | POST tanpa/ salah X-CSRF-Token | 403 | Token CSRF + SameSite cookie | Choeron |
| TC-SEC-10 | Brute force login | Percobaan login berulang | 429/423 | Rate limit + lockout | Choeron |
| TC-SEC-11 | Cookie dan transport | Inspeksi cookie; buka via HTTP | HttpOnly, SameSite, Secure; HTTP dialihkan ke HTTPS | Konfigurasi sesi dan Nginx | Choeron |
| TC-SEC-12 | Akses langsung database | Koneksi 5432 dari perangkat LAN | Ditolak | PostgreSQL hanya localhost + firewall | Choeron |
| TC-SEC-13 | Ubah/hapus audit log | UPDATE/DELETE audit_logs via role aplikasi | Ditolak | REVOKE UPDATE, DELETE | Choeron |
| TC-SEC-14 | CSV/Excel injection | Nama berawalan =, +, -, @ lalu export | Sel diawali tanda kutip tunggal | Sanitasi export | Choeron |
| TC-SEC-15 | Kebocoran data publik | Respons /api/public/* | Tanpa email, telepon, ID internal; peminjam sesuai setting | Field whitelist | Irham |

# 5. User Acceptance Testing (UAT)
Peserta: Admin, minimal dua Tool Master, dan beberapa peminjam. Skenario dijalankan di Staging dengan perangkat scan terpilih. Fasilitator: Irham; pengamat: Randy dan Nayla.
| ID | Peran | Skenario | Kriteria diterima | Hasil (Terima/Catatan/Tolak) | Catatan |
| UAT-01 | Guest | Melihat Home, mencari, memfilter kategori | Informasi jelas dan sesuai warna status |  |  |
| UAT-02 | Tool Master | Login lalu meminjamkan tool dengan scan 3 QR | Selesai ≤ 1 menit; pesan jelas |  |  |
| UAT-03 | Tool Master | Mengembalikan tool kondisi baik | Tool kembali Available |  |  |
| UAT-04 | Tool Master | Mengembalikan tool rusak | Masuk Maintenance |  |  |
| UAT-05 | Tool Master | Pinjam tool ke-6 oleh user yang sudah 5 | Ditolak dengan pesan jelas |  |  |
| UAT-06 | Admin/TM | Melihat tool overdue dan durasinya | Merah dan durasi benar |  |  |
| UAT-07 | Tool Master | Melaporkan tool hilang | Status Lost; email diterima penerima |  |  |
| UAT-08 | Tool Master | Menambah tool dan mencetak QR | QR tercetak dan terbaca |  |  |
| UAT-09 | Admin/TM | Mencari histori dan export | Filter akurat; file terbuka |  |  |
| UAT-10 | Admin | Ubah durasi pinjam, kelola akun TM, lihat audit log | Berfungsi dan tercatat |  |  |
| UAT-11 | Tool Master | Scan memakai HP/tablet | Kamera aktif dan terbaca |  |  |

| Peserta | Peran | Tanggal | Keputusan (Terima / Terima dengan catatan / Tolak) | Tanda tangan |
|  |  |  |  |  |
|  |  |  |  |  |
|  |  |  |  |  |

# 6. Risk Register
| Risk ID | Risk Description | Probability | Impact | Risk Level | Mitigation | Contingency Plan | PIC |
| R01 | QR scanner/kamera tidak kompatibel | Sedang | Tinggi | Tinggi | Uji perangkat sejak Minggu 2 (T08); kriteria uji tertulis | Siapkan scanner USB 2D sebagai fallback | Choeron |
| R02 | Browser menolak kamera karena bukan HTTPS | Tinggi | Tinggi | Tinggi | Nginx HTTPS + sertifikat lokal dipasang di perangkat; panduan instalasi sertifikat | Pakai scanner USB atau akses via localhost | Choeron |
| R03 | Local server downtime | Sedang | Tinggi | Tinggi | PM2/systemd auto-restart; UPS; pemantauan sederhana | Pencatatan manual (formulir) lalu input susulan | Choeron |
| R04 | Database corrupt / data hilang | Rendah | Tinggi | Sedang | Backup harian, disk terpisah, uji restore | Restore backup terakhir; input ulang transaksi hari berjalan dari catatan manual | Choeron |
| R05 | Tidak ada backup atau backup tak teruji | Sedang | Tinggi | Tinggi | Cron pg_dump + uji restore mingguan (TC-BKP-01) | Backup manual segera; audit konfigurasi | Choeron |
| R06 | Internet tidak tersedia | Sedang | Sedang | Sedang | In-app notification tetap jalan; email berantrean dan retry | Kirim ulang manual (Resend) saat internet pulih | Choeron |
| R07 | Email gagal / SMTP belum tersedia | Sedang | Sedang | Sedang | Konfirmasi SMTP sejak Minggu 1; retry 3 kali; tombol Resend | Admin mengirim laporan manual dari data Lost Report | Irham |
| R08 | WhatsApp API berbayar dan butuh verifikasi | Tinggi | Rendah | Sedang | Dikeluarkan dari MVP (Could Have) | Tetap in-app dan email | Randy |
| R09 | Transaksi peminjaman ganda | Rendah | Tinggi | Sedang | Row lock, unique index parsial, uji TC-DB-01/02 | Perbaikan data lewat Admin + audit | Nafila |
| R10 | Token/kuota tidak ter-update | Rendah | Tinggi | Sedang | Kuota dihitung dari transaksi aktif, bukan counter terpisah | Hitung ulang dari transaksi; koreksi oleh Admin | Nafila |
| R11 | Data inventaris tidak akurat | Tinggi | Sedang | Tinggi | Verifikasi Admin atas CSV awal; stock opname awal | Koreksi bertahap lewat Tool Database | Irham |
| R12 | QR hilang atau rusak | Sedang | Sedang | Sedang | Label laminasi; regenerate QR; cetak cadangan | Cetak ulang QR; identifikasi manual oleh TM | Choeron |
| R13 | Penyalahgunaan sistem (QR dipinjamkan, TM tidak jujur) | Sedang | Tinggi | Tinggi | QR TM wajib sama dengan sesi login; audit log; review berkala | Nonaktifkan akun/QR; investigasi lewat audit | Randy |
| R14 | Keterlambatan pengembangan (beban Software) | Tinggi | Tinggi | Tinggi | Paralelisasi dengan Choeron; geser fitur Should; buffer Minggu 7 | Pangkas ke Must Have; perpanjang jadwal dengan persetujuan sponsor | Randy |
| R15 | Integrasi antaranggota tidak berjalan | Sedang | Sedang | Sedang | OpenAPI contract, daily check-in, meeting mingguan | Sesi integrasi khusus; Randy memutuskan | Randy |
| R16 | Perubahan kebutuhan di tengah jalan | Sedang | Sedang | Sedang | Decision log dan MoSCoW; perubahan lewat Randy | Tunda ke backlog rilis berikutnya | Randy |
| R17 | Hari libur dan ketersediaan anggota | Sedang | Sedang | Sedang | Jadwal sudah menghitung libur; buffer | Redistribusi tugas | Randy |
| R18 | Pengguna menolak atau belum terbiasa | Sedang | Sedang | Sedang | Sosialisasi, manual, pelatihan TM, UAT melibatkan pengguna | Pendampingan di minggu pertama | Irham |
| R19 | Jam server salah sehingga overdue keliru | Rendah | Tinggi | Sedang | Waktu UTC di database; sinkronisasi NTP; zona WIB di tampilan | Koreksi jam; hitung ulang status overdue | Choeron |
| R20 | Kerentanan keamanan (SQLi, XSS, bypass role) | Rendah | Tinggi | Sedang | Parameterized query, validasi, RBAC backend, security test | Patch cepat; cabut sesi; audit insiden | Nafila |

Risk Level = Probability x Impact (Rendah=1, Sedang=2, Tinggi=3): skor ≥ 6 Tinggi, 3–4 Sedang, ≤ 2 Rendah. Risk register ditinjau tiap pertemuan mingguan oleh Randy.
# PHASE 6 — DEPLOYMENT & FINALIZATION
## 7. Installation Guide (server lokal)
Contoh untuk Ubuntu/Debian LTS. OS aktual belum diketahui (A3); sesuaikan perintah dan catat versi yang dipasang di tabel akhir.
| No | Langkah | Perintah / konfigurasi (contoh) | Verifikasi |
| 1 | Perbarui sistem dan pasang paket dasar | sudo apt update && sudo apt install -y nginx postgresql git | nginx -v, psql --version |
| 2 | Pasang Node.js LTS dan PM2 | Pasang Node.js LTS dari sumber resmi; npm install -g pm2 | node -v, pm2 -v |
| 3 | Buat database dan user | sudo -u postgres psql: CREATE USER tms WITH PASSWORD '<kuat>'; CREATE DATABASE tms_db OWNER tms; | Koneksi dengan user tms berhasil |
| 4 | Ambil kode dan pasang dependensi | git clone <repo> /opt/tms; cd /opt/tms; npm ci (backend dan frontend) | Tanpa error |
| 5 | Atur environment (.env, tidak di-commit) | Lihat tabel variabel di Bab 9 | File .env hanya dapat dibaca user aplikasi |
| 6 | Migrasi dan seed | npm run migrate; npm run seed (kategori, role, settings default) | 12 tabel dan session terbentuk |
| 7 | Build frontend | npm run build di folder frontend; hasil dilayani Nginx | Folder dist terisi |
| 8 | Sertifikat HTTPS lokal | openssl req -x509 -newkey rsa:2048 -nodes -days 825 -keyout tms.key -out tms.crt -subj '/CN=tools.local' -addext 'subjectAltName=DNS:tools.local,IP:<IP server>'; pasang tms.crt di perangkat scan | Browser perangkat scan percaya sertifikat |
| 9 | Konfigurasi Nginx | Lihat blok di bawah tabel; sudo nginx -t && sudo systemctl reload nginx | https://tools.local terbuka |
| 10 | Jalankan aplikasi dengan PM2 | pm2 start backend/server.js --name tms; pm2 save; pm2 startup | Aplikasi hidup setelah reboot |
| 11 | Buat akun Admin pertama | npm run create-admin (kata sandi diminta interaktif, tidak ditulis di kode) | Login Admin berhasil; ganti password awal |
| 12 | Firewall | Izinkan 443 dari LAN; blokir 5432 dan 3000 dari luar localhost | Uji TC-SEC-12 |
| 13 | Backup harian | Lihat cron di bawah; uji restore | TC-BKP-01 lulus |

# Nginx (contoh): /etc/nginx/sites-available/tms
server { listen 80; server_name tools.local; return 301 https://$host$request_uri; }
server {
  listen 443 ssl; server_name tools.local;
  ssl_certificate /etc/ssl/tms/tms.crt; ssl_certificate_key /etc/ssl/tms/tms.key;
  root /opt/tms/frontend/dist; index index.html;
  location /api/ { proxy_pass http://127.0.0.1:3000; proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr; proxy_set_header X-Forwarded-Proto https; }
  location /api/public/stream { proxy_pass http://127.0.0.1:3000; proxy_buffering off; proxy_read_timeout 1h; }
  location / { try_files $uri /index.html; }
}
# Cron backup (crontab -e sebagai user postgres/aplikasi)
0 2 * * * pg_dump -Fc -U tms tms_db > /backup/tms_$(date +\%F).dump
# Restore ke database uji
pg_restore -c -d tms_db_test /backup/tms_YYYY-MM-DD.dump
## 8. Deployment Guide dan Go-Live
| Tahap | Aktivitas | PIC |
| Pra-deploy | Staging lulus integration, security, dan UAT; tidak ada bug Critical/High; backup konfigurasi | Nafila |
| Cut-over | Deploy ke server produksi, migrasi, impor CSV tool/user (T15) terverifikasi Admin, buat akun Admin dan TM | Nafila, Irham |
| Verifikasi | Smoke test: login, borrow, return, overdue manual trigger, email uji, scan perangkat nyata | Choeron |
| Go-live | Pengumuman ke pengguna; Tool Master dilatih (T32); hari pertama didampingi | Irham |
| Rollback | Jika gagal kritis: stop PM2, kembalikan rilis sebelumnya (git tag) dan database dari backup terakhir, catat insiden | Nafila, Choeron |
| Pasca go-live | Pantau log dan audit 1 minggu; kumpulkan feedback; evaluasi proyek | Randy |

## 9. Technical Manual
| Variabel environment | Contoh/nilai | Keterangan |
| NODE_ENV | production | Mode aplikasi |
| PORT | 3000 | Hanya di localhost, di belakang Nginx |
| DATABASE_URL | postgres://tms:***@127.0.0.1:5432/tms_db | Rahasia, tidak di repositori |
| SESSION_SECRET | (acak panjang) | Rahasia |
| APP_BASE_URL | https://tools.local | Untuk tautan email |
| TZ | UTC | Waktu disimpan UTC; tampil WIB |
| SMTP_HOST / PORT / USER / PASS / FROM | (menunggu A5) | Rahasia untuk PASS |
| LOST_EMAIL_RECIPIENT | (menunggu A7) | Dapat juga di system_settings |

| Komponen | Lokasi / perintah | Keterangan |
| Struktur repositori | backend/, frontend/, db/migrations/, scripts/, docs/ | Satu repositori Git |
| Log aplikasi | pm2 logs tms | Rotasi: pm2-logrotate |
| Migrasi | npm run migrate / npm run migrate:rollback | Terversi |
| Scheduler | Di proses backend (node-cron) + advisory lock + catch-up | Jalankan satu instance |
| API docs | /api/docs (OpenAPI/Swagger) — Admin saja | Selaras Phase 3 Bab 5 |
| Arsitektur, ERD, flow | Dokumen Phase 3 | Acuan resmi |

## 10. User Manual
| Peran | Tugas | Langkah |
| Guest | Melihat status alat | Buka alamat sistem; gunakan pencarian dan filter kategori; hijau = tersedia, kuning = dipinjam, merah = terlambat, abu-abu = hilang, biru = menunggu otorisasi |
| Tool Master | Login | Buka Login; isi username dan password; klik Masuk |
| Tool Master | Menambah tool dan mencetak QR | Tool Database > Add Tool > isi data > Simpan; buka detail > Download/Print QR; tempel label di alat |
| Tool Master | Menambah user | User Database > Add User > isi data > Simpan; cetak QR user |
| Tool Master | Meminjamkan | Management > Borrowing; scan QR TM, QR user, QR tool; periksa ringkasan dan sisa slot; Konfirmasi dalam 5 menit |
| Tool Master | Menerima pengembalian | Management > Returning; scan QR TM dan QR tool; periksa fisik; pilih Baik atau Rusak; Konfirmasi |
| Tool Master | Melaporkan alat hilang | Tool Database > pilih tool > Ubah status Lost > konfirmasi > isi keterangan > Kirim; email dan permintaan pengadaan dibuat otomatis |
| Tool Master | Melihat history dan overdue | History > filter > Detail/Export; Overdue Monitor menampilkan durasi terlambat |
| Admin | Kelola akun staf dan settings | Management > Staff / System Settings (durasi pinjam, email, info publik); ubah status pengadaan; putuskan slot tool Lost; lihat Audit Log |
| Semua | Jika scan gagal | Periksa izin kamera, pencahayaan, atau gunakan input manual/scanner USB; jika QR rusak, minta TM membuat ulang QR |

## 11. Maintenance Guide
| Frekuensi | Aktivitas | PIC |
| Harian | Cek aplikasi hidup (pm2 status), cek notifikasi email gagal dan tool overdue, pastikan backup terbentuk | Tool Master / Choeron |
| Mingguan | Uji restore backup ke database uji; tinjau audit log; cek ruang disk; tinjau risk register | Choeron, Randy |
| Bulanan | Pembaruan keamanan OS dan paket (di Staging dulu); rotasi log; tinjau akun staf dan user nonaktif | Choeron, Nafila |
| Berkala | Stock opname fisik vs sistem; cetak ulang QR rusak; pembaruan sertifikat HTTPS sebelum kedaluwarsa | Irham, Choeron |
| Insiden | Catat di bug tracker, perbaiki, uji regresi, dokumentasi | Nafila |

| Gejala | Kemungkinan penyebab | Tindakan |
| Kamera tidak aktif | Bukan HTTPS / izin ditolak / sertifikat belum dipercaya | Gunakan HTTPS, izinkan kamera, pasang sertifikat; fallback scanner USB |
| Dashboard tidak update | SSE terputus / proxy buffering | Periksa konfigurasi Nginx stream; polling 5 detik sebagai cadangan |
| Tidak ada status Overdue | Scheduler mati / jam server salah | pm2 restart tms; periksa NTP; jalankan /api/overdue/check |
| Email tidak terkirim | SMTP/internet bermasalah | Cek konfigurasi; gunakan Resend; lihat email_status |
| Tidak bisa login (terkunci) | Lockout 5 kali gagal | Tunggu 15 menit atau Admin membuka kunci |
| Aplikasi tidak naik setelah reboot | PM2 startup belum disimpan | pm2 startup; pm2 save |

## 12. Final Project Report dan Final Acceptance
| Bab laporan akhir | Isi | Penyusun |
| 1. Pendahuluan | Latar belakang, masalah, tujuan, ruang lingkup (Phase 1) | Nayla |
| 2. Analisis kebutuhan | PRD, FR/NFR, user story, use case (Phase 2) | Nayla |
| 3. Perancangan | Arsitektur, database, API, flow, UI/UX (Phase 3) | Nafila, Nayla |
| 4. Implementasi | Teknologi, modul, hardware, integrasi, deployment | Nafila, Choeron |
| 5. Pengujian | Hasil test case, security, UAT, bug | Nayla, Choeron |
| 6. Manajemen proyek | Timeline aktual vs rencana, risiko, evaluasi | Randy |
| 7. Penutup | Kesimpulan, keterbatasan, saran, tindak lanjut (WhatsApp, Docker) | Randy |
| Lampiran | Manual, Final Acceptance Report, keputusan stakeholder | Nayla |

| No | Kriteria sukses (Bab 20 master prompt) | Bukti uji | Status | Catatan |
| 1 | Aplikasi berjalan di local server | T13, TC-AUT-05 | Belum |  |
| 2 | Guest mengakses Home tanpa login | TC-AUT-05 | Belum |  |
| 3 | Lima halaman utama tersedia | UAT, Phase 3 Bab 7 | Belum |  |
| 4 | Admin dan Tool Master punya hak akses berbeda | TC-ADM-02, TC-SEC-02 | Belum |  |
| 5 | QR Code dibuat otomatis | TC-QR-01 | Belum |  |
| 6 | Sistem membaca QR Tool Master | TC-BOR-01 | Belum |  |
| 7 | Sistem membaca QR User | TC-BOR-01 | Belum |  |
| 8 | Sistem membaca QR Tool | TC-BOR-01 | Belum |  |
| 9 | Peminjaman melalui scanning | TC-BOR-01, INT-06 | Belum |  |
| 10 | Pengembalian melalui scanning | TC-RET-01, INT-06 | Belum |  |
| 11 | Status tool berubah otomatis setelah transaksi | TC-BOR-01, TC-RET-01 | Belum |  |
| 12 | Maksimal lima tool aktif per user | TC-BOR-10, TC-DB-01 | Belum |  |
| 13 | Keterlambatan terdeteksi otomatis | TC-OVD-03, TC-OVD-05 | Belum |  |
| 14 | Durasi overdue dapat dihitung | TC-OVD-04 | Belum |  |
| 15 | Overdue tampil merah di dashboard | TC-OVD-03 | Belum |  |
| 16 | Tool Master dapat mengubah status ke Lost | TC-LST-01 | Belum |  |
| 17 | Email laporan kehilangan dan pengadaan terkirim | TC-LST-03 | Belum |  |
| 18 | Histori transaksi tersimpan benar | TC-HIS-01, TC-HIS-02 | Belum |  |
| 19 | Semua transaksi memiliki timestamp | TC-BOR-01 | Belum |  |
| 20 | Sistem memiliki audit log | TC-ADM-03 | Belum |  |
| 21 | Tidak ada celah akses antar-role yang kritis | TC-SEC-01–03 | Belum |  |
| 22 | Dokumentasi teknis dan user manual tersedia | Bab 9–11 | Belum |  |

| Penerimaan akhir | Nama | Tanggal | Tanda tangan |
| Project Lead (Randy) |  |  |  |
| Perwakilan Admin / sponsor |  |  |  |
