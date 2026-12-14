TOOL MANAGEMENT SYSTEM
Web-Based QR Code Inventory & Borrowing Management
PHASE 4 — DEVELOPMENT PLANNING
WBS, Gantt Chart, Sprint Planning, RACI, Technical Stack, Hardware Requirements
Versi 1.0 | 30 November 2026
Tim: Irham (Humas), Choeron (Hardware), Nafila (Software), Nayla (Documentation), Randy (Project Lead)
# 1. Asumsi Perencanaan
Jadwal di bawah memakai asumsi tanggal mulai Senin 07/12/2026 (belum diputuskan, A2) dan selesai 02/02/2027. Ubah tanggal mulai bila berbeda; durasi dihitung dalam hari kerja.
| ID | Asumsi / Temuan | Dampak | Status |
| C1 | Mulai Senin 7 Desember 2026; hari kerja Senin–Jumat; 25 Des 2026 dan 1 Jan 2027 dihitung libur | Delapan minggu kerja berakhir 02/02/2027 (bukan 29 Jan) karena dua hari libur; cuti bersama lain belum dihitung | Perlu keputusan Randy |
| C2 | Beban Software berat: Nafila PIC 13 pekerjaan (±44 hari-pekerjaan dalam 40 hari kerja, sebagian tumpang tindih) | Risiko bottleneck terbesar proyek; Minggu 4–6 paling padat | Perlu keputusan Randy |
| C3 | Opsi mitigasi C2: (a) Choeron mengambil komponen UI scanner dan uji integrasi (sudah dicantumkan sebagai pendukung), (b) fitur Should (export Excel, email overdue) digeser ke akhir, (c) buffer Minggu 7 untuk bug fixing | Menjaga scope Must Have tetap selesai | Rekomendasi |
| C4 | Tugas mulai sebelum dependensi selesai hanya bila ditandai sebagai paralel (mis. T26 saat pengembangan) | Dependensi memakai pola selesai-ke-mulai kecuali dinyatakan lain | Final |
| C5 | Ketersediaan server, SMTP, dan penerima email kehilangan belum dikonfirmasi (A3, A5, A7) | T03, T13, T23 bergantung pada ini; jika terlambat, Minggu 3 dan 6 bergeser | Perlu keputusan Choeron/Irham |
| C6 | Spesifikasi hardware server tidak diasumsikan | Nilai diisi dari hasil T03 | Final |

