TOOL MANAGEMENT SYSTEM
Web-Based QR Code Inventory & Borrowing Management
PHASE 3 — SYSTEM DESIGN
Architecture, Database & ERD, API, System Flow, UI/UX
Versi 1.0 | 12 November 2026
Tim: Irham (Humas), Choeron (Hardware), Nafila (Software), Nayla (Documentation), Randy (Project Lead)
# 1. Keputusan Desain dan Asumsi
Keputusan di bawah ini menjaga konsistensi dengan Phase 1–2 (FR-01–34, NFR-01–14, BR-01–08, AC-01–14). Yang berstatus Rekomendasi masih perlu dikonfirmasi stakeholder; tidak ada yang disembunyikan sebagai fakta.
| ID | Keputusan / Asumsi | Alasan | Status |
| B1 | Tabel transaction_details tidak dipakai; 1 transaksi = 1 tool | Peminjaman diproses per tool (scan 3 QR per tool); kuota dan unique index lebih sederhana | Rekomendasi |
| B2 | Akun login (Admin dan Tool Master) disimpan di tabel tool_masters dengan role_id; tabel users = peminjam tanpa login | Sesuai A15 dan daftar tabel prompt | Rekomendasi |
| B3 | Status transaksi PENDING = hold 5 menit saat validasi lolos sebelum konfirmasi (BR-06); ikut dihitung sebagai slot | Mencegah dua TM memproses tool/slot yang sama | Rekomendasi |
| B4 | Database PostgreSQL | Partial unique index, row lock, JSONB; MySQL tidak punya partial index | Rekomendasi |
| B5 | Kamera browser butuh HTTPS (selain localhost): Nginx + sertifikat lokal (CA internal/self-signed) dipasang di perangkat scan | Kebijakan secure context browser; hostname lokal (mis. tools.local) perlu keputusan | Perlu keputusan Choeron |
| B6 | Tool Master wajib login password; QR TM harus sama dengan akun sesi login | Menghindari QR TM disalahgunakan tanpa login | Rekomendasi |
| B7 | Slot tool Lost tetap terpakai (status lost_open) sampai Admin memutuskan released/retained | BR-02, FR-24 | Final (Phase 2) |
| B8 | Email penerima laporan kehilangan, akun SMTP, dan hostname server belum diketahui | Dikonfirmasi Humas dan Choeron; disimpan di system_settings | Perlu keputusan |
| B9 | Spesifikasi hardware server tidak diasumsikan; hanya kebutuhan perangkat lunak yang didefinisikan | NFR-14 | Final |
| B10 | Retensi audit_logs dan history: permanen (tidak ada hapus lewat aplikasi) | FR-27, NFR-11 | Rekomendasi |

# 2. Technology Stack
| Layer | Pilihan utama | Alasan | Alternatif |
| Frontend | React 18 + Vite + Tailwind CSS (SPA, build statis dilayani Nginx) | Ringan, responsive, komponen scanner mudah | Next.js; HTML/JS biasa |
| QR scan | html5-qrcode (kamera HP/webcam) | Berjalan di browser tanpa instalasi | @zxing/browser; scanner USB (keyboard wedge) sebagai fallback |
| QR generate | qrcode (npm), SVG/PNG di server | Cetak dan unduh langsung | - |
| Backend | Node.js 20 LTS + Express | Satu bahasa dengan frontend, ekosistem lengkap | Laravel |
| Database | PostgreSQL 16 | Partial unique index, row lock, transaksi andal | MySQL 8 |
| Akses data | pg + Knex (query builder, parameterized) | Cegah SQL injection, migrasi terversi | Prisma |
| Auth & keamanan | express-session + connect-pg-simple, argon2/bcrypt, helmet, express-rate-limit, zod, token CSRF | Sesi di server, cookie HttpOnly, validasi terpusat | JWT (tidak dipilih: sulit dicabut) |
| Real-time | Server-Sent Events (SSE) | Satu arah server ke dashboard, lebih sederhana dari WebSocket | Polling 5 detik (fallback) |
| Scheduler | node-cron dalam proses PM2 + advisory lock + catch-up saat start | Tetap jalan tanpa user membuka web | pg_cron; cron OS memanggil CLI |
| Email | Nodemailer + SMTP | Perlu akun SMTP (belum tentu tersedia, lihat B8) | Layanan email transaksional |
| WhatsApp (Could Have) | WhatsApp Business Cloud API atau provider resmi | Butuh internet, nomor bisnis, template pesan; biaya mengikuti kebijakan provider (verifikasi saat implementasi) | Tidak dipakai di MVP |
| Server | Nginx (HTTPS, reverse proxy) + PM2/systemd | Auto-start (NFR-07) | Docker (opsional) |
| Backup | pg_dump harian via cron + uji restore berkala | NFR-06 | - |
| Dokumentasi API | OpenAPI/Swagger | NFR-10 | - |

