# PROMPT EKSEKUSI — BANGUN WEB APP "TOOL MANAGEMENT SYSTEM"

Bertindaklah sebagai **Senior Full-Stack Engineer + QA Engineer**. Tugasmu: membaca seluruh dokumen proyek, lalu **membangun web app yang berjalan, lengkap (semua Must Have), dan teruji**, secara bertahap sampai selesai. Jangan berhenti di perencanaan; hasil akhir harus berupa repositori yang bisa dijalankan.

## 0. Aturan kerja
1. Baca dulu semua dokumen (bagian 1), buat ringkasan singkat pemahamanmu dan rencana per milestone, lalu langsung implementasi. Tanya hanya jika benar-benar **memblokir** (bagian 12); selain itu ambil keputusan terbaik, catat di `docs/DECISIONS.md`, dan lanjut.
2. Kerjakan **per milestone (bagian 5)**. Setelah tiap milestone: jalankan test, perbaiki, commit Git, tulis laporan singkat.
3. Dokumen adalah sumber kebenaran. Jika dokumen saling bertentangan, urutan prioritas: Phase 3 (desain) > Phase 2 (kebutuhan) > Phase 4–5. Catat konflik di `docs/DECISIONS.md`.
4. Jangan mengarang spesifikasi yang belum diketahui (hardware server, akun SMTP, hostname, penerima email). Buat konfigurasinya lewat environment variable / `system_settings`.
5. Jika konteks hampir habis, tulis `docs/LAST_STATE.md` (selesai, sedang dikerjakan, langkah berikutnya, perintah menjalankan, masalah terbuka) agar agen lain bisa melanjutkan.

## 1. Dokumen sumber (taruh di folder `docs/`)
| File | Dipakai untuk |
|---|---|
| `Phase2_Requirement_Analysis.xlsx` | FR-01–34, NFR-01–14, role matrix, user story, use case, BR-01–08, AC-01–14 |
| `Phase3_System_Design_TMS.docx` | Arsitektur, **skema DB 12 tabel (Bab 4.3)**, constraint/index (4.4), default settings (4.5), status tool (4.6), **API spec (Bab 5)**, semua flow (Bab 6), UI/UX (Bab 7), spesifikasi QR (3.5), kode error (3.3) |
| `Phase4_Development_Planning_TMS.docx` | WBS T01–T35, urutan kerja, stack final, kebutuhan hardware |
| `Phase5-6_QA_Deployment_TMS.docx` | Test case (TC-*), security test, UAT, risk, panduan instalasi/deploy/manual/maintenance, 22 kriteria sukses |

Jika tidak bisa membuka `.docx`, ubah ke teks: `pandoc file.docx -t markdown -o file.md` (gambar diagram boleh dilewati; teks flow sudah dijelaskan di tabel/ paragraf; gunakan gambar bila agen bisa melihat gambar).

## 2. Ringkasan proyek (Phase 1, tidak ada filenya)
- **Sistem**: web app untuk inventaris alat, peminjaman/pengembalian via **QR Code**, kuota token, overdue otomatis, pelaporan kehilangan + permintaan pengadaan via email, history, audit log. Deploy di **local server (LAN)**.
- **Role**: Admin, Tool Master (TM) — login password; Guest — tanpa login (hanya Home publik). Peminjam (tabel `users`) **tidak login**, diidentifikasi QR User yang dipindai TM.
- **5 halaman**: Home/Dashboard (publik), Tool Database, User Database, History, Management (Borrowing, Returning, Overdue, Lost, QR, Settings, dll sesuai role).
- **Keputusan desain yang dipakai (rekomendasi dokumen)**: akun staf di tabel `tool_masters` dengan `role_id`; tanpa `transaction_details` (1 transaksi = 1 tool); status transaksi `pending` = hold 5 menit sebelum konfirmasi; PostgreSQL; kamera butuh HTTPS (di dev cukup `localhost`); QR TM harus sama dengan akun yang login; slot tool Lost tetap terpakai sampai Admin memutuskan; hapus = nonaktif (soft delete) bila punya histori; Admin pun tidak dapat menghapus history.
- **Yang belum diketahui** (jadikan konfigurasi, jangan diasumsikan): spesifikasi server/OS, hostname/sertifikat, akun SMTP, email penerima laporan kehilangan, info peminjam yang boleh tampil publik (default `name_only`).