# 2. Work Breakdown Structure (WBS)
Setiap pekerjaan memiliki satu PIC (tidak tumpang tindih), anggota pendukung, prioritas (M = Must, S = Should), dan kriteria penerimaan yang dapat diuji. Dependensi: pekerjaan baru dimulai setelah dependensi selesai.
| ID | Pekerjaan dan deskripsi | PIC | Pendukung | Prio | Hari | Mulai | Deadline | Dependensi | Deliverable | Acceptance Criteria |
| Week 1 — Requirement Gathering & Project Planning |
| T01 | Project Charter, WBS, RACI, timeline: dasar perencanaan proyek | Randy | Nayla | M | 3 | 07/12/2026 | 09/12/2026 | - | Charter, WBS, RACI, Timeline | Disetujui seluruh anggota dan sponsor |
| T02 | Wawancara stakeholder dan calon pengguna: menggali proses peminjaman manual (A1) | Irham | Randy, Nayla | M | 4 | 07/12/2026 | 10/12/2026 | - | User Interview Report, User Requirement Input | Admin, Tool Master, dan peminjam terwakili; FR divalidasi atau dikoreksi |
| T03 | Survei server dan jaringan lokal: OS, akses, port, kapasitas (A3) | Choeron | Nafila | M | 3 | 07/12/2026 | 09/12/2026 | - | Server Inventory Report | Seluruh item tabel inventaris server terisi dari data nyata |
| T04 | Stakeholder analysis dan communication plan | Irham | Nayla | S | 2 | 10/12/2026 | 11/12/2026 | T02 | Stakeholder Analysis, Communication Plan | Rencana komunikasi mingguan disepakati |
| T05 | Decision log: konfirmasi A1–A16 dan B1–B10 | Randy | Irham | M | 2 | 10/12/2026 | 11/12/2026 | T02 | Decision Log | Tiap item Final atau punya pemilik dan batas waktu |
| Week 2 — System Analysis & UI/UX Design |
| T06 | PRD dan SRS final, Use Case, Activity, System Flowchart | Nayla | Nafila | M | 5 | 14/12/2026 | 18/12/2026 | T05 | PRD v1.0, SRS v1.0, diagram | Konsisten dengan Phase 2–3; direview Randy |
| T07 | Wireframe dan design system (5 halaman, 7 layar khusus) | Nafila | Irham | M | 4 | 14/12/2026 | 17/12/2026 | T05 | Wireframe, Design System | Seluruh layar Bab 7 Phase 3 tercakup |
| T08 | Uji kamera/scanner: webcam, kamera HP, scanner USB | Choeron | Nafila | M | 4 | 14/12/2026 | 17/12/2026 | T03 | QR Scanner Specification, Hardware Testing Report (awal) | Kriteria uji (Bab 7.3) terpenuhi; perangkat terpilih |
| T09 | Review wireframe dengan calon pengguna | Irham | Nafila | S | 1 | 18/12/2026 | 18/12/2026 | T07 | User Feedback Report | Masukan tercatat dan diprioritaskan |
| T10 | Sprint planning dan product backlog | Randy | Nayla | M | 1 | 18/12/2026 | 18/12/2026 | T06 | Product Backlog, Sprint Plan | Tiap item punya PIC dan estimasi |
| Week 3 — Database & System Architecture |
| T11 | Skema database dan migrasi PostgreSQL (12 tabel, constraint, index) | Nafila | Nayla | M | 3 | 21/12/2026 | 23/12/2026 | T06 | Migration scripts, Database Schema | Migrasi bersih; unique index transaksi aktif teruji |
| T12 | ERD dan dokumentasi database | Nayla | Nafila | M | 3 | 21/12/2026 | 23/12/2026 | T06 | ERD, Database Documentation | Sesuai migrasi final |
| T13 | Setup server: Nginx, HTTPS lokal, PostgreSQL, PM2, backup harian | Choeron | Nafila | M | 4 | 21/12/2026 | 24/12/2026 | T03, T08 | Server environment, Network Requirement, Hardware Architecture | Aplikasi uji dibuka via HTTPS dari 3 perangkat, kamera aktif; backup jalan dan restore teruji |
| T14 | API contract (OpenAPI) | Nafila | Nayla | M | 2 | 24/12/2026 | 28/12/2026 | T11 | OpenAPI spec | Endpoint selaras Bab 5 Phase 3 |
| T15 | Data awal tool, user, dan kategori (CSV) | Irham | Randy | M | 5 | 21/12/2026 | 28/12/2026 | T02 | CSV tool, user, kategori | Diverifikasi Admin; tanpa ID atau serial ganda |
| Week 4 — Core Development |
| T16 | Backend: autentikasi, session, RBAC, audit log | Nafila | Randy | M | 3 | 29/12/2026 | 31/12/2026 | T11, T13 | Auth API, RBAC middleware | AC-01, AC-12, AC-13 lulus di tingkat API |
| T17 | Backend: CRUD tool, user, kategori, staf, dan QR generator | Nafila | Choeron | M | 4 | 04/01/2027 | 07/01/2027 | T16 | Tool/User/QR API | QR unik; QR lama nonaktif saat regenerate; CRUD sesuai role |
| T18 | Frontend: shell, login, Home, Tool DB, User DB | Nafila | Choeron | M | 5 | 29/12/2026 | 05/01/2027 | T07, T14 | UI Page 1–3 | Home publik tanpa login; pencarian dan filter berfungsi |
| Week 5 — QR Code, Borrowing & Returning Integration |
| T19 | Scanner browser dan alur Borrowing (3 QR, hold PENDING, kuota) | Nafila | Choeron | M | 3 | 06/01/2027 | 08/01/2027 | T17, T08 | Borrow API + UI | AC-02, AC-03, AC-04, AC-05 lulus |
| T20 | Alur Returning, status Maintenance/Damaged, pelepasan slot | Nafila | Choeron | M | 3 | 11/01/2027 | 13/01/2027 | T19 | Return API + UI | AC-06, AC-07 lulus |
| T21 | Uji integrasi scanner di server HTTPS (cahaya, jarak, QR cetak) | Choeron | Nafila | M | 3 | 11/01/2027 | 13/01/2027 | T19 | Hardware Integration Documentation, Hardware Testing Report final | Hasil memenuhi kriteria uji; label QR cetak terbaca |
| Week 6 — Notification, Overdue & Lost Management |
| T22 | Scheduler overdue, durasi, notifikasi in-app, SSE | Nafila | Choeron | M | 3 | 13/01/2027 | 15/01/2027 | T20 | Overdue module | AC-08, AC-09 lulus; jalan saat tidak ada user online |
| T23 | Konfigurasi SMTP, template email, penerima laporan (A7, B8) | Irham | Choeron | M | 3 | 13/01/2027 | 15/01/2027 | T05 | Email config, template | Email uji terkirim ke penerima nyata |
| T24 | Lost tool, Replacement Request, email, keputusan slot Admin | Nafila | Irham | M | 4 | 18/01/2027 | 21/01/2027 | T22, T23 | Lost module | AC-10 lulus; retry email berfungsi |
| T25 | History page, export CSV/Excel, Management page, Settings | Nafila | Nayla | M | 4 | 18/01/2027 | 21/01/2027 | T18 | UI Page 4–5 | Filter lengkap; export sesuai filter; AC-11 lulus |
| Week 7 — Integration Testing & Bug Fixing |
| T26 | Testing strategy dan test case (basis FR dan AC) | Nayla | Randy | M | 5 | 06/01/2027 | 12/01/2027 | T06 | Testing Strategy, Test Case | Tiap FR punya minimal satu test case |
| T27 | Integration testing dan bug fixing | Nafila | Choeron, Randy | M | 4 | 20/01/2027 | 25/01/2027 | T22, T24, T25 | Integration Test Report | Tidak ada bug Critical/High terbuka |
| T28 | Security testing: RBAC, SQLi, QR palsu, manipulasi token, transaksi ganda | Choeron | Nafila | M | 3 | 20/01/2027 | 22/01/2027 | T24 | Security Test Report | Tidak ada celah akses antar-role yang kritis |
| T29 | UAT dengan Admin, Tool Master, peminjam | Irham | Randy, Nayla | M | 2 | 25/01/2027 | 26/01/2027 | T27 | UAT Report, User Feedback Report | Skenario utama diterima pengguna |
| Week 8 — Deployment, Documentation & Final Presentation |
| T30 | Deployment lokal produksi, auto-start, backup, uji restore | Nafila | Choeron | M | 2 | 27/01/2027 | 28/01/2027 | T27, T28 | Deployment Documentation | Sistem hidup setelah restart server; restore sukses |
| T31 | User Manual, Technical Manual, Installation/Deployment/Maintenance Guide | Nayla | Nafila | M | 8 | 20/01/2027 | 29/01/2027 | T06, T24 | Manual dan guide lengkap | Dapat diikuti anggota lain tanpa bantuan penulis |
| T32 | Sosialisasi dan pelatihan Tool Master | Irham | Nayla | S | 2 | 29/01/2027 | 01/02/2027 | T30 | Catatan sosialisasi | Seluruh Tool Master dilatih |
| T33 | Final Acceptance Testing (22 kriteria sukses) | Randy | Irham | M | 2 | 29/01/2027 | 01/02/2027 | T29, T30 | Final Acceptance Report | 22 kriteria terpenuhi atau punya catatan penerimaan |
| T34 | Final Project Report dan presentasi | Nayla | Randy | M | 4 | 28/01/2027 | 02/02/2027 | T31 | Final Project Report, slide | Disetujui Randy |
| T35 | Monitoring: progress report mingguan, evaluasi, manajemen risiko | Randy | Nayla | M | 40 | 07/12/2026 | 02/02/2027 | - | Weekly Progress Report, Project Evaluation | Laporan terkirim tiap akhir pekan |

