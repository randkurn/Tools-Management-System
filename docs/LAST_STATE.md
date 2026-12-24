# Last state

Terakhir diperbarui: 17 Desember 2026.

## Selesai

- M0–M8 sesuai prompt eksekusi. Semua fitur Must Have berjalan; Should Have (export CSV/XLSX, email overdue, laporan overdue/lost) juga ada.
- Backend: 12 tabel + session, constraint dan index Bab 4.4, service layer dengan row lock, scheduler overdue (advisory lock + catch-up), email queue retry 3x, audit append-only.
- Frontend: Home publik real-time (SSE + fallback polling), Login, Tool DB, User DB, History, Management (Peminjaman, Pengembalian, Overdue, Lost & pengadaan, QR Generator, Laporan, Notifikasi, Profil, Akun staf, Settings, Audit log, Antrean email).
- Foto barang, foto saat dipinjam, dan foto saat dikembalikan (D21); batas kembali dipilih saat peminjaman (D22).
- `npm run lan` untuk membuka aplikasi dari HP lewat HTTPS (D24). Belum dicoba di HP sungguhan.
- Galeri foto, arsip bulanan, dan penghapusan foto di atas 6 bulan (D23).
- Test: 131 test otomatis lulus (`docs/TEST_REPORT.md`). Backup/restore diverifikasi manual di dev.
- Dokumen: README, `.env.example`, `docs/openapi.yaml` (diuji mencakup semua route), DECISIONS, TEST_REPORT.

## Menjalankan

```powershell
npm run db:local
```

```powershell
npm run dev
```

Akun demo ada di `backend/var/demo-credentials.txt`. Reset data demo: `npm run migrate:rollback && npm run migrate && npm run seed:demo`.

## Belum bisa diselesaikan agen

- TC-QR-02 dan INT-06: uji scanner/kamera nyata dan label QR tercetak (Choeron).
- TC-SEC-11 bagian HTTPS dan TC-SEC-12: diverifikasi setelah Nginx, sertifikat, dan firewall terpasang di server.
- Pengiriman email nyata: menunggu akun SMTP dan alamat penerima (B8).

## Langkah berikutnya yang disarankan

1. Isi keputusan B5, B8, A3 lalu deploy ke staging mengikuti README bagian Deploy.
2. Impor data awal tool/user (T15). Belum ada fitur impor CSV; data dimasukkan lewat UI atau SQL.
3. UAT dengan skenario Phase 5 Bab 5.