# 3. Arsitektur Sistem
## 3.1 System Architecture
Arsitektur berlapis: browser, Nginx, middleware keamanan, REST API, service layer, PostgreSQL. Scheduler memakai service layer yang sama sehingga aturan bisnis hanya ada di satu tempat.
Gambar 1. System Architecture
## 3.2 Deployment dan Network Architecture
Semua perangkat berada di LAN. Hanya Nginx yang terbuka ke jaringan; PostgreSQL hanya menerima koneksi dari localhost. Internet hanya dibutuhkan untuk email/WhatsApp.
Gambar 2. Deployment dan Network Architecture
| Kebutuhan jaringan | Spesifikasi |
| Protokol | HTTPS 443 (HTTP dialihkan ke HTTPS) |
| Hostname | Hostname lokal tetap (mis. tools.local) atau IP statis; perlu keputusan (B5) |
| Sertifikat | CA internal/self-signed dipasang di perangkat scan agar kamera aktif |
| Firewall | Buka 443 ke LAN; 5432 dan 3000 hanya localhost |
| Keluar ke internet | SMTP (587) dan API WhatsApp (443), opsional dan terbatas |

## 3.3 API Architecture
| Aspek | Ketentuan |
| Gaya | REST JSON di /api/*; SSE di /api/public/stream |
| Versi | Prefix /api (v1 implisit); perubahan breaking memakai /api/v2 |
| Format sukses | { success: true, data, meta? } |
| Format error | { success: false, error: { code, message, details? } } |
| Pagination | ?page=1&limit=20 (maks 100); respons memuat meta.total |
| Waktu | ISO 8601 UTC; frontend menampilkan WIB (NFR-13) |
| Urutan middleware | helmet → rate limit → session → CSRF → authenticate → authorize(role) → validate(zod) → controller → service → audit |
| Idempotensi | POST /api/borrow dan /api/return memakai transaction_id; pengulangan ditolak 409 |

| Kode error | HTTP | Makna |
| VALIDATION_ERROR | 400 | Input tidak valid |
| UNAUTHENTICATED | 401 | Belum login / sesi habis |
| FORBIDDEN | 403 | Role tidak berhak / CSRF salah |
| QR_INVALID | 404 | QR tidak ada di database |
| QR_INACTIVE | 410 | QR sudah dinonaktifkan |
| QR_TYPE_MISMATCH | 422 | Tipe QR tidak sesuai langkah scan |
| TM_MISMATCH | 403 | QR TM berbeda dari akun yang login |
| USER_INACTIVE | 403 | User nonaktif/suspended |
| TOOL_NOT_AVAILABLE | 409 | Tool tidak berstatus Available |
| LIMIT_REACHED | 422 | Kuota 5 tool habis |
| NO_ACTIVE_TRANSACTION | 404 | Return tanpa transaksi aktif |
| PENDING_EXPIRED | 410 | Hold 5 menit habis |
| CONFLICT | 409 | Duplikat data / status tidak valid |
| ACCOUNT_LOCKED | 423 | Akun terkunci sementara |
| RATE_LIMITED | 429 | Terlalu banyak request |

## 3.4 Authentication Flow
Login hanya untuk Admin dan Tool Master. Sesi disimpan di database (cookie HttpOnly, SameSite=Lax), idle timeout, lockout 15 menit setelah 5 kali gagal. Role selalu dibaca dari database, bukan dari frontend.
Gambar 3. Authentication Flow
## 3.5 Spesifikasi QR Code
| Aspek | Spesifikasi |
| Payload | TMS1.<qr_token>; token acak 128-bit; tidak berisi nama, password, atau data sensitif |
| Tipe | tool, user, tool_master (tipe ditentukan server dari tabel qr_codes) |
| Validasi | POST /api/qr/resolve: cek ada, aktif, sesuai tipe langkah scan |
| Keunikan | qr_token UQ; indeks parsial: 1 QR aktif per tool/user/TM |
| Regenerate | QR lama dinonaktifkan (deactivated_at), QR baru dibuat; QR lama ditolak (410) |
| Cetak/unduh | SVG/PNG; label berisi kode (TL-0001) dan nama; ukuran cetak minimal 2 x 2 cm (diuji Choeron) |

# 4. Database Design
## 4.1 ERD
Penanda PK = primary key, FK = foreign key. Tabel system_settings berdiri sendiri (tidak punya relasi wajib) dan tidak digambar; tabel session (connect-pg-simple) dibuat otomatis oleh library.
Gambar 4. Entity Relationship Diagram
## 4.2 Relasi
| Induk | Anak | Kardinalitas | Penjelasan |
| roles | tool_masters | 1:N | Satu role dimiliki banyak akun staf |
| categories | tools | 1:N | Satu kategori memiliki banyak tool |
| tools | transactions | 1:N | Satu tool punya banyak transaksi (histori), maksimal 1 aktif |
| users | transactions | 1:N | Satu user meminjam banyak tool |
| tool_masters | transactions | 1:N | Satu TM mengotorisasi banyak transaksi (authorized_by) dan menerima pengembalian (returned_to) |
| tools | qr_codes | 1:N | Riwayat QR tool; hanya 1 aktif |
| users | qr_codes | 1:N | Riwayat QR user; hanya 1 aktif |
| tool_masters | qr_codes | 1:N | Riwayat QR staf; hanya 1 aktif |
| transactions | notifications | 1:N | Transaksi memicu notifikasi |
| tools | lost_reports | 1:N | Satu tool bisa dilaporkan hilang berkali-kali (mis. setelah ditemukan) |
| transactions | lost_reports | 1:N | Laporan hilang opsional terkait transaksi terakhir |
| users | lost_reports | 1:N | Peminjam terakhir (last_borrower_id) |
| tool_masters | lost_reports | 1:N | Pelapor dan pengambil keputusan slot |
| lost_reports | replacement_requests | 1:1 | Satu laporan menghasilkan satu permintaan pengadaan |
| tool_masters | audit_logs | 1:N | Aktor aksi (NULL untuk scheduler) |

## 4.3 Skema Tabel
N = NOT NULL, Y = nullable. Semua timestamp TIMESTAMPTZ (UTC).
Tabel roles — Peran akun staf (Admin, Tool Master). Guest tidak memiliki akun.
| Kolom | Tipe | Null | Key / Default / Catatan |
| id | SMALLINT | Tidak | PK |
| name | VARCHAR(30) | Tidak | UQ; ADMIN / TOOL_MASTER |
| description | VARCHAR(200) | Ya | - |

Tabel tool_masters — Akun staf yang login (Admin dan Tool Master).
| Kolom | Tipe | Null | Key / Default / Catatan |
| id | UUID | Tidak | PK; default gen_random_uuid() |
| role_id | SMALLINT | Tidak | FK roles.id |
| username | VARCHAR(50) | Tidak | UQ |
| full_name | VARCHAR(100) | Tidak | - |
| email | VARCHAR(120) | Tidak | UQ |
| password_hash | VARCHAR(255) | Tidak | bcrypt/argon2 |
| is_active | BOOLEAN | Tidak | default true |
| failed_attempts | SMALLINT | Tidak | default 0 |
| locked_until | TIMESTAMPTZ | Ya | - |
| last_login_at | TIMESTAMPTZ | Ya | - |
| created_at | TIMESTAMPTZ | Tidak | default now() |
| updated_at | TIMESTAMPTZ | Tidak | default now() |

Tabel categories — Kategori tool.
| Kolom | Tipe | Null | Key / Default / Catatan |
| id | SERIAL | Tidak | PK |
| name | VARCHAR(80) | Tidak | UQ |
| description | TEXT | Ya | - |
| is_active | BOOLEAN | Tidak | default true |

Tabel tools — Master data alat (1 tool = 1 unit unik).
| Kolom | Tipe | Null | Key / Default / Catatan |
| id | UUID | Tidak | PK |
| tool_code | VARCHAR(20) | Tidak | UQ; contoh TL-0001 |
| name | VARCHAR(120) | Tidak | - |
| category_id | INT | Tidak | FK categories.id |
| description | TEXT | Ya | - |
| brand | VARCHAR(80) | Ya | - |
| model | VARCHAR(80) | Ya | - |
| serial_number | VARCHAR(80) | Ya | UQ parsial (bila tidak NULL) |
| condition | ENUM | Tidak | good / fair / damaged; default good |
| current_status | ENUM | Tidak | available, pending_authorization, borrowed, overdue, lost, maintenance; default available |
| is_active | BOOLEAN | Tidak | default true (soft delete) |
| created_by | UUID | Tidak | FK tool_masters.id |
| created_at | TIMESTAMPTZ | Tidak | default now() |
| updated_at | TIMESTAMPTZ | Tidak | default now() |

Tabel users — Peminjam terdaftar (tanpa login).
| Kolom | Tipe | Null | Key / Default / Catatan |
| id | UUID | Tidak | PK |
| user_code | VARCHAR(20) | Tidak | UQ; contoh USR-0001 |
| full_name | VARCHAR(100) | Tidak | - |
| email | VARCHAR(120) | Tidak | UQ |
| phone | VARCHAR(20) | Ya | - |
| department | VARCHAR(80) | Tidak | - |
| position | VARCHAR(80) | Ya | - |
| account_status | ENUM | Tidak | active / inactive / suspended; default active |
| registered_at | TIMESTAMPTZ | Tidak | default now() |
| updated_at | TIMESTAMPTZ | Tidak | default now() |

Tabel qr_codes — QR unik untuk tool, user, dan staf. Payload hanya token acak.
| Kolom | Tipe | Null | Key / Default / Catatan |
| id | UUID | Tidak | PK |
| qr_token | VARCHAR(64) | Tidak | UQ; 128-bit acak (base64url) |
| qr_type | ENUM | Tidak | tool / user / tool_master |
| tool_id | UUID | Ya | FK tools.id |
| user_id | UUID | Ya | FK users.id |
| tool_master_id | UUID | Ya | FK tool_masters.id |
| is_active | BOOLEAN | Tidak | default true |
| generated_at | TIMESTAMPTZ | Tidak | default now() |
| deactivated_at | TIMESTAMPTZ | Ya | - |

Tabel transactions — Transaksi peminjaman (1 tool per transaksi).
| Kolom | Tipe | Null | Key / Default / Catatan |
| id | UUID | Tidak | PK |
| txn_code | VARCHAR(24) | Tidak | UQ; contoh TRX-20261112-0001 |
| tool_id | UUID | Tidak | FK tools.id |
| user_id | UUID | Tidak | FK users.id |
| authorized_by | UUID | Tidak | FK tool_masters.id |
| returned_to | UUID | Ya | FK tool_masters.id |
| status | ENUM | Tidak | pending, borrowed, overdue, returned, returned_damaged, lost_open, lost_closed, cancelled |
| pending_expires_at | TIMESTAMPTZ | Ya | created_at + 5 menit |
| borrowed_at | TIMESTAMPTZ | Ya | diisi saat konfirmasi |
| due_at | TIMESTAMPTZ | Ya | borrowed_at + durasi setting |
| returned_at | TIMESTAMPTZ | Ya | - |
| overdue_minutes | INT | Tidak | default 0; final saat return |
| return_condition | ENUM | Ya | good / damaged |
| notes | TEXT | Ya | - |
| created_at | TIMESTAMPTZ | Tidak | default now() |
| updated_at | TIMESTAMPTZ | Tidak | default now() |

Tabel notifications — Notifikasi in-app, email, WhatsApp.
| Kolom | Tipe | Null | Key / Default / Catatan |
| id | BIGSERIAL | Tidak | PK |
| type | ENUM | Tidak | overdue / lost / borrow / return / system |
| channel | ENUM | Tidak | in_app / email / whatsapp |
| title | VARCHAR(150) | Tidak | - |
| message | TEXT | Tidak | - |
| transaction_id | UUID | Ya | FK transactions.id |
| tool_id | UUID | Ya | FK tools.id |
| target_role | ENUM | Ya | admin / tool_master / all |
| recipient | VARCHAR(150) | Ya | email / nomor tujuan |
| delivery_status | ENUM | Tidak | pending / sent / failed; default pending |
| retry_count | SMALLINT | Tidak | default 0 |
| is_read | BOOLEAN | Tidak | default false |
| created_at | TIMESTAMPTZ | Tidak | default now() |
| sent_at | TIMESTAMPTZ | Ya | - |

Tabel lost_reports — Laporan kehilangan tool.
| Kolom | Tipe | Null | Key / Default / Catatan |
| id | UUID | Tidak | PK |
| tool_id | UUID | Tidak | FK tools.id |
| transaction_id | UUID | Ya | FK transactions.id |
| last_borrower_id | UUID | Ya | FK users.id |
| reported_by | UUID | Tidak | FK tool_masters.id |
| lost_at | TIMESTAMPTZ | Tidak | - |
| description | TEXT | Tidak | keterangan kejadian |
| status | ENUM | Tidak | open / closed; default open |
| slot_decision | ENUM | Tidak | pending / released / retained; default pending |
| decided_by | UUID | Ya | FK tool_masters.id |
| decided_at | TIMESTAMPTZ | Ya | - |
| created_at | TIMESTAMPTZ | Tidak | default now() |

Tabel replacement_requests — Permintaan pengadaan pengganti.
| Kolom | Tipe | Null | Key / Default / Catatan |
| id | UUID | Tidak | PK |
| lost_report_id | UUID | Tidak | FK lost_reports.id; UQ |
| requested_by | UUID | Tidak | FK tool_masters.id |
| status | ENUM | Tidak | pending, approved, rejected, purchased, received; default pending |
| email_status | ENUM | Tidak | pending / sent / failed; default pending |
| email_sent_at | TIMESTAMPTZ | Ya | - |
| purchase_notes | TEXT | Ya | - |
| updated_by | UUID | Ya | FK tool_masters.id |
| created_at | TIMESTAMPTZ | Tidak | default now() |
| updated_at | TIMESTAMPTZ | Tidak | default now() |

Tabel audit_logs — Jejak audit append-only (UPDATE/DELETE dicabut dari role aplikasi).
| Kolom | Tipe | Null | Key / Default / Catatan |
| id | BIGSERIAL | Tidak | PK |
| actor_id | UUID | Ya | FK tool_masters.id (NULL = sistem/scheduler) |
| actor_role | VARCHAR(20) | Tidak | ADMIN / TOOL_MASTER / SYSTEM |
| action | VARCHAR(60) | Tidak | contoh BORROW_CREATED |
| entity_type | VARCHAR(40) | Tidak | - |
| entity_id | VARCHAR(40) | Ya | - |
| old_value | JSONB | Ya | - |
| new_value | JSONB | Ya | - |
| ip_address | INET | Ya | - |
| created_at | TIMESTAMPTZ | Tidak | default now() |

Tabel system_settings — Konfigurasi sistem (key-value).
| Kolom | Tipe | Null | Key / Default / Catatan |
| key | VARCHAR(60) | Tidak | PK |
| value | VARCHAR(500) | Tidak | - |
| value_type | VARCHAR(10) | Tidak | int / bool / string |
| description | VARCHAR(200) | Ya | - |
| updated_by | UUID | Ya | FK tool_masters.id |
| updated_at | TIMESTAMPTZ | Tidak | default now() |

## 4.4 Constraint dan Index Khusus
| Tujuan | Implementasi |
| 1 tool = 1 transaksi aktif | CREATE UNIQUE INDEX uq_txn_active_tool ON transactions(tool_id) WHERE status IN ('pending','borrowed','overdue','lost_open') |
| Kuota 5 slot | Hitung transaksi status pending/borrowed/overdue/lost_open per user di dalam transaksi DB dengan SELECT ... FOR UPDATE pada baris user |
| 1 QR aktif per pemilik | UNIQUE parsial pada qr_codes(tool_id), (user_id), (tool_master_id) WHERE is_active; CHECK tepat satu FK terisi sesuai qr_type |
| Serial number unik | UNIQUE parsial tools(serial_number) WHERE serial_number IS NOT NULL |
| Satu pengadaan per laporan | UNIQUE replacement_requests(lost_report_id) |
| Index kinerja | transactions(user_id,status), transactions(status,due_at), transactions(borrowed_at), tools(current_status), tools(category_id), notifications(delivery_status,created_at), audit_logs(created_at), audit_logs(entity_type,entity_id) |
| Audit append-only | REVOKE UPDATE, DELETE ON audit_logs dari role aplikasi |
| Soft delete | tools.is_active, users.account_status; FK memakai ON DELETE RESTRICT agar histori tidak hilang |
| Integritas status | CHECK: due_at > borrowed_at; overdue_minutes >= 0 |

## 4.5 Nilai Default system_settings
| Key | Default | Keterangan |
| borrow_duration_hours | 24 | Durasi pinjam (BR-03), diubah Admin |
| max_active_tools | 5 | Kuota slot per user |
| pending_timeout_minutes | 5 | Hold transaksi PENDING |
| overdue_check_interval_min | 1 | Interval scheduler |
| public_borrower_info | name_only | none / name_only / name_department |
| lost_email_recipient | (kosong, wajib diisi) | Belum diketahui (B8) |
| smtp_host / port / user / from | (kosong) | Belum diketahui; password SMTP lewat environment variable, bukan database |
| email_overdue_enabled | false | FR-29 |
| whatsapp_enabled | false | FR-30 (Could Have) |
| login_max_attempts / lock_minutes | 5 / 15 | Lockout |

## 4.6 Status Tool
Perubahan status hanya terjadi lewat service layer dan selalu menulis audit log.
Gambar 5. Diagram Transisi Status Tool
# 5. API Specification
Auth: Public = tanpa login; Login = Admin atau TM; TM = Tool Master atau Admin; Admin = Admin saja. Semua method non-GET membutuhkan header X-CSRF-Token. Format respons dan kode error: Bab 3.3.
| Method | URL | Auth | Request | Response / Status | Validasi / Error |
| Authentication |
| POST | /api/auth/login | Public | {username, password} | 200 {user, role, csrfToken}; 400, 401, 423, 429 | Wajib terisi; rate limit; lockout |
| POST | /api/auth/logout | Login | - | 204 | Sesi dihancurkan |
| GET | /api/auth/me | Login | - | 200 {user, role}; 401 | - |
| Public |
| GET | /api/public/dashboard | Public | ?q, category, status | 200 {summary{total,available,borrowed,overdue,lost,pending}, tools[], overdue[]} | Field peminjam mengikuti setting |
| GET | /api/public/stream | Public | - | 200 text/event-stream (event tool.updated, summary.updated) | Tanpa data sensitif |
| Tools & Categories |
| GET | /api/tools | TM | ?q, category, status, page, limit | 200 list + meta | Query parameterized |
| POST | /api/tools | TM | {name, category_id, brand, model, serial_number, condition, description} | 201; 400, 409 serial ganda | name, category_id wajib; QR dibuat otomatis |
| GET | /api/tools/:id | TM | - | 200; 404 | UUID valid |
| PUT | /api/tools/:id | TM | field tool | 200; 400, 404, 409 | Status tidak diubah lewat endpoint ini |
| DELETE | /api/tools/:id | Admin (TM sesuai A12) | - | 204; 409 jika punya histori (tool dinonaktifkan) | Soft delete; tool sedang dipinjam ditolak |
| PATCH | /api/tools/:id/status | TM | {status: available|maintenance, reason} | 200; 409 | Tidak boleh saat borrowed/overdue; Lost lewat mark-lost |
| GET | /api/tools/:id/history | TM | ?page | 200 list transaksi | - |
| GET | /api/tools/:id/qr | TM | ?format=png|svg&download=1 | 200 file | QR aktif saja |
| POST | /api/tools/:id/qr/regenerate | TM | {reason} | 201 {qr} | QR lama dinonaktifkan; audit |
| GET / POST | /api/categories | TM | {name, description} | 200 / 201; 409 | name unik |
| Users (peminjam) |
| GET | /api/users | TM | ?q, status, page | 200 list + jumlah pinjaman aktif | - |
| POST | /api/users | TM | {full_name, email, phone, department, position} | 201; 400, 409 email ganda | Email format valid; QR dibuat otomatis |
| GET | /api/users/:id | TM | - | 200; 404 | - |
| PUT | /api/users/:id | TM | field user | 200; 400, 404, 409 | - |
| DELETE | /api/users/:id | Admin | - | 204 (nonaktif); 409 jika ada transaksi aktif | Soft delete |
| GET | /api/users/:id/borrowing-limit | TM | - | 200 {used, max, remaining} | Dihitung dari database |
| GET | /api/users/:id/history | TM | ?page | 200 list | - |
| GET | /api/users/:id/qr | TM | ?download=1 | 200 file | - |
| Staff (Admin dan Tool Master) |
| GET / POST | /api/staff | Admin | {username, full_name, email, password, role} | 200 / 201; 400, 409 | Password min 10 karakter; di-hash |
| PUT | /api/staff/:id | Admin | field staf | 200; 400, 404 | Admin terakhir tidak boleh dinonaktifkan |
| PATCH | /api/staff/:id/active | Admin | {is_active} | 200 | Sesi aktif dicabut bila nonaktif |
| GET | /api/staff/:id/qr | Admin | - | 200 file | - |
| QR |
| POST | /api/qr/resolve | TM | {token, expected_type} | 200 {type, entity}; 404, 410, 422 | Token format TMS1.* |
| Borrow |
| POST | /api/borrow/validate | TM | {tm_qr, user_qr, tool_qr} | 200 {transaction_id, status: pending, expires_at}; 403, 404, 409, 410, 422 | Semua QR aktif; TM = sesi; kuota < 5; tool Available; DB transaction + row lock |
| POST | /api/borrow | TM | {transaction_id, notes} | 201 {transaction}; 404, 409, 410 | Hanya status pending dan belum expired; set due_at |
| DELETE | /api/borrow/:transaction_id | TM | - | 204; 404, 409 | Batalkan hold pending |
| GET | /api/borrow/active | TM | ?user_id, tool_id | 200 list | - |
| POST | /api/borrow/token/validate | TM | {user_qr} | 200 {used, max, remaining, allowed} | Hanya pengecekan awal; keputusan akhir di /validate |
| Return |
| POST | /api/return/validate | TM | {tm_qr, tool_qr} | 200 {transaction, overdue_minutes}; 404 NO_ACTIVE_TRANSACTION | QR aktif; transaksi borrowed/overdue |
| POST | /api/return | TM | {transaction_id, condition: good|damaged, notes} | 200 {transaction, tool_status}; 400, 409 | Good → Available; damaged → Maintenance; simpan overdue_minutes |
| History & Reports |
| GET | /api/history | TM | ?date_from, date_to, user_id, tool_id, tm_id, status, q, page | 200 list + meta | Tanggal ISO; hanya baca |
| GET | /api/history/:id | TM | - | 200 detail; 404 | - |
| GET | /api/history/export | TM | ?format=csv|xlsx + filter yang sama | 200 file | Maks 50.000 baris; audit EXPORT |
| GET | /api/overdue | TM | ?page | 200 list {tool, user, due_at, overdue_minutes} | - |
| POST | /api/overdue/check | Admin | - | 200 {updated} | Pemicu manual; advisory lock |
| GET | /api/reports/overdue | TM | ?date_from, date_to | 200 ringkasan | - |
| GET | /api/reports/lost | TM | ?date_from, date_to | 200 ringkasan | - |
| Lost & Replacement |
| POST | /api/tools/:id/mark-lost | TM | {description, lost_at, confirm: true} | 201 {lost_report, replacement_request}; 400, 409 | confirm wajib true; description wajib; tool belum Lost; email diantrekan |
| GET | /api/lost-reports | TM | ?status, page | 200 list | - |
| GET | /api/lost-reports/:id | TM | - | 200; 404 | - |
| POST | /api/lost-reports/:id/slot-decision | Admin | {decision: released|retained, note} | 200; 409 | Hanya status pending; slot dilepas bila released |
| GET | /api/replacement-requests | TM | ?status | 200 list | - |
| PATCH | /api/replacement-requests/:id/status | Admin | {status, purchase_notes} | 200; 400 transisi tidak valid | Pending→Approved/Rejected; Approved→Purchased→Received |
| POST | /api/replacement-requests/:id/resend-email | TM | - | 202 | Hanya email_status failed/pending |
| Notifications, Settings, Audit |
| GET | /api/notifications | Login | ?unread, page | 200 list | In-app sesuai role |
| PATCH | /api/notifications/:id/read | Login | - | 200 | - |
| POST | /api/notifications/send | Admin | {type, channel, recipient, message} | 202; 400 | Channel aktif di settings |
| GET / PUT | /api/settings, /api/settings/:key | Admin | {value} | 200; 400 | Validasi tipe dan rentang |
| GET | /api/audit-logs | Admin | ?actor, action, entity, date_from, date_to, page | 200 list | Hanya baca |

# 6. System Flow
## 6.1 Overall System Flow
Alur umum dari akses Guest sampai transaksi staf, scheduler, dan notifikasi.
Gambar 6. Overall System Flow
## 6.2 User Authentication Flow
Lihat Gambar 3 (Bab 3.4).
## 6.3 Borrowing Flow
Tiga QR dipindai berurutan; kegagalan di langkah mana pun tidak mengubah data (FR-14).
Gambar 7. Borrowing Flow
## 6.4 Returning Flow
Barang rusak masuk Maintenance, bukan Available (FR-16).
Gambar 8. Returning Flow
## 6.5 QR Code Scanning Flow
Validasi QR dilakukan di server; fallback bila kamera tidak tersedia.
Gambar 9. QR Code Scanning Flow
## 6.6 Token Validation Flow
Kuota dijaga backend dengan row lock dan unique index, bukan frontend (FR-18).
Gambar 10. Token Validation Flow
## 6.7 Overdue Detection Flow
Berjalan otomatis tanpa user membuka web (FR-19).
Gambar 11. Overdue Detection Flow
## 6.8 Lost Tool Flow
Slot peminjam tidak dilepas otomatis (B7).
Gambar 12. Lost Tool Flow
## 6.9 Email Notification Flow
Antrean dengan retry; kegagalan diberitahukan ke Admin.
Gambar 13. Email Notification Flow
## 6.10 Role-Based Access Flow
Pemeriksaan berlapis di backend untuk setiap request.
Gambar 14. Role-Based Access Flow
# 7. UI/UX Design
## 7.1 Sitemap
Gambar 15. Sitemap dan Hak Akses Halaman
## 7.2 Wireframe
Wireframe berikut adalah layout acuan (data contoh). Warna status: hijau = Available, kuning = Borrowed, merah = Overdue, abu-abu = Lost, biru = Pending Authorization.
Gambar 16. Wireframe Homescreen
Gambar 17. Wireframe Borrowing Scanner
## 7.3 Spesifikasi Layout Lima Halaman Utama
| Halaman | Area dan komponen | Perilaku utama | Akses |
| 1. Home / Dashboard | Header (logo, pencarian, filter kategori, Login); kartu ringkasan 5 angka; grid/tabel tool berwarna; panel Overdue (durasi) | Update real-time via SSE; fallback polling 5 detik; mobile = 1 kolom | Semua |
| 2. Tool Database | Toolbar (Add, search, filter); tabel tool; panel detail (histori, QR); dialog Add/Edit; tombol QR (unduh/cetak); Mark Lost | Hapus = nonaktif bila punya histori; status sesuai role | Admin, TM |
| 3. User Database | Toolbar; tabel user (jumlah pinjaman aktif, status telat); dialog Add/Edit; QR User; histori user | Deactivate, bukan hapus; indikator slot x/5 | Admin, TM |
| 4. History | Filter (tanggal, user, tool, TM, status); tabel transaksi; detail; Export CSV/Excel | Hanya baca; tanpa tombol hapus | Admin, TM |
| 5. Management | Menu per role: Borrowing, Returning, Overdue Monitor, Lost Tool, QR Generator, Notifikasi, Profile; khusus Admin: akun staf, Role, Settings, Email, Token, Audit | Menu disesuaikan role (frontend) dan divalidasi backend | Login |

## 7.4 Layar Khusus
| Layar | Isi dan perilaku |
| Login | Username, password, pesan error generik, indikator lockout; tautan ke Home publik |
| Borrowing Scanner | Stepper 3 langkah (TM, User, Tool); preview kamera; kartu hasil validasi (hijau/merah); info slot x/5; tombol Konfirmasi dan Batal; countdown hold 5 menit; input manual/scanner USB |
| Returning Scanner | Scan TM lalu Tool; tampil peminjam, due, durasi overdue; pilihan kondisi (Baik/Rusak) wajib sebelum konfirmasi |
| QR Code Generator | Pilih tipe dan entitas; pratinjau; unduh PNG/SVG; cetak label; regenerate dengan alasan |
| Overdue Alert | Banner merah di Home dan Management; daftar tool, peminjam, durasi; tombol kirim ulang email |
| Lost Tool Confirmation | Dialog 2 langkah: konfirmasi peringatan, lalu keterangan wajib; ringkasan tool dan peminjam terakhir; pemberitahuan email dan Replacement Request akan dibuat |
| Replacement Request | Tabel permintaan; status Pending/Approved/Rejected/Purchased/Received; status email; Admin mengubah status |

## 7.5 Design System Ringkas
| Elemen | Spesifikasi |
| Warna status | Available #2E9E5B; Borrowed #F2C230; Overdue #D64545; Lost #8C8C8C; Pending Authorization #3B7DD8 (selalu disertai ikon/teks, bukan warna saja) |
| Warna utama | Biru tua #1F3864; latar #F7F8FA; teks #1A1A1A |
| Tipografi | Sans-serif sistem (Inter/Segoe UI); judul 24/20 px, isi 16 px |
| Komponen | Kartu ringkasan, tabel dengan sort/filter, dialog konfirmasi, toast notifikasi, badge status |
| Responsif | Breakpoint 640/1024 px; area scan minimal 300 px lebar di HP; tombol minimal 44 px |
| Umpan balik transaksi | Sukses: layar hijau + suara/getar singkat; gagal: layar merah + alasan jelas |

# 8. Traceability Phase 2 ke Phase 3
| Kebutuhan | Tabel | Endpoint | Diagram |
| FR-01–03 Auth, RBAC | tool_masters, roles, session | /api/auth/* | Gambar 3, 14 |
| FR-04–06 Dashboard | tools, transactions | /api/public/* | 6.1, wireframe |
| FR-07–10 Tool, User, QR | tools, users, qr_codes, categories | /api/tools, /api/users, /api/staff | ERD, 6.5 |
| FR-11–14 Borrow | transactions, qr_codes | /api/borrow/* | 6.3, 6.5 |
| FR-15–16 Return | transactions, tools | /api/return/* | 6.4 |
| FR-17–18 Kuota | transactions (unique index) | /api/borrow/token/validate | 6.6 |
| FR-19–20 Overdue | transactions | /api/overdue* | 6.7 |
| FR-21–24 Lost | lost_reports, replacement_requests | /api/tools/:id/mark-lost, /api/lost-reports, /api/replacement-requests | 6.8 |
| FR-25–27 History | transactions | /api/history* | Wireframe/Layout |
| FR-28–30 Notifikasi | notifications | /api/notifications* | 6.9 |
| FR-31–32 Settings, Audit | system_settings, audit_logs | /api/settings, /api/audit-logs | 6.10 |
| FR-34 Real-time | - | /api/public/stream | 6.1 |

Catatan: nomor gambar mengikuti urutan penomoran di dokumen; Bab 6.2 merujuk Gambar 3.