# 3. Gantt Chart dan Milestone
Gambar 1. Gantt Chart (warna = PIC)
| Milestone | Minggu | Kriteria |
| M1 Requirement dan keputusan terkunci | W1–W2 | T02, T05, T06 selesai; wireframe direview |
| M2 Fondasi teknis siap | W3 | Migrasi DB, server HTTPS, kamera uji lulus di 3 perangkat |
| M3 Core development | W4 | Auth, RBAC, CRUD, Home/Tool/User DB berjalan |
| M4 Borrow dan Return end-to-end | W5 | AC-02–07 lulus; scanner terintegrasi |
| M5 Fitur lengkap | W6 | Overdue, Lost, email, History, Settings (code complete) |
| M6 Siap UAT | W7 | Tidak ada bug Critical/High; security test lulus |
| M7 Go-live dan serah terima | W8 | Final Acceptance 22 kriteria; dokumentasi lengkap |

# 4. Sprint Planning
Empat sprint dua minggu. Ritual: daily check-in 15 menit (boleh asinkron), sprint review dan retrospective di akhir sprint, planning di hari pertama sprint (dipimpin Randy).
| Sprint | Periode | Goal | Pekerjaan | Exit criteria (Definition of Done sprint) |
| Sprint 1 | W1–W2 | Requirement terkunci, desain disetujui, perangkat scan dipilih | T01–T10 | Decision log final; PRD/SRS v1.0; wireframe direview; hasil uji scanner tersedia |
| Sprint 2 | W3–W4 | Fondasi teknis dan core backend/frontend | T11–T18, T26 (paralel) | Migrasi, server HTTPS, auth/RBAC, CRUD, 3 halaman pertama berjalan; backup teruji |
| Sprint 3 | W5–W6 | Alur transaksi dan otomatisasi | T19–T25 | Borrow/Return, kuota, overdue, lost, email, History/Management selesai |
| Sprint 4 | W7–W8 | Pengujian, deployment, dokumentasi, serah terima | T27–T35 | UAT diterima; deployment lokal stabil; 22 kriteria sukses; laporan akhir |