## 3. Aturan bisnis wajib (harus tertulis di service layer dan diuji)
- BR-01: 1 tool = 1 QR aktif; 1 tool maksimal 1 transaksi aktif (unique index parsial `status IN ('pending','borrowed','overdue','lost_open')`).
- BR-02: slot user = jumlah transaksi berstatus pending/borrowed/overdue/lost_open ≤ **5**; dihitung dari database di dalam DB transaction dengan `SELECT ... FOR UPDATE` pada baris user (anti race-condition). Pesan penolakan: *"Borrowing Limit Reached. You can only borrow a maximum of 5 tools at the same time. Please return an existing tool first."*
- BR-03: `due_at = borrowed_at + borrow_duration_hours` (default 24, dari `system_settings`).
- BR-04: Overdue jika `now > due_at` dan belum return (tepat pada due_at belum overdue); durasi = now − due_at; saat return simpan `overdue_minutes` final.
- BR-05: tool Maintenance/Damaged tidak dapat dipinjam; return rusak → Maintenance, bukan Available.
- BR-06/B3: validasi 3 QR lolos → transaksi `pending` (tool = pending_authorization, hold 5 menit) → konfirmasi → `borrowed`. Scheduler membatalkan pending yang kedaluwarsa.
- BR-07: user nonaktif tidak bisa meminjam; histori tetap.
- QR: payload `TMS1.<token>`, token acak 128-bit, tanpa data sensitif; validasi ke database (ada, aktif, tipe sesuai langkah). Regenerate menonaktifkan QR lama.
- Semua waktu disimpan UTC (TIMESTAMPTZ), tampil WIB. Semua aksi penting masuk `audit_logs` (append-only; cabut UPDATE/DELETE dari role aplikasi).

## 4. Stack dan struktur repo
Backend: Node.js LTS + Express, PostgreSQL + Knex (migrasi terversi), zod, argon2/bcrypt, express-session + connect-pg-simple, helmet, express-rate-limit, token CSRF, node-cron (+ advisory lock + catch-up saat start), nodemailer, qrcode, SSE untuk real-time. Frontend: React + Vite + Tailwind, html5-qrcode (+ input manual/scanner USB keyboard-wedge sebagai fallback). Test: Vitest/Jest + Supertest (+ Playwright bila memungkinkan). Dokumentasi API: OpenAPI/Swagger.
```
tms/
  backend/ (src/{routes,controllers,services,middleware,jobs,db}, tests/)
  frontend/ (src/{pages,components,api,hooks})
  db/migrations/, db/seeds/
  scripts/ (create-admin, backup.sh, restore.sh)
  docs/ (dokumen sumber, DECISIONS.md, LAST_STATE.md, openapi.yaml)
  .env.example, README.md
```

## 5. Urutan pengerjaan (milestone, mengikuti Phase 4)
**M0 Setup** — repo, lint, `.env.example`, skrip `dev`/`test`/`migrate`/`seed`, koneksi DB, struktur folder.
**M1 Database (T11)** — migrasi 12 tabel persis Bab 4.3 + tabel `session`; constraint dan index Bab 4.4; seed: roles, categories, `system_settings` default (Bab 4.5). Seed demo terpisah (`seed:demo`): 3 staf, 10 user, 30 tool berbagai status, 1 user dengan 5 tool aktif, 1 transaksi overdue. *DoD*: migrate/rollback bersih; unique index transaksi aktif teruji.
**M2 Fondasi backend (T16)** — middleware berurutan (helmet → rate limit → session → CSRF → authenticate → authorize(role) → validate → controller → service → audit), format respons dan kode error Bab 3.3, auth (login/logout/me, lockout 5×/15 menit), `create-admin` interaktif (tanpa password hardcode). *DoD*: TC-AUT-01–08, TC-SEC-01–03, 09–11.
**M3 CRUD + QR (T17)** — tools, categories, users, staff, QR generate/download/regenerate, `/api/qr/resolve`, public dashboard + SSE. *DoD*: TC-QR-01/03, TC-HIS-02, TC-SEC-05, 15.
**M4 Frontend dasar (T18)** — layout responsif, Login, Home (kartu ringkasan, tool berwarna: hijau Available/kuning Borrowed/merah Overdue/abu-abu Lost/biru Pending, pencarian, filter, panel overdue), Tool DB, User DB.
**M5 Borrow & Return (T19–T20)** — `/api/borrow/validate`, `/api/borrow`, cancel, `/api/return/*`, kuota, halaman Borrowing/Returning dengan scanner 3 langkah + input manual + countdown hold. *DoD*: TC-BOR-01–13, TC-RET-01–05, TC-DB-01–02, TC-SEC-04, 07.
**M6 Otomatisasi (T22–T25)** — scheduler overdue (tiap 1 menit, advisory lock, catch-up saat start, expiry pending), notifikasi in-app, email (queue di `notifications`, retry 3×, resend), Lost Tool + Replacement Request + keputusan slot Admin, History + filter + export CSV/XLSX (sanitasi rumus), Settings, Audit Log. *DoD*: TC-OVD-01–06, TC-LST-01–07, TC-HIS-01–04, TC-ADM-01–03, TC-NTF-01.
**M7 Hardening & QA (T27–T28)** — semua TC-SEC-01–15, regresi seluruh test case, perbaiki bug sampai nol Critical/High, `docs/openapi.yaml` lengkap.
**M8 Deploy & dokumen (T30–T31)** — skrip backup/restore, konfigurasi Nginx + HTTPS lokal + PM2 (contoh di Phase 5–6 Bab 7), `README.md` (instalasi, env, jalan, test), perbarui panduan jika ada perubahan.

