# Maintenance jarak jauh

Pakai Tailscale (VPN overlay). Tidak ada port yang dibuka di router. Aplikasi LAN tetap jalan bila Tailscale atau internet mati.

Status: belum dipasang atau diuji.

## Pemasangan

1. Minta persetujuan tertulis dari IT/PT, dan cek paket Tailscale yang sesuai untuk pemakaian komersial.
2. Pasang di server dengan akun milik perusahaan. Aktifkan "Run unattended" dan MFA.
3. Di ACL, izinkan hanya perangkat developer ke port 3389 (RDP) server.
4. Aktifkan RDP, lalu batasi ke alamat Tailscale:

```powershell
Disable-NetFirewallRule -DisplayGroup 'Remote Desktop'
New-NetFirewallRule -DisplayName 'RDP via Tailscale' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3389 -RemoteAddress 100.64.0.0/10
```

Windows Home tidak menerima RDP. Pakai OpenSSH Server dengan login kunci dan batasi dengan cara yang sama. Nama DisplayGroup berbeda di Windows berbahasa selain Inggris.

Matikan akses kapan saja: `tailscale down`, atau hapus perangkat dari admin console. Buat akun Windows khusus untuk developer supaya login tercatat di Event Viewer (Security).

## Pemeriksaan rutin

```powershell
C:\TMS\scripts\status.ps1
```

Isinya status service, database, versi aplikasi, versi schema, uptime, backup terakhir, deploy terakhir, ruang disk, dan masa berlaku sertifikat.

```powershell
C:\TMS\scripts\diagnostics.ps1
```

Membuat zip status dan log. Skrip menyensor URL database, password, token, dan email. Buka isinya sebelum mengirim.