## 4.1 Backlog Prioritas (MoSCoW)
| Prioritas | Isi |
| Must Have | FR-01–25, 27, 28, 31, 32, 34 (auth, 5 halaman, QR, borrow/return, kuota, overdue, lost, history, in-app notif, audit, settings, real-time) |
| Should Have | FR-26 export Excel, FR-29 email overdue, FR-33 laporan overdue/lost, T04, T09, T32 |
| Could Have | FR-30 WhatsApp, Docker; digeser ke setelah go-live bila waktu tidak cukup |

# 5. RACI Matrix dan Beban Kerja
R = Responsible, A = Accountable, C = Consulted, I = Informed. Setiap baris memiliki tepat satu A (Randy); R tunggal agar tidak tumpang tindih.
| Aktivitas | Irham | Choeron | Nafila | Nayla | Randy |
| Requirement gathering dan wawancara | R | I | C | C | A |
| Stakeholder dan communication plan | R | I | I | C | A |
| Survei server dan jaringan | C | R | C | I | A |
| Uji perangkat scanner dan integrasi hardware | I | R | C | I | A |
| Setup server dan backup | I | R | C | I | A |
| PRD, SRS, diagram | C | C | C | R | A |
| UI/UX wireframe dan design system | C | I | R | I | A |
| Database, API, backend | I | C | R | C | A |
| Frontend dan scanner browser | I | C | R | I | A |
| Konfigurasi SMTP dan template email | R | C | C | I | A |
| Testing strategy dan test case | C | C | C | R | A |
| Integration testing dan bug fixing | I | C | R | I | A |
| Security testing | I | R | C | I | A |
| UAT dan sosialisasi | R | I | C | C | A |
| Deployment aplikasi | I | C | R | C | A |
| Manual dan dokumentasi teknis | C | C | C | R | A |
| Timeline, risiko, progress, evaluasi | C | C | C | C | A/R |
| Final acceptance testing | C | C | C | C | A/R |
| Final Project Report | I | I | C | R | A |

