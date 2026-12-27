# Checklist instalasi di PT

## Perangkat
- [ ] PC server: minimal 2 core, RAM 4 GB, kosong 20 GB. Disarankan 4 core, 8 GB, SSD 256 GB
- [ ] Disk fisik kedua, HDD eksternal, atau NAS untuk backup
- [ ] UPS
- [ ] Kabel LAN ke router/switch
- [ ] Monitor dan keyboard
- [ ] Scanner QR USB, HP atau kamera, printer label bila dipakai

## Sebelum instalasi
- [ ] Versi dan edisi Windows: ________
- [ ] IP server terkunci: ________
- [ ] Hostname: ________
- [ ] Internet tersedia untuk instalasi
- [ ] Node.js, PostgreSQL (password `postgres` dipegang PT), Nginx, NSSM
- [ ] `preflight.ps1` tanpa GAGAL

## Instalasi
- [ ] `install.ps1` selesai, akun Admin dibuat
- [ ] `ca.crt` terpasang di PC dan HP
- [ ] Salinan `ca.key` disimpan offline
- [ ] Akun Tool Master dibuat, role dicek
- [ ] Sleep dimatikan, BIOS menyala otomatis setelah listrik pulih
- [ ] Jam aktif Windows Update diatur

## Uji terima
- [ ] PC server membuka https://IP
- [ ] `/api/health` berstatus ok
- [ ] Buka dari PC lain
- [ ] Buka dari HP, kamera memindai QR
- [ ] Scanner USB memindai QR
- [ ] Pinjam dengan foto
- [ ] Kembali dengan foto
- [ ] Overdue muncul setelah batas waktu lewat
- [ ] Audit log mencatat transaksi tadi
- [ ] Restart PC tanpa login: aplikasi bisa dibuka
- [ ] Cabut listrik sekali (dengan izin): data utuh
- [ ] Stop service PostgreSQL: muncul pesan database bermasalah
- [ ] Internet diputus: aplikasi tetap jalan
- [ ] Port 5432 dan 3000 tidak bisa diakses dari PC lain
- [ ] Backup manual berhasil, restore diuji di database atau PC uji
- [ ] Update percobaan ke versi berikutnya

## Serah terima
- [ ] PT_OPERATOR_GUIDE diberikan dan dipraktikkan
- [ ] Kontak developer: ________
- [ ] Penyimpan password `postgres` dan `ca.key`: ________
- [ ] Tanda tangan teknisi dan PT: ________
