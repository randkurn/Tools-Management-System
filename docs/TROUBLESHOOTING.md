# Troubleshooting

Mulai dari `C:\TMS\scripts\status.ps1`. Log ada di `C:\TMS\logs`.

| Gejala | Periksa | Tindakan |
|---|---|---|
| Manager tidak muncul | Group Policy atau Server Core | `powershell -ExecutionPolicy Bypass -File C:\TMS\scripts\manager.ps1 -Menu` |
| "running scripts is disabled" | Execution policy | Pakai `TMS-Setup.exe`, atau `Set-ExecutionPolicy -Scope Process Bypass`. Bila diblokir Group Policy, minta IT |
| Preflight: port 80/443 dipakai | IIS atau aplikasi lain | IIS: `Stop-Service W3SVC; Set-Service W3SVC -StartupType Disabled`, hanya dengan izin IT |
| Preflight: Node.js tidak ditemukan | PowerShell dibuka sebelum instalasi Node | Tutup, buka lagi |
| "password authentication failed" | Password `postgres` | Ulangi dengan password yang benar |
| "Database tms_db ... sudah ada" | Sisa instalasi lain | Jangan hapus sebelum yakin isinya tidak dipakai. Backup dulu |
| Instalasi gagal di tengah | Log `install_*.log` | Bila service sudah ada, `uninstall.ps1`. Jalankan ulang. Bila Admin sudah dibuat, panggil `install.ps1` dengan `-SkipAdmin` |
| Service `tms-app` berhenti | `app.error.log` | Cek PostgreSQL, lalu `restart.ps1` |
| Service tidak bisa start, "access denied" | Hak LocalService | `icacls C:\TMS /grant "*S-1-5-19:(OI)(CI)RX"` |
| Service `tms-nginx` berhenti | `nginx-error.log`, `nginx.error.log` | Cek port 443 dan hak tulis `C:\TMS\nginx\logs` |
| Server bisa, client tidak | Profil jaringan, firewall, subnet | `Get-NetConnectionProfile` harus Private/Domain. Client beda subnet: minta IT menambah subnet di rule `TMS Web (LAN)`. Antivirus pihak ketiga punya firewall sendiri |
| HP tidak bisa membuka | Wi-Fi tamu atau isolasi klien | Sambungkan HP ke jaringan yang sama dengan server |
| Peringatan sertifikat | CA belum dipasang, atau IP berubah | Pasang `ca.crt`; bila IP berubah, `set-ip.ps1 -ServerIp <baru>` |
| Kamera tidak aktif | Alamat `http://` atau sertifikat belum dipercaya | Buka `https://`, izinkan kamera di browser |
| Login berhasil lalu kembali ke login | Akses lewat `http://` | Pakai `https://` |
| 503 "Database tidak bisa dihubungi" | Service PostgreSQL, disk penuh | `Start-Service postgresql*`, cek ruang disk |