## 5.1 Beban Kerja per PIC (tidak termasuk T35)
| PIC | Jumlah pekerjaan | Total hari-pekerjaan | Catatan |
| Nafila | 13 | 44 | Melebihi kapasitas 40 hari kerja jika tanpa paralel; lihat C2–C3 |
| Nayla | 5 | 25 | Tinggi tetapi masih dalam kapasitas |
| Irham | 7 | 19 | Dalam kapasitas |
| Choeron | 5 | 17 | Dalam kapasitas |
| Randy | 4 | 8 | Dalam kapasitas |

# 6. Technical Stack (Final untuk Pengembangan)
Stack mengikuti Bab 2 Phase 3. Versi mengikuti rilis LTS yang stabil saat setup dan dicatat di Installation Guide; versi tidak diasumsikan di sini.
| Komponen | Keputusan | Status | PIC |
| Frontend | React + Vite + Tailwind CSS (SPA) | Final | Nafila |
| Backend | Node.js LTS + Express | Final | Nafila |
| Database | PostgreSQL + Knex (migrasi terversi) | Final | Nafila |
| QR generate / scan | qrcode (server) / html5-qrcode (browser); scanner USB sebagai fallback | Final; fallback ditentukan hasil T08 | Nafila, Choeron |
| Auth dan keamanan | express-session + connect-pg-simple, argon2/bcrypt, helmet, rate limit, zod, CSRF | Final | Nafila |
| Real-time dan scheduler | SSE; node-cron + advisory lock + catch-up saat start | Final | Nafila |
| Email | Nodemailer + SMTP | Menunggu akun SMTP (A5) | Irham, Choeron |
| WhatsApp | WhatsApp Business Cloud API / provider resmi | Could Have; butuh API resmi dan biaya, tidak dibangun di MVP | Randy |
| Server | Nginx (HTTPS) + PM2/systemd | Final; hostname dan sertifikat menunggu B5 | Choeron |
| Backup | pg_dump harian ke disk/NAS terpisah, uji restore | Final | Choeron |
| Version control | Git (satu repositori, branch main dan develop, review oleh Randy sebelum merge ke main) | Rekomendasi baru | Nafila |
| Dokumentasi API | OpenAPI/Swagger | Final | Nafila, Nayla |
| Container | Docker | Could Have; hanya bila server mendukung | Choeron |

# 7. Hardware Requirements
## 7.1 Opsi Perangkat Scan
Tidak diasumsikan harus membeli perangkat khusus. Urutan evaluasi: webcam dan kamera HP dulu; scanner USB hanya jika kriteria uji gagal.
| Opsi | Kelebihan | Keterbatasan | Keputusan |
| 1. Webcam PC/laptop Tool Master | Sudah tersedia; posisi tetap di meja layanan | Kualitas fokus bervariasi; perlu HTTPS agar kamera aktif | Diuji T08 |
| 2. Kamera smartphone/tablet | Fokus baik, mobile, sudah dimiliki | Butuh Wi-Fi stabil; sertifikat lokal harus dipasang; baterai | Diuji T08 |
| 3. Scanner USB 2D (keyboard wedge) | Cepat dan andal untuk QR; tanpa izin kamera; tidak butuh HTTPS untuk scan | Perlu pembelian dan anggaran (belum ada); input berupa ketikan sehingga halaman harus fokus ke kolom scan | Fallback, hanya bila 1 dan 2 gagal |