## 6. Aturan implementasi kritis
- Backend adalah satu-satunya penentu otorisasi, kuota, status. Jangan percaya role/kuota/status dari klien.
- Perubahan status tool dan transaksi hanya lewat service layer dalam DB transaction + audit log.
- Guest hanya mendapat field publik (whitelist; tanpa email/telepon/ID internal).
- Semua query parameterized; output di-escape; kata sandi di-hash; rahasia hanya di environment.
- Endpoint dan nama field mengikuti Phase 3 Bab 5 persis; jika perlu menambah, tambahkan ke OpenAPI dan catat.
- Pesan error jelas dan ramah untuk TM (alasan penolakan tampil di UI).
- UI mengikuti Bab 7 Phase 3 (wireframe, 7 layar khusus, warna status tidak hanya warna: sertakan ikon/teks), responsif, tombol ≥ 44 px.

## 7. Pengujian
Implementasikan test otomatis untuk seluruh TC-* di Phase 5 yang dapat diotomasi (auth, borrow, return, overdue dengan jam yang dapat dimanipulasi, lost, history, security, konkurensi). Pengujian kamera/scanner fisik tidak bisa dilakukan agen: sediakan input manual/simulasi token dan tandai `TC-QR-02`, `INT-06` sebagai **manual (Choeron)**. Sertakan `docs/TEST_REPORT.md` (lulus/gagal per TC).

## 8. Definisi selesai (release)
- `npm run migrate && npm run seed:demo && npm run dev` menjalankan sistem; `npm test` hijau.
- 14 AC Phase 2 dan 22 kriteria sukses (Phase 5–6 Bab 12) terpenuhi, kecuali yang bergantung hardware/SMTP nyata (tandai jelas).
- Skenario demo end-to-end berjalan: tambah tool+user → cetak QR → pinjam (3 scan) → ke-6 ditolak → overdue merah → return baik/rusak → lost + email → history/export.
- README, `.env.example`, OpenAPI, TEST_REPORT, DECISIONS, LAST_STATE tersedia.

## 9. Larangan
Tidak menghapus/menimpa histori atau audit log; tidak menyimpan password/rahasia di kode atau QR; tidak menambah fitur di luar dokumen (WhatsApp, Docker, aplikasi mobile native = di luar MVP) kecuali diminta; tidak melewatkan test demi cepat.

## 10. Format laporan tiap milestone
`Milestone | yang dikerjakan | TC lulus/gagal | keputusan/asumsi baru | langkah berikutnya`. Ringkas.

## 11. Mulai sekarang
Baca dokumen, tulis rencana 10 baris, lalu kerjakan M0 → M8 berurutan tanpa menunggu persetujuan kecuali ada blocker.

## 12. Boleh bertanya hanya jika memblokir
Akun/host SMTP dan email penerima laporan kehilangan (gunakan mock/mailhog di dev bila belum ada); hostname dan sertifikat HTTPS server; OS server aktual. Selain itu, putuskan sendiri dan catat.