## 7.2 Hardware Architecture
Gambar 2. Hardware Architecture
## 7.3 Kriteria Uji Scanner (usulan, disetujui Choeron dan Randy)
| No | Uji | Kriteria lulus (usulan) | Perangkat |
| 1 | Akurasi scan 3 jenis QR (TM, user, tool) | Minimal 19 dari 20 percobaan terbaca dalam ≤ 3 detik, kondisi normal | Tiap opsi |
| 2 | Pencahayaan redup dan silau | Terbaca atau ada panduan pencahayaan yang jelas | Tiap opsi |
| 3 | QR cetak ukuran 2 x 2 cm dan 3 x 3 cm | Ukuran minimum terbaca ditetapkan | Tiap opsi |
| 4 | QR lecet atau berlipat ringan | Hasil dicatat; QR rusak ditolak, bukan salah baca | Tiap opsi |
| 5 | Akses kamera lewat HTTPS dari server lokal | Kamera aktif di Chrome/Edge/Firefox pada perangkat target | Opsi 1, 2 |
| 6 | Scan beruntun (borrow: 3 QR) | Satu transaksi ≤ 1 menit (NFR-02) | Tiap opsi |
| 7 | Scanner USB menulis ke kolom fokus | Token masuk lengkap dengan Enter; tidak terpotong | Opsi 3 |

## 7.4 Inventaris dan Kebutuhan Server (diisi dari T03)
| Item | Kebutuhan perangkat lunak (dari desain) | Nilai aktual (isi Choeron) |
| Sistem operasi | Mendukung Node.js LTS, PostgreSQL, Nginx, PM2/systemd | (belum diketahui) |
| CPU, RAM | Beban ringan (≈20 pengguna bersamaan, NFR-12); angka minimum ditetapkan setelah uji | (belum diketahui) |
| Disk | Ruang untuk database, QR, backup; backup di disk/NAS terpisah | (belum diketahui) |
| Jaringan | LAN, IP statis atau hostname lokal, port 443 terbuka ke LAN | (belum diketahui) |
| Akses ke server | Hak admin untuk instalasi; akses fisik atau remote untuk perawatan | (belum diketahui) |
| Internet keluar | SMTP (dan opsional API WhatsApp) | (belum diketahui) |
| Daya cadangan | UPS direkomendasikan untuk mencegah database korup saat mati listrik | (belum diketahui) |
| Printer label | Cetak label QR tahan lecet (stiker, bisa dilaminasi) untuk tool, user, TM | (belum diketahui) |

# 8. Template Operasional
## 8.1 Weekly Progress Report
| Bagian | Isi |
| Minggu / periode | W__ , tanggal ... s.d. ... |
| Ringkasan status | Hijau / Kuning / Merah beserta alasan |
| Pekerjaan selesai | ID tugas, PIC, bukti (tautan/commit) |
| Pekerjaan berjalan | ID tugas, % selesai, perkiraan selesai |
| Rencana minggu depan | ID tugas dan PIC |
| Kendala dan keputusan dibutuhkan | Deskripsi, pemilik, batas waktu |
| Risiko baru / berubah | Risk ID, level, mitigasi |
| Metrik | Tugas selesai / terencana; bug terbuka (Critical/High); AC lulus (dari 14) |

## 8.2 Agenda Meeting Mingguan (60 menit)
| Menit | Agenda | Pemimpin |
| 0–5 | Pembukaan dan tinjau action item minggu lalu | Randy |
| 5–25 | Status per divisi (Humas, Hardware, Software, Documentation) | Tiap PIC |
| 25–40 | Kendala, dependensi, dan risiko | Randy |
| 40–50 | Keputusan perubahan kebutuhan (A/B decision log) | Randy |
| 50–60 | Rencana minggu depan dan action item (PIC, deadline) | Nayla mencatat |

## 8.3 Definition of Done
| Level | Kriteria |
| Pekerjaan/fitur | Memenuhi acceptance criteria; kode direview Randy atau anggota lain; lolos test terkait; audit log dan validasi backend ada; tidak ada bug Critical/High; dokumentasi terkait diperbarui |
| Dokumen | Konsisten dengan PRD/SRS, versi dan tanggal tercantum, direview PIC dan Randy |
| Sprint | Exit criteria sprint terpenuhi; demo ke tim; retrospective dicatat |
| Rilis | 22 kriteria sukses terpenuhi; deployment teruji restart dan restore; manual tersedia; Final Acceptance Report ditandatangani |